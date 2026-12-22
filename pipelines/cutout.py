# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""
cutout.py — Tách nền magenta (#FF00FF) của ảnh nhân vật → PNG trong suốt, cắt sát viền (phim hoạt hình).

    uv run pipelines/cutout.py <ảnh vào> [<ảnh vào> …] --out <thư mục> [--split] [--preview] [--max-h 1400]
                               [--key magenta|green] [--lo 0.22] [--hi 0.55]

Dùng cho kiểu phim `phim_hoat_hinh` (formats/phim_hoat_hinh/rules.md mục 3): nhân vật vẽ trên nền một màu
magenta, tách ra rồi đặt vào `assets/cast/` để khuôn dựng `anim_scene` cho cử động.

  - Độ trong suốt tính theo "độ magenta" của điểm ảnh: k = (min(R,B) − G) / 255.
    --key green (nền #00FF00, cho nhân vật có màu tím/hồng — vd quân Ân viền tím than): k = (G − max(R,B)) / 255.
    k ≤ --lo → giữ nguyên · k ≥ --hi → trong suốt · ở giữa → trong suốt một phần (viền mềm).
  - Khử ám màu ở viền: dải 3 px quanh chỗ trong suốt bị kéo R,B về mức G (hết viền hồng).
  - Cắt sát vùng có hình (chừa 4 px) — khuôn dựng neo nhân vật ở GIỮA CẠNH DƯỚI ảnh (điểm chân).
  - --split: tờ vẽ nhiều tư thế xếp hàng ngang → tách theo khoảng trống dọc thành <tên>_1.png, <tên>_2.png… (trái → phải).
    --parts N (kèm --split): số tư thế cần có; tách theo cột không ra đúng N (tay/đồ vật của hình này lấn sang cột
    hình bên cạnh) → tách theo mảng hình liền khối (mảnh nhỏ như bóng nghĩ, giọt mồ hôi gộp vào mảng gần nhất).
    --components: luôn tách theo mảng liền khối.
  - --preview: thêm <out>/_preview/<tên>.jpg — hình đặt trên nền xám và nền tối để soát viền bằng mắt.
  - Báo % điểm còn ám magenta trong hình (> 0,3% → cảnh báo: nhân vật có màu tím/hồng hoặc nền không đều).

Nhân vật trên nền magenta không được có màu tím/hồng (ghi trong prompt), nếu không sẽ bị thủng; nhân vật có tím/hồng
thì vẽ trên nền xanh lá và chạy --key green (khi đó nhân vật không được có màu xanh lá tươi).
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")


def key_color(rgb: np.ndarray, lo: float, hi: float, key: str = "magenta") -> tuple[np.ndarray, np.ndarray]:
    """rgb uint8 HxWx3 → (rgb đã khử ám, alpha float 0–1). key: magenta (#FF00FF) | green (#00FF00)."""
    f = rgb.astype(np.float32)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    k = ((g - np.maximum(r, b)) if key == "green" else (np.minimum(r, b) - g)) / 255.0
    alpha = 1.0 - np.clip((k - lo) / max(1e-6, hi - lo), 0.0, 1.0)

    # dải viền: điểm chưa trong suốt hẳn nhưng nằm trong 3 px quanh vùng trong suốt
    solid = Image.fromarray((alpha > 0.98).astype(np.uint8) * 255)
    core = np.asarray(solid.filter(ImageFilter.MinFilter(7))) > 0
    edge = ~core
    out = f.copy()
    if key == "green":
        # khử ám xanh ở viền: kéo G về mức max(R,B)
        out[..., 1] = np.where(edge, np.minimum(g, np.maximum(r, b)), g)
    else:
        excess = np.clip(np.minimum(r, b) - g, 0, None)
        out[..., 0] = np.where(edge, r - excess, r)
        out[..., 2] = np.where(edge, b - excess, b)
    return np.clip(out, 0, 255).astype(np.uint8), alpha


def bbox(alpha: np.ndarray, thr: float = 0.04) -> tuple[int, int, int, int] | None:
    ys, xs = np.where(alpha > thr)
    if not len(xs):
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def column_segments(alpha: np.ndarray, min_gap: int = 12, min_w: int = 40) -> list[tuple[int, int]]:
    filled = (alpha > 0.5).sum(axis=0) > 2
    segs, start, gap = [], None, 0
    for x, on in enumerate(filled):
        if on:
            if start is None:
                start = x
            gap = 0
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                segs.append((start, x - gap + 1))
                start, gap = None, 0
    if start is not None:
        segs.append((start, len(filled)))
    return [(a, b) for a, b in segs if b - a >= min_w]


def component_masks(alpha: np.ndarray, cell: int = 3, small: float = 0.04) -> list[np.ndarray]:
    """Tách các mảng hình liền khối (8 hướng) trên lưới thu nhỏ cell×cell → danh sách mặt nạ đầy đủ cỡ, trái → phải.
    Mảng nhỏ hơn small × mảng lớn nhất gộp vào mảng lớn gần nhất (theo khoảng cách khung)."""
    from collections import deque

    h, w = alpha.shape
    gh, gw = -(-h // cell), -(-w // cell)
    pad = np.zeros((gh * cell, gw * cell), dtype=bool)
    pad[:h, :w] = alpha > 0.5
    grid = pad.reshape(gh, cell, gw, cell).any(axis=(1, 3))
    lab = np.zeros((gh, gw), dtype=np.int32)
    boxes, areas = [], []
    n = 0
    for y0, x0 in zip(*np.nonzero(grid)):
        if lab[y0, x0]:
            continue
        n += 1
        lab[y0, x0] = n
        q = deque([(y0, x0)])
        bx = [x0, y0, x0, y0]
        cnt = 0
        while q:
            y, x = q.popleft()
            cnt += 1
            bx[0], bx[1], bx[2], bx[3] = min(bx[0], x), min(bx[1], y), max(bx[2], x), max(bx[3], y)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < gh and 0 <= xx < gw and grid[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        q.append((yy, xx))
        boxes.append(bx)
        areas.append(cnt)
    if not n:
        return []
    big = [i for i in range(n) if areas[i] >= small * max(areas)]
    owner = {}
    for i in range(n):
        if i in big:
            owner[i] = i
            continue
        b = boxes[i]
        def dist(j: int) -> float:
            c = boxes[j]
            dx = max(0, c[0] - b[2], b[0] - c[2])
            dy = max(0, c[1] - b[3], b[1] - c[3])
            return float(np.hypot(dx, dy))
        owner[i] = min(big, key=dist)
    big.sort(key=lambda j: (boxes[j][0] + boxes[j][2]) / 2)
    masks = []
    for j in big:
        members = [i + 1 for i in range(n) if owner[i] == j]
        m = np.isin(lab, members)
        # nới 1 ô để giữ viền mềm (alpha < 0,5) quanh mảng
        m = np.asarray(Image.fromarray(m.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))) > 0
        full = np.repeat(np.repeat(m, cell, axis=0), cell, axis=1)[:h, :w]
        masks.append(full)
    return masks


def save_piece(rgb: np.ndarray, alpha: np.ndarray, x0: int, x1: int, dest: Path, max_h: int, preview_dir: Path | None, key: str = "magenta") -> str:
    sub_a = alpha[:, x0:x1]
    bb = bbox(sub_a)
    if bb is None:
        return f"  ⚠ {dest.name}: trống, bỏ qua"
    pad = 4
    ax0, ay0, ax1, ay1 = bb
    ax0, ay0 = max(0, ax0 - pad), max(0, ay0 - pad)
    ax1, ay1 = min(sub_a.shape[1], ax1 + pad), min(sub_a.shape[0], ay1 + pad)
    crop_rgb = rgb[ay0:ay1, x0 + ax0 : x0 + ax1]
    crop_a = sub_a[ay0:ay1, ax0:ax1]
    rgba = np.dstack([crop_rgb, (crop_a * 255).round().astype(np.uint8)])
    img = Image.fromarray(rgba, "RGBA")
    if img.height > max_h:
        img = img.resize((round(img.width * max_h / img.height), max_h), Image.LANCZOS)
    img.save(dest, optimize=True)

    # còn ám màu nền trong hình (điểm đặc)
    arr = np.asarray(img).astype(np.int16)
    solid = arr[..., 3] > 128
    if key == "green":
        k = arr[..., 1] - np.maximum(arr[..., 0], arr[..., 2])
    else:
        k = np.minimum(arr[..., 0], arr[..., 2]) - arr[..., 1]
    pink = float(((k > 60) & solid).sum()) / max(1, int(solid.sum())) * 100
    warn = f"  ⚠ còn ám {key} — kiểm màu nhân vật/nền" if pink > 0.3 else ""

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        w, h = img.size
        sheet = Image.new("RGB", (w * 2 + 24, h + 16), (40, 40, 40))
        for i, col in enumerate([(150, 150, 150), (24, 30, 38)]):
            tile = Image.new("RGB", (w, h), col)
            tile.paste(img, (0, 0), img)
            sheet.paste(tile, (8 + i * (w + 8), 8))
        sheet.thumbnail((1600, 1000))
        sheet.save(preview_dir / (dest.stem + ".jpg"), quality=88)
    return f"  ✓ {dest.name}: {img.width}×{img.height}, ám {key} {pink:.2f}%{warn}"


def main() -> int:
    ap = argparse.ArgumentParser(description="Tách nền magenta → PNG trong suốt cắt sát viền")
    ap.add_argument("inputs", nargs="+", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--split", action="store_true", help="tách các tư thế xếp hàng ngang thành nhiều file")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--parts", type=int, default=0, help="số tư thế cần có (kèm --split): sai số → tách theo mảng liền khối")
    ap.add_argument("--components", action="store_true", help="tách theo mảng hình liền khối thay vì theo cột")
    ap.add_argument("--max-h", type=int, default=1400)
    ap.add_argument("--key", choices=["magenta", "green"], default="magenta", help="màu nền cần tách")
    ap.add_argument("--lo", type=float, default=0.22)
    ap.add_argument("--hi", type=float, default=0.55)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    preview_dir = a.out / "_preview" if a.preview else None
    for src in a.inputs:
        if not src.exists():
            print(f"✗ Không thấy {src}")
            return 1
        rgb = np.asarray(Image.open(src).convert("RGB"))
        clean, alpha = key_color(rgb, a.lo, a.hi, a.key)
        transparent = float((alpha < 0.02).mean()) * 100
        print(f"{src.name}: nền trong suốt {transparent:.0f}%")
        if transparent < 15:
            print(f"  ⚠ nền {a.key} quá ít — ảnh có đúng nền {'#00FF00' if a.key == 'green' else '#FF00FF'} không?")
        segs = column_segments(alpha) if a.split else [(0, rgb.shape[1])]
        pieces = [(alpha, x0, x1) for x0, x1 in segs]
        if a.split and (a.components or (a.parts and len(segs) != a.parts)):
            masks = component_masks(alpha)
            if a.components or len(masks) == a.parts:
                if not a.components:
                    print(f"  theo cột: {len(segs)} ≠ {a.parts} → tách theo mảng liền khối")
                pieces = [(alpha * m, 0, rgb.shape[1]) for m in masks]
            else:
                print(f"  ⚠ theo cột {len(segs)}, theo mảng liền khối {len(masks)} — đều ≠ {a.parts}")
        if a.split:
            print(f"  {len(pieces)} tư thế")
        for i, (al, x0, x1) in enumerate(pieces, 1):
            name = f"{src.stem}_{i}.png" if a.split else f"{src.stem}.png"
            print(save_piece(clean, al, x0, x1, a.out / name, a.max_h, preview_dir, a.key))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
