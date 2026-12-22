# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""
audio_sync.py — Đo thời lượng giọng đọc thật → audio_timing.json (source: measured).

    uv run pipelines/audio_sync.py --ep <ep_id | thư mục tập> [--gap 0.25] [--no-trim] [--tempo 1.0] [--chapter-gap 0] [--pause B06=0.4,B11=1]

Cách thu khuyến nghị: mỗi khối thoại một file, đặt đúng ID của kịch bản:
    <thư mục tập>/assets/voice/B01.wav, B02.wav, …   (wav/mp3/m4a/flac/ogg/aac)

Script sẽ:
  1. Cắt khoảng lặng đầu/cuối mỗi file (trừ khi --no-trim), chuẩn hóa 48 kHz mono.
  2. Nối các khối, chèn khoảng nghỉ --gap giây giữa hai khối → assets/voice/voice_full.wav
  3. Ghi <thư mục tập>/audio_timing.json (mốc khung hình 30 fps của từng khối).
  4. Đo loudness, tốc độ đọc thật (âm tiết/giây — đếm theo ngôn ngữ của tập: brief `language` → project.json
     channel.language, xem pipelines/speech_lang.py), rồi kiểm schema bằng studio.mjs.

Chưa hỗ trợ: tự căn một file thu liền (voice_full.wav) với kịch bản — hãy cắt theo khối.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import shutil
import subprocess
import sys
import unicodedata
from datetime import date
from pathlib import Path

from speech_lang import PAUSE_RE, language_of
from speech_lang import syllables as count_syllables
from studio_paths import StudioPathError, resolve_episode, schema_ref

sys.stdout.reconfigure(encoding="utf-8")
FPS = 30
EXTS = ["wav", "flac", "mp3", "m4a", "aac", "ogg"]
ROOT = Path(__file__).resolve().parents[1]


def die(msg: str, code: int = 1) -> None:
    print(f"✗ {msg}", file=sys.stderr)
    sys.exit(code)


def run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s).lower()


def parse_script(md: str) -> list[tuple[str, str]]:
    """Trả về [(block_id, thoại đọc)] từ các bảng có cột 'Thoại đọc' (cùng luật với studio.mjs)."""
    rows, cols = [], None
    for line in md.replace("\r\n", "\n").split("\n"):
        t = line.strip()
        if not t.startswith("|"):
            cols = None
            continue
        cells = [c.strip() for c in t.strip("|").split("|")]
        if any(norm(c).startswith("thoại đọc") for c in cells):
            cols = {"id": 0, "voice": None}
            for i, c in enumerate(cells):
                k = norm(c)
                if k == "id":
                    cols["id"] = i
                elif k.startswith("thoại"):
                    cols["voice"] = i
            continue
        if not cols or cols["voice"] is None:
            continue
        bid = cells[cols["id"]] if cols["id"] < len(cells) else ""
        if re.fullmatch(r"B\d{2,3}", bid):
            rows.append((bid, cells[cols["voice"]] if cols["voice"] < len(cells) else ""))
    return rows


def chapter_starts(md: str) -> set[str]:
    """Khối mở một chương mới (cột 'Chương' đổi so với khối trước; không tính khối đầu tiên) — cho --chapter-gap."""
    starts, cols, prev = set(), None, None
    for line in md.replace("\r\n", "\n").split("\n"):
        t = line.strip()
        if not t.startswith("|"):
            cols = None
            continue
        cells = [c.strip() for c in t.strip("|").split("|")]
        if any(norm(c).startswith("thoại đọc") for c in cells):
            cols = {"id": 0, "chap": None}
            for i, c in enumerate(cells):
                k = norm(c)
                if k == "id":
                    cols["id"] = i
                elif k.startswith("chương"):
                    cols["chap"] = i
            continue
        if not cols or cols["chap"] is None:
            continue
        bid = cells[cols["id"]] if cols["id"] < len(cells) else ""
        if re.fullmatch(r"B\d{2,3}", bid):
            chap = cells[cols["chap"]] if cols["chap"] < len(cells) else ""
            if prev is not None and chap and chap != prev:
                starts.add(bid)
            prev = chap or prev
    return starts


def syllables(text: str, lang: str = "vi") -> int:
    """Âm tiết của lời đọc theo ngôn ngữ (tiếng Việt: mỗi chữ một âm tiết; tiếng Anh: pipelines/speech_lang.py)."""
    return count_syllables(text, lang)


