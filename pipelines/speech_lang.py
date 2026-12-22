"""speech_lang.py — Ngôn ngữ lời thoại của một tập + đếm âm tiết theo ngôn ngữ.

Bản Python của _workflows/lib/lang.mjs — GIỮ LOGIC KHỚP NHAU (kiểm: node _workflows/bin/studio.mjs syllables --selftest).

Ngôn ngữ của tập: brief `language:` → project.json `channel.language` → "vi".
Đếm âm tiết (dùng để ước lượng thời lượng, đo tốc độ đọc, kiểm trùng lời video mẫu):
  vi — mỗi chữ cách nhau bằng dấu cách là một âm tiết; số viết bằng chữ số ≈ 2 × số chữ số − 1 (như cũ).
  en — mỗi từ đếm cụm nguyên âm có hiệu chỉnh (e câm, -es/-ed, n't); số đọc thành chữ tiếng Anh rồi đếm.
Dấu ngừng trong cột Thoại đọc: [ngừng] hoặc [pause].
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

from studio_paths import load_project, project_of

PAUSE_RE = re.compile(r"\[(?:ngừng|pause)\]", re.I)
SUPPORTED = ("vi", "en")


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s).lower()


def language_of(ep_dir: Path | str) -> str:
    """Ngôn ngữ lời thoại của tập (mã 2 chữ). Không rõ → "vi"."""
    ep = Path(ep_dir)
    brief = ep / "00_input_brief.md"
    if brief.exists():
        m = re.match(r"^---\n(.*?)\n---", brief.read_text(encoding="utf-8-sig").replace("\r\n", "\n"), re.S)
        lm = re.search(r"^language:\s*[\"']?([A-Za-z]{2})", m.group(1), re.M) if m else None
        if lm:
            return lm.group(1).lower()
    pid = project_of(ep)
    if pid:
        try:
            lang = str((load_project(pid).get("channel") or {}).get("language") or "")
        except (OSError, json.JSONDecodeError):
            lang = ""
        if re.match(r"^[A-Za-z]{2}", lang):
            return lang[:2].lower()
    return "vi"


# ---------------------------------------------------------------- tiếng Anh ---
_ONES = [2, 1, 1, 1, 1, 1, 1, 2, 1, 1]            # zero … nine
_TEENS = [1, 3, 1, 2, 2, 2, 2, 3, 2, 2]           # ten … nineteen
_TENS = [0, 0, 2, 2, 2, 2, 2, 3, 2, 2]            # –, –, twenty … ninety
_SCALES = [(10**9, 2), (10**6, 2), (1000, 2)]     # billion, million, thousand


def _under_100(n: int) -> int:
    if n < 10:
        return _ONES[n]
    if n < 20:
        return _TEENS[n - 10]
    return _TENS[n // 10] + (_ONES[n % 10] if n % 10 else 0)


def _under_1000(n: int) -> int:
    h, r = divmod(n, 100)
    return (_ONES[h] + 2 if h else 0) + (_under_100(r) if r else 0)  # "hundred" = 2


def en_number_syllables(digits: str) -> int:
    """Số âm tiết khi đọc một số nguyên bằng tiếng Anh. Năm 1100–1999 và 2010–2099 đọc theo cặp ("sixteen sixty-six")."""
    if len(digits) > 12:  # chuỗi số rất dài: đọc từng chữ số
        return sum(_ONES[int(c)] for c in digits)
    n = int(digits)
    if len(digits) == 4 and (1100 <= n <= 1999 or 2010 <= n <= 2099):
        hi, lo = divmod(n, 100)
        return _under_100(hi) + (2 if lo == 0 else (1 + _ONES[lo] if lo < 10 else _under_100(lo)))  # "hundred" / "oh-six"
    if n == 0:
        return _ONES[0]
    total = 0
    for scale, syl in _SCALES:
        if n >= scale:
            q, n = divmod(n, scale)
            total += _under_1000(q) + syl
    return total + (_under_1000(n) if n else 0)


def en_word_syllables(tok: str) -> int:
    """Âm tiết của một từ tiếng Anh (ước lượng ~90% đúng — đủ cho ước lượng thời lượng)."""
    t = tok.lower()
    m = re.fullmatch(r"(\d+)(?:st|nd|rd|th|s)?", t)
    if m:
        return en_number_syllables(m.group(1))
    digits = re.findall(r"\d+", t)
    extra = sum(en_number_syllables(d) for d in digits)
    t = unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode()
    nt = 1 if re.search(r"[^aeiouy']n't$", t) else 0  # didn't, wasn't (+1) · don't, can't (không)
    w = re.sub(r"[^a-z]", "", t)
    if not w:
        return extra
    if len(w) <= 3:
        return 1 + extra
    w = re.sub(r"gue$", "g", w)                            # plague, league
    w = re.sub(r"que$", "c", w)                            # unique, technique
    w = re.sub(r"([aeiouy]l)es?$", r"\1", w)               # rule(s), smile, whole — e câm sau nguyên âm + l
    w = re.sub(r"(?:[^laeiouycgsxzh]es|[^td]ed|[^laeiouy]e)$", lambda mm: mm.group(0)[0], w)  # e câm: time, loved, times (boxes, places vẫn đọc)
    w = re.sub(r"^y", "", w)
    hiatus = len(re.findall(r"[^cts]ia|[^qg]ua", w)) + (1 if re.search(r"[aeiouy][^aeiouy](?:ea|eo|io)$", w) else 0)  # his-to-ri-an, ac-tu-al, i-de-a, vi-de-o (không: special, quality, flea)
    return max(1, len(re.findall(r"[aeiouy]{1,2}", w)) + hiatus) + nt + extra


# ---------------------------------------------------------------- chung ---
def speech_tokens(text: str, lang: str = "vi") -> list[str]:
    t = PAUSE_RE.sub(" ", norm(text))
    if lang == "en":
        t = t.replace("’", "'").replace("‘", "'")
        toks = re.sub(r"[^\w\s']|_", " ", t).split()
        return [x for x in (tok.strip("'") for tok in toks) if x]
    return [x for x in re.sub(r"[^\w\s]", " ", t).split() if x]


def word_syllables(tok: str, lang: str = "vi") -> int:
    if lang == "en":
        return en_word_syllables(tok)
    return max(1, 2 * len(tok) - 1) if tok.isdigit() else 1


def syllables(text: str, lang: str = "vi") -> int:
    return sum(word_syllables(x, lang) for x in speech_tokens(text, lang))


# Bộ thử — GIỮ GIỐNG HỆT SELFTEST trong _workflows/lib/lang.mjs (studio.mjs syllables --selftest so hai bản)
SELFTEST = [
    "I broke the number one rule of time travel and accidentally gave Isaac Newton gravity.",
    "Relax, kid. I'm a professional. [pause] Okay… maybe I leaned a little too hard.",
    "Wait, didn't historians say the apple never actually hit his head? Well, now it did. Run!",
    "In 1666 the plague closed Cambridge; by 1687 the Principia was out — 2026 is 359 years later.",
    "Penicillin, the 1st antibiotic, was discovered in 1928 by Alexander Fleming in London.",
    "Beautiful machines created, wanted, needed, loved, played, apples, boxes, times, free, people.",
]

if __name__ == "__main__":
    import sys

    sys.stdout.reconfigure(encoding="utf-8")
    if sys.argv[1:2] == ["--selftest"]:
        # in JSON: [[số âm tiết en, số âm tiết vi], …] cho từng câu thử
        print(json.dumps([[syllables(s, "en"), syllables(s, "vi")] for s in SELFTEST]))
    elif len(sys.argv) >= 2:
        lang = sys.argv[2] if len(sys.argv) > 2 else "vi"
        print(syllables(sys.argv[1], lang))
    else:
        print("Cách dùng: uv run pipelines/speech_lang.py --selftest | \"<câu>\" [vi|en]")
