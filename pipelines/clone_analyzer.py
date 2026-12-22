# /// script
# requires-python = ">=3.12"
# dependencies = [
#   "yt-dlp[default]>=2025.11",
#   "scenedetect>=0.7.3",
# ]
# ///
"""
clone_analyzer.py — Bóc tách cơ học video mẫu (chế độ A, skill 01).

    uv run pipelines/clone_analyzer.py --url <youtube_url> --out projects/<dự_án>/episodes/<ep_id>/raw_ref

Kết quả trong --out (thư mục raw_ref/ — không commit):
    source.mp4                video tải về (mặc định ≤ 720p — đủ cho phân tích)
    source.info.json          metadata đầy đủ của yt-dlp
    transcript.txt            phụ đề có mốc thời gian "[mm:ss] câu" (nếu video có phụ đề)
    keyframes/K0001_12.40s.jpg  1 khung hình/cảnh, rộng 480 px
    mechanical_summary.json   ← FILE DUY NHẤT agent đọc (nhỏ, dạng văn bản)

Cần: ffmpeg/ffprobe trên PATH, Node.js (yt-dlp dùng làm bộ giải JS của YouTube).
Video mẫu chỉ dùng để phân tích — xóa raw_ref/ khi tập đã đăng.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import statistics
import subprocess
import sys
from datetime import date
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")

SEGMENTS = [(0, 5), (5, 25), (25, 50), (50, 75), (75, 95), (95, 100)]
HOOK_SEC = 15.0
MAX_KEYFRAMES = 150


def log(msg: str) -> None:
    print(f"[clone_analyzer] {msg}", file=sys.stderr, flush=True)


def need(tool: str) -> str:
    path = shutil.which(tool)
    if not path:
        sys.exit(f"[clone_analyzer] Thiếu '{tool}' trên PATH — cài ffmpeg (winget install Gyan.FFmpeg) rồi mở lại terminal.")
    return path


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)


def ytdlp(*args: str) -> subprocess.CompletedProcess:
    base = [sys.executable, "-m", "yt_dlp", "--no-warnings", "--no-playlist"]
    if shutil.which("node"):
        base += ["--js-runtimes", "node"]
    return run(base + list(args))


# ----------------------------------------------------------------- tải về ---
def download(url: str, out: Path, max_height: int) -> dict:
    log("Đọc metadata…")
    r = ytdlp("--dump-single-json", "--skip-download", url)
    if r.returncode != 0:
        sys.exit(f"[clone_analyzer] yt-dlp không đọc được video:\n{r.stderr.strip()[-1500:]}")
    info = json.loads(r.stdout)
    lang = (info.get("language") or "").split("-")[0]
    subs = set((info.get("subtitles") or {}).keys())
    autos = set((info.get("automatic_captions") or {}).keys())
    # Ưu tiên phụ đề do người làm, đúng ngôn ngữ video; rồi phụ đề tự động gốc
    wanted = [l for l in [lang, "vi", "en"] if l]
    pick, auto = None, False
    for l in wanted:
        hit = next((s for s in subs if s == l or s.startswith(l + "-")), None)
        if hit:
            pick = hit
            break
    if not pick:
        for l in wanted:
            hit = next((s for s in autos if s in (f"{l}-orig", l)), None)
            if hit:
                pick, auto = hit, True
                break
    log(f"Tải video ≤ {max_height}p{f' + phụ đề {pick}' + (' (tự động)' if auto else '') if pick else ' (không có phụ đề phù hợp)'}…")
    args = [
        "-f", f"bv*[height<={max_height}]+ba/b[height<={max_height}]/b",
        "--merge-output-format", "mp4",
        "-o", str(out / "source.%(ext)s"),
        "--write-info-json",
        "--force-overwrites",
    ]
    sub_args = ["--write-auto-subs" if auto else "--write-subs", "--sub-langs", pick, "--sub-format", "vtt"] if pick else []
    r = ytdlp(*args, *sub_args, url)
    if r.returncode != 0 and pick and "subtitles" in r.stderr:
        # Phụ đề là tùy chọn (skill 01 bước 0.4) — vd YouTube trả 429 cho phụ đề: tải lại chỉ video.
        log(f"Không tải được phụ đề ({r.stderr.strip().splitlines()[-1][-120:]}) → tải lại không kèm phụ đề.")
        pick, auto = None, False
        r = ytdlp(*args, url)
    if r.returncode != 0:
        sys.exit(f"[clone_analyzer] Tải video lỗi:\n{r.stderr.strip()[-1500:]}")
    info["_sub_pick"] = pick
    info["_sub_auto"] = auto
    return info


# ---------------------------------------------------------------- phụ đề ---
TS = re.compile(r"(\d+):(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(\d+):(\d{2}):(\d{2})[.,](\d{3})")


def parse_vtt(path: Path) -> list[tuple[float, float, str]]:
    raw: list[tuple[float, float, list[str]]] = []
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    i = 0
    while i < len(lines):
        m = TS.search(lines[i])
        if not m:
            i += 1
            continue
        g = list(map(int, m.groups()))
        start = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000
        end = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        i += 1
        text = []
        while i < len(lines) and lines[i].strip():
            t = re.sub(r"<[^>]+>", "", lines[i]).strip()
            if t:
                text.append(t)
            i += 1
        raw.append((start, end, text))
    # Phụ đề tự động của YouTube "cuộn": mỗi cue lặp lại dòng của cue trước.
    # Chỉ giữ những dòng mới so với cue liền trước.
    clean: list[tuple[float, float, str]] = []
    prev: list[str] = []
    for s, e, text in raw:
        new = [x for x in text if x not in prev]
        prev = text
        t = " ".join(new).strip()
        if t and (not clean or clean[-1][2] != t):
            clean.append((s, e, t))
    return clean


def write_transcript(out: Path) -> tuple[Path | None, list[tuple[float, float, str]]]:
    vtts = sorted(out.glob("source*.vtt"))
    if not vtts:
        return None, []
    cues = parse_vtt(vtts[0])
    dst = out / "transcript.txt"
    with dst.open("w", encoding="utf-8") as f:
        for s, _, t in cues:
            f.write(f"[{int(s // 60):02d}:{int(s % 60):02d}] {t}\n")
    return dst, cues


# ------------------------------------------------------------ cắt cảnh ---
def detect_cuts(video: Path, threshold: float) -> tuple[list[float], float]:
    from scenedetect import ContentDetector, detect, open_video

    duration = open_video(str(video)).duration.seconds
    log("Phát hiện cắt cảnh (PySceneDetect)… có thể mất vài phút với video dài")
    scenes = detect(str(video), ContentDetector(threshold=threshold), show_progress=False)
    starts = sorted({round(s.seconds, 3) for s, _ in scenes})
    if not starts or starts[0] > 0.05:
        starts = [0.0] + starts
    return starts, duration


def keyframes(video: Path, starts: list[float], duration: float, out: Path, width: int) -> list[dict]:
    kdir = out / "keyframes"
    if kdir.exists():
        shutil.rmtree(kdir)
    kdir.mkdir(parents=True)
    bounds = starts + [duration]
    mids = [(bounds[i] + bounds[i + 1]) / 2 for i in range(len(starts))]
    # Giữ mọi cảnh trong 15 s đầu, phần còn lại lấy mẫu đều nếu quá nhiều
    hook = [t for t in mids if t <= HOOK_SEC]
    rest = [t for t in mids if t > HOOK_SEC]
    room = max(0, MAX_KEYFRAMES - len(hook))
    if len(rest) > room:
        step = len(rest) / room if room else len(rest) + 1
        rest = [rest[int(i * step)] for i in range(room)]
    picks = hook + rest
    log(f"Trích {len(picks)} keyframe (rộng {width}px)…")
    res = []
    for n, t in enumerate(picks, 1):
        name = f"K{n:04d}_{t:.2f}s.jpg"
        r = run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", str(video),
                 "-frames:v", "1", "-vf", f"scale={width}:-2", "-q:v", "4", "-y", str(kdir / name)])
        if r.returncode == 0:
            res.append({"file": f"keyframes/{name}", "t_sec": round(t, 2)})
    return res


# ------------------------------------------------------------- âm thanh ---
def loudness(video: Path) -> float | None:
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vn", "-af", "ebur128", "-f", "null", "-"])
    m = re.findall(r"I:\s+(-?\d+(?:\.\d+)?) LUFS", r.stderr)
    return float(m[-1]) if m else None


def silence_ratio(video: Path, duration: float) -> float | None:
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vn", "-af", "silencedetect=noise=-35dB:d=0.3", "-f", "null", "-"])
    total = sum(float(x) for x in re.findall(r"silence_duration:\s*(\d+(?:\.\d+)?)", r.stderr))
    return round(total / duration, 3) if duration else None


# ----------------------------------------------------------------- main ---
def main() -> None:
    ap = argparse.ArgumentParser(description="Bóc tách cơ học video mẫu YouTube")
    ap.add_argument("--url", required=True)
    ap.add_argument("--out", required=True, help="Thư mục raw_ref của tập — lấy bằng: node _workflows/bin/studio.mjs where <ep_id> → <thư mục>/raw_ref")
    ap.add_argument("--max-height", type=int, default=720)
    ap.add_argument("--threshold", type=float, default=27.0, help="Ngưỡng ContentDetector (thấp = nhạy hơn)")
    ap.add_argument("--keyframe-width", type=int, default=480)
    ap.add_argument("--reuse", action="store_true", help="Dùng lại source.mp4 đã tải, không tải lại")
    a = ap.parse_args()

    need("ffmpeg")
    need("ffprobe")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    video = out / "source.mp4"
    if a.reuse and video.exists() and (out / "source.info.json").exists():
        info = json.loads((out / "source.info.json").read_text(encoding="utf-8"))
        info.setdefault("_sub_pick", None)
        info.setdefault("_sub_auto", False)
        # info.json gốc của yt-dlp không lưu lựa chọn phụ đề → suy ra từ file .vtt đã có
        vtt = next(iter(sorted(out.glob("source.*.vtt"))), None)
        if vtt and not info["_sub_pick"]:
            lang = vtt.name[len("source."):-len(".vtt")]
            info["_sub_pick"] = lang
            info["_sub_auto"] = lang not in (info.get("subtitles") or {})
    else:
        for old in out.glob("source*"):
            old.unlink()
        info = download(a.url, out, a.max_height)
    if not video.exists():
        sys.exit("[clone_analyzer] Không thấy source.mp4 sau khi tải.")

    transcript, cues = write_transcript(out)
    starts, duration = detect_cuts(video, a.threshold)
    shots = [b - s for s, b in zip(starts, starts[1:] + [duration])]
    cuts = starts[1:]
    minutes = duration / 60 if duration else 1
    hook_window = min(HOOK_SEC, duration)

    by_segment = []
    for lo, hi in SEGMENTS:
        t0, t1 = duration * lo / 100, duration * hi / 100
        n = sum(1 for c in cuts if t0 <= c < t1)
        span = (t1 - t0) / 60
        by_segment.append({"from_pct": lo, "to_pct": hi, "cuts_per_min": round(n / span, 1) if span else 0})

    kfs = keyframes(video, starts, duration, out, a.keyframe_width)
    lufs = loudness(video)
    sil = silence_ratio(video, duration)

    units = sum(len(t.split()) for _, _, t in cues)
    speech_span = sum(e - s for s, e, _ in cues) if cues else 0
    summary = {
        "url": a.url,
        "title": info.get("title"),
        "channel": info.get("channel") or info.get("uploader"),
        "duration_sec": round(duration, 2),
        "views": info.get("view_count"),
        "published_at": info.get("upload_date"),
        "language": info.get("language"),
        "chapters": [{"start_sec": c.get("start_time"), "title": c.get("title")} for c in (info.get("chapters") or [])],
        "shots": {
            "count": len(starts),
            "avg_sec": round(statistics.mean(shots), 2) if shots else None,
            "median_sec": round(statistics.median(shots), 2) if shots else None,
            "cuts_per_min": round(len(cuts) / minutes, 1),
            "hook_cuts_per_min": round(sum(1 for c in cuts if c < hook_window) / (hook_window / 60), 1) if hook_window else 0,
            "by_segment": by_segment,
            "detector": f"ContentDetector(threshold={a.threshold})",
        },
        "cuts_sec": [round(c, 2) for c in cuts[:2000]],
        "speech": {
            "units_per_sec": round(units / speech_span, 2) if speech_span else None,
            "unit": "từ/âm tiết tách theo khoảng trắng của phụ đề",
            "silence_ratio": sil,
        },
        "loudness": {"integrated_lufs": lufs},
        "keyframes": kfs,
        "transcript_file": transcript.name if transcript else None,
        "transcript_source": (("auto:" if info.get("_sub_auto") else "manual:") + info["_sub_pick"]) if info.get("_sub_pick") else None,
        "analyzed_at": date.today().isoformat(),
        "tools": {
            "yt_dlp": run([sys.executable, "-m", "yt_dlp", "--version"]).stdout.strip(),
            "scenedetect": __import__("scenedetect").__version__,
            "ffmpeg": run(["ffmpeg", "-version"]).stdout.split("\n")[0][:60],
        },
        "notes": "Số đo cơ học — ưu tiên hơn ước lượng bằng mắt. Phụ đề tự động có thể sai chính tả/ngắt câu.",
    }
    (out / "mechanical_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    s = summary["shots"]
    print(f"✓ {summary['title']} — {summary['channel']} · {duration:.0f}s · {summary['views']} lượt xem")
    print(f"  {s['count']} cảnh · TB {s['avg_sec']}s · trung vị {s['median_sec']}s · {s['cuts_per_min']} cắt/phút · 15s đầu: {s['hook_cuts_per_min']} cắt/phút")
    print(f"  Phụ đề: {summary['transcript_source'] or 'không có'} · {len(kfs)} keyframe · loudness {lufs} LUFS · im lặng {sil}")
    print(f"  → {out / 'mechanical_summary.json'}")


if __name__ == "__main__":
    main()