def lead_silence(path: Path, threshold: str) -> float:
    """Độ dài khoảng lặng đầu file (giây) — cùng ngưỡng với bộ cắt, để dời mốc từng từ cho khớp sau khi cắt."""
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", f"silencedetect=noise={threshold}:d=0.02", "-f", "null", "-"])
    m = re.search(r"silence_start: (-?[\d.]+).*?silence_end: ([\d.]+)", r.stderr, re.S)
    return float(m.group(2)) if m and float(m.group(1)) <= 0.01 else 0.0


def block_words(align_p: Path, audio_p: Path, voice: str, shift: float, tempo: float, sf: int, ef: int) -> list[dict] | None:
    """Mốc từng từ của một khối từ <bid>.align.json (elevenlabs_tts.py synth). Thời điểm trong file gốc t →
    (t - shift) / tempo + đầu khối. Chữ hiển thị lấy từ kịch bản (không phải chữ phiên âm gửi TTS) khi số từ khớp."""
    if not align_p.exists():
        return None
    al = json.loads(align_p.read_text(encoding="utf-8"))
    if al.get("audio_sha1") and al["audio_sha1"] != hashlib.sha1(audio_p.read_bytes()).hexdigest():
        print(f"  ⚠ {align_p.name} không khớp file giọng hiện tại (giọng đã thay?) — bỏ qua phụ đề khối này")
        return None
    chars, st, en = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    spans, cur = [], None
    for i, c in enumerate(chars):
        if c.isspace():
            if cur:
                spans.append(cur)
            cur = None
        elif cur is None:
            cur = [i, i]
        else:
            cur[1] = i
    if cur:
        spans.append(cur)
    sent = ["".join(chars[a:b + 1]) for a, b in spans]
    shown = PAUSE_RE.sub(" ", voice).split()
    if len(shown) != len(sent):
        print(f"  ⚠ {align_p.stem.split('.')[0]}: số từ kịch bản ({len(shown)}) ≠ số từ gửi TTS ({len(sent)}) — phụ đề dùng chữ đã gửi TTS")
        shown = sent
    words = []
    for (a, b), text in zip(spans, shown):
        if not re.search(r"\w", text):
            continue
        s = round(((st[a] - shift) / tempo) * FPS) + sf
        e = round(((en[b] - shift) / tempo) * FPS) + sf
        s = min(max(s, sf), ef - 1)
        words.append({"text": text, "start_frame": s, "end_frame": min(max(e, s + 1), ef)})
    return words


def load_compounds(ep: Path) -> list[list[str]]:
    """Danh sách từ ghép của tập (subtitle_compounds.txt — mỗi dòng một từ, '#' là chú thích), dài trước ngắn sau.
    Tiếng Việt viết tách âm tiết nên máy không biết "hạm đội" là một từ — file này giúp phụ đề không ngắt đôi từ."""
    p = ep / "subtitle_compounds.txt"
    if not p.exists():
        return []
    out = []
    for line in p.read_text(encoding="utf-8").splitlines():
        # bỏ dấu câu/gạch nối như mark_compounds làm với lời đọc — để tên riêng có gạch nối ("An-dát Lo-ren") cũng khớp
        toks = [t for t in (re.sub(r"[^\w]", "", x) for x in norm(line.split("#", 1)[0]).split()) if t]
        if len(toks) >= 2:
            out.append(toks)
    return sorted(out, key=len, reverse=True)


def mark_compounds(words: list[dict], compounds: list[list[str]]) -> int:
    """Đặt join_next=True cho mọi âm tiết (trừ âm tiết cuối) của một từ ghép có trong danh sách. Trả số từ ghép tìm thấy."""
    clean = [re.sub(r"[^\w]", "", norm(w["text"])) for w in words]
    i, found = 0, 0
    while i < len(words):
        hit = next((c for c in compounds if clean[i:i + len(c)] == c
                    # không nối qua dấu câu ở giữa từ ghép (vd "lên, một")
                    and not any(re.search(r"[.,;:!?…]$", words[j]["text"]) for j in range(i, i + len(c) - 1))), None)
        if hit:
            for j in range(i, i + len(hit) - 1):
                words[j]["join_next"] = True
            found += 1
            i += len(hit)
        else:
            i += 1
    return found


def loudness(path: Path) -> float | None:
    """Âm lượng tích hợp (LUFS) của một file; None nếu quá ngắn/im lặng để đo."""
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"])
    m = re.findall(r"I:\s+(-?\d+(?:\.\d+)?) LUFS", r.stderr)
    return float(m[-1]) if m and float(m[-1]) > -69 else None


def level_block(path: Path, target: float, keep: float = 1.5) -> float:
    """Đưa một khối về target ± keep dB (giữ lại chút to/nhỏ của câu), chặn đỉnh ở -1,5 dB. Trả số dB đã bù."""
    now = loudness(path)
    if now is None:
        return 0.0
    diff = target - now
    gain = diff - keep if diff > keep else diff + keep if diff < -keep else 0.0
    if abs(gain) < 0.05:
        return 0.0
    tmp = path.with_name(path.stem + "_lv.wav")
    r = run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(path),
             "-af", f"volume={gain:.2f}dB,alimiter=limit=0.84:level=disabled:latency=1", "-ar", "48000", "-c:a", "pcm_s16le", str(tmp)])
    if r.returncode != 0:
        die(f"Cân âm lượng lỗi ở {path.name}: {r.stderr.strip()[-300:]}")
    tmp.replace(path)
    return gain


def parse_pauses(items: list[str]) -> dict[str, float]:
    """--pause B06=0.4,B11=1 → {"B06": 0.4, "B11": 1.0}: khoảng nghỉ thêm ngay SAU khối đó."""
    out: dict[str, float] = {}
    for part in (x.strip() for it in items for x in it.split(",")):
        if not part:
            continue
        m = re.fullmatch(r"(B\d{2,3})=(\d+(?:\.\d+)?)", part)
        if not m or not 0 < float(m.group(2)) <= 5:
            die(f"--pause sai dạng: '{part}' (cần Bxx=giây, trong khoảng 0–5)", 2)
        out[m.group(1)] = float(m.group(2))
    return out


def duration(path: Path) -> float:
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)])
    try:
        return float(r.stdout.strip())
    except ValueError:
        die(f"ffprobe không đọc được {path}: {r.stderr.strip()[-300:]}")


def main() -> None:
    ap = argparse.ArgumentParser(description="Đo giọng đọc theo khối → audio_timing.json")
    ap.add_argument("--ep", required=True, help="Mã tập (vd ep10_tran_thu_do) hoặc thư mục tập (projects/<dự_án>/episodes/<ep_id>)")
    ap.add_argument("--gap", type=float, default=0.25, help="Khoảng nghỉ chèn giữa hai khối (giây)")
    ap.add_argument("--no-trim", action="store_true", help="Không cắt khoảng lặng đầu/cuối mỗi khối")
    ap.add_argument("--threshold", default="-45dB", help="Ngưỡng coi là im lặng khi cắt")
    ap.add_argument("--tempo", type=float, default=1.0, help="Tăng/giảm tốc giọng, giữ nguyên cao độ (ffmpeg atempo, 0.8–1.25)")
    ap.add_argument("--chapter-gap", type=float, default=0.0,
                    help="Nghỉ THÊM (giây) trước khối mở chương mới (cột Chương đổi) — chỗ cho thẻ chương của video dài, không đè lời đọc")
    ap.add_argument("--pause", action="append", default=[], metavar="Bxx=GIÂY",
                    help="Nghỉ THÊM (giây) ngay sau một khối, lặp lại được hoặc ngăn bằng dấu phẩy (vd: --pause B06=0.4,B11=1) — chỗ cho câu đùa, khoảng lặng")
    ap.add_argument("--level", type=float, default=None, metavar="LUFS",
                    help="Cân âm lượng từng khối về quanh mức này (vd -18), chừa ±1,5 dB cho câu to câu nhỏ tự nhiên — dùng khi nhiều vai hoặc có chỉ đạo diễn xuất")
    a = ap.parse_args()
    if a.level is not None and not -30 <= a.level <= -12:
        die("--level nên trong khoảng -30 đến -12 LUFS", 2)
    pauses = parse_pauses(a.pause)
    if not 0.8 <= a.tempo <= 1.25:
        die("--tempo nên trong khoảng 0.8–1.25 để giọng còn tự nhiên")
    if not 0.0 <= a.chapter_gap <= 5.0:
        die("--chapter-gap nên trong khoảng 0–5 giây")

    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            die(f"Thiếu '{tool}' trên PATH — cài ffmpeg (winget install Gyan.FFmpeg) rồi mở lại terminal.", 2)

    try:
        ep = resolve_episode(a.ep)
    except StudioPathError as e:
        die(str(e))
    script = ep / "02_script_voice.md"
    if not script.exists():
        die(f"Không thấy {script}")
    blocks = parse_script(script.read_text(encoding="utf-8"))
    cstarts = chapter_starts(script.read_text(encoding="utf-8")) if a.chapter_gap > 0 else set()
    if not blocks:
        die("Không thấy bảng kịch bản (cần cột 'Thoại đọc' và các dòng | B01 | …)")

    if unknown := sorted(set(pauses) - {b for b, _ in blocks[:-1]}):
        die(f"--pause: {', '.join(unknown)} không có trong kịch bản hoặc là khối cuối (không có khối nào đứng sau)", 2)

    vdir = ep / "assets" / "voice"
    found, missing = {}, []
    for bid, _ in blocks:
        hit = next((vdir / f"{bid}.{e}" for e in EXTS if (vdir / f"{bid}.{e}").exists()), None)
        if hit:
            found[bid] = hit
        else:
            missing.append(bid)
    if not found:
        if any(vdir.glob("voice_full.*")):
            die("Chỉ có file thu liền voice_full.* — bản này chưa tự căn file liền với kịch bản.\n"
                "  Hãy cắt thành từng khối B01.wav, B02.wav… (mỗi khối đúng một dòng của bảng kịch bản).", 2)
        die(f"Không có file giọng nào trong {vdir} (cần B01.wav, B02.wav…)")
    if missing:
        die(f"Thiếu file giọng cho {len(missing)} khối: {' '.join(missing)}")

    work = vdir / "_work"
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)

    trim = (
        f"silenceremove=start_periods=1:start_threshold={a.threshold}:start_silence=0.05,"
        f"areverse,silenceremove=start_periods=1:start_threshold={a.threshold}:start_silence=0.08,areverse"
    )
    durs: dict[str, float] = {}
    gains: dict[str, float] = {}
    for bid, _ in blocks:
        dst = work / f"{bid}.wav"
        cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(found[bid]), "-ac", "1", "-ar", "48000"]
        filters = ([] if a.no_trim else [trim]) + ([f"atempo={a.tempo}"] if a.tempo != 1.0 else [])
        if filters:
            cmd += ["-af", ",".join(filters)]
        r = run(cmd + ["-c:a", "pcm_s16le", str(dst)])
        if r.returncode != 0:
            die(f"ffmpeg lỗi ở {found[bid].name}: {r.stderr.strip()[-300:]}")
        if a.level is not None:
            gains[bid] = level_block(dst, a.level)
        durs[bid] = duration(dst)
        if durs[bid] < 0.2:
            die(f"{bid}: sau khi cắt lặng chỉ còn {durs[bid]:.2f}s — file gần như im lặng? Thử --no-trim hoặc --threshold -55dB")

    gap = work / "_gap.wav"
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
         "-t", f"{a.gap:.3f}", "-c:a", "pcm_s16le", str(gap)])
    if cstarts:
        run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
             "-t", f"{a.gap + a.chapter_gap:.3f}", "-c:a", "pcm_s16le", str(work / "_cgap.wav")])
    lst = work / "concat.txt"
    parts = []
    for i, (bid, _) in enumerate(blocks):
        if i:
            parts.append("file '_cgap.wav'" if bid in cstarts else "file '_gap.wav'")
            if extra := pauses.get(blocks[i - 1][0]):
                pw = work / f"_pause_{blocks[i - 1][0]}.wav"
                run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
                     "-t", f"{extra:.3f}", "-c:a", "pcm_s16le", str(pw)])
                parts.append(f"file '{pw.name}'")
        parts.append(f"file '{bid}.wav'")
    lst.write_text("\n".join(parts) + "\n", encoding="utf-8")
    full = vdir / "voice_full.wav"
    r = run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
             "-c:a", "pcm_s16le", str(full)])
    if r.returncode != 0:
        die(f"Nối file lỗi: {r.stderr.strip()[-300:]}")

    lang = language_of(ep)
    t = 0.0
    out_blocks, total_syl, n_words, n_comp = [], 0, 0, 0
    compounds = load_compounds(ep)
    for i, (bid, voice) in enumerate(blocks):
        if i:
            t += a.gap + (a.chapter_gap if bid in cstarts else 0.0) + pauses.get(blocks[i - 1][0], 0.0)
        sf, ef = round(t * FPS), round((t + durs[bid]) * FPS)
        syl = syllables(voice, lang)
        total_syl += syl
        blk = {"block_id": bid, "start_frame": sf, "end_frame": max(ef, sf + 1),
               "start_sec": round(sf / FPS, 3), "end_sec": round(max(ef, sf + 1) / FPS, 3), "syllables": syl}
        # Mốc từng từ (phụ đề): bộ cắt giữ lại 0,05 s lặng đầu → dời mốc theo phần đã cắt
        shift = 0.0 if a.no_trim else max(0.0, lead_silence(found[bid], a.threshold) - 0.05)
        words = block_words(vdir / f"{bid}.align.json", found[bid], voice, shift, a.tempo, sf, blk["end_frame"])
        if words:
            n_comp += mark_compounds(words, compounds)
            blk["words"] = words
            n_words += len(words)
        out_blocks.append(blk)
        t += durs[bid]
    full_dur = duration(full)
    total_frames = max(math.ceil(full_dur * FPS - 1e-6), out_blocks[-1]["end_frame"])
    speech = sum(durs.values())
    rate = round(total_syl / speech, 2) if speech else None

    timing = {
        "$schema": schema_ref(ep, "audio_timing.schema.json"),
        "episode_id": ep.resolve().name,
        "source": "measured",
        "method": "per_block_files+ffmpeg" + ("" if a.no_trim else "_trim") + (f"+atempo{a.tempo}" if a.tempo != 1.0 else "")
                  + (f"+chaptergap{a.chapter_gap}" if cstarts else "")
                  + ("+pause(" + ",".join(f"{b}={v:g}" for b, v in pauses.items()) + ")" if pauses else "")
                  + (f"+level{a.level:g}" if a.level is not None else ""),
        "speech_rate_sps": rate,
        "fps": FPS,
        "generated_at": date.today().isoformat(),
        "voice_file": "assets/voice/voice_full.wav",
        "total_frames": total_frames,
        "total_duration_sec": round(total_frames / FPS, 3),
        "blocks": out_blocks,
    }
    (ep / "audio_timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(full), "-af", "ebur128", "-f", "null", "-"])
    m = re.findall(r"I:\s+(-?\d+(?:\.\d+)?) LUFS", r.stderr)
    lufs = float(m[-1]) if m else None

    mm, ss = divmod(total_frames / FPS, 60)
    lang_note = "" if lang == "vi" else f" ({'tiếng Anh' if lang == 'en' else lang})"
    print(f"✓ {len(blocks)} khối · {int(mm):02d}:{ss:05.2f} ({total_frames} khung) · {total_syl} âm tiết{lang_note} · tốc độ đọc thật {rate} âm tiết/giây")
    print(f"  → {ep / 'audio_timing.json'}  ·  {full}")
    with_w = sum(1 for b in out_blocks if b.get("words"))
    print(f"  Mốc từng từ (phụ đề): {with_w}/{len(out_blocks)} khối · {n_words} từ" + ("" if with_w else " — cần B01.align.json… từ elevenlabs_tts.py synth"))
    if with_w and (lang == "vi" or compounds):  # tiếng Anh viết liền từng từ — chỉ báo khi tập có subtitle_compounds.txt (tên riêng nhiều chữ)
        print(f"  Từ ghép giữ liền trong phụ đề: {n_comp} chỗ" + (f" (từ {len(compounds)} mục trong subtitle_compounds.txt)" if compounds else " — chưa có subtitle_compounds.txt (phụ đề có thể ngắt đôi từ ghép)"))
    if gains:
        print("  Cân âm lượng từng khối (dB): " + " ".join(f"{b}{g:+.1f}" for b, g in gains.items()))
    if lufs is not None:
        note = "" if -20 <= lufs <= -12 else "  ⚠ khá lệch — kiểm mic/gain (bản cuối sẽ chuẩn hóa về -14 LUFS)"
        print(f"  Loudness giọng đọc: {lufs} LUFS{note}")
    print(f"  Gợi ý: đặt speech_rate_sps: {rate} trong brief các tập sau để ước lượng sát hơn.")

    studio = ROOT / "_workflows" / "bin" / "studio.mjs"
    if shutil.which("node") and studio.exists():
        v = run(["node", str(studio), "validate", str(ep / "audio_timing.json")])
        print(v.stdout.rstrip())
        if v.returncode:
            sys.exit(1)


if __name__ == "__main__":
    main()
