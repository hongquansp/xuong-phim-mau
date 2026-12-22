# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy","opencv-contrib-python-headless","onnxruntime","huggingface_hub"]
# ///
"""Tranh tĩnh → clip có chiều sâu (cảnh anim_scene có template_props.depth) — thêm 2026-12-14.

  uv run pipelines/depth_motion.py --ep <ep_id> [--scenes S001,S002] [--jobs 4] [--force] [--draft]

Mỗi cảnh: đo độ sâu của tranh (Depth Anything V2 small, chạy trên máy, không tốn hạn mức) → tách 2–3 lớp
theo độ sâu, vá phần bị che → dời/phóng từng lớp, thêm bụi khói và tàn lửa → assets/motion/<cảnh>.mp4.
Khuôn dựng AnimScene dùng clip này thay ảnh nền; clip đã gồm bg_zoom, bg_focus và camera_motion.

template_props.depth  cuts [0.4, 0.14]  ngưỡng gần → xa, tự dò về chỗ ít pixel nhất quanh ngưỡng
                      pan [x, y]        biên độ lia theo chiều sâu (phần khung; âm = chiều ngược lại)
                      zoom [đầu, cuối]  độ phóng (vật gần phóng nhiều hơn)
                      extra [gần…xa]    phóng thêm riêng từng lớp (nhiều hơn cuts một phần tử; âm = nhỏ dần)
                      ripple {at, r, flat, beats, amp} gợn nước thật: bẻ cong mặt nước của tranh tại các khung beats
                      focus [x, y]      điểm máy quay nhắm tới · sway px gợn nhẹ · view [[khung, x, y, z], …] lia/cắt cận
template_props.air    embers (số tàn lửa/bụi sáng) · haze 0–1 (khói bụi giữa các lớp) · color (màu tàn lửa)
template_props.smoke_close true = khói tối khép kín khung ở cuối cảnh (nối vòng)
"""
import argparse, hashlib, json, subprocess, sys
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from studio_paths import resolve_episode  # noqa: E402

for _s in (sys.stdout, sys.stderr):
    if hasattr(_s, "reconfigure"):
        _s.reconfigure(encoding="utf-8")

VERSION = 8
TAIL = 12  # khung dư cho chuyển cảnh chồng hình


def depth_of(src: Path, out: Path) -> None:
    import onnxruntime as ort
    from huggingface_hub import hf_hub_download

    m = hf_hub_download("onnx-community/depth-anything-v2-small", "onnx/model.onnx")
    s = ort.InferenceSession(m, providers=["CPUExecutionProvider"])
    im = cv2.cvtColor(cv2.imread(str(src)), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    H, W = im.shape[:2]
    h = 1442  # cao hơn mặc định 518: giữ được búi tóc, dải khăn, cán giáo
    w = int(round(W / H * h / 14)) * 14
    x = (cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA) - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    d = s.run(None, {s.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
    d = (d - d.min()) / (d.max() - d.min())
    d = cv2.resize(d, (W, H), interpolation=cv2.INTER_CUBIC)
    d = cv2.ximgproc.guidedFilter(im, d.astype(np.float32), 12, 1e-4)
    out.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out), (np.clip(d, 0, 1) * 255).astype(np.uint8))


def fill(a, known):
    """Vá từ ngoài vào (kim tự tháp đẩy–kéo): mượt, hợp với khói bụi và trời."""
    a = a if a.ndim == 3 else a[..., None]
    k = known.astype(np.float32)[..., None]
    st = [(a * k, k)]
    while min(st[-1][0].shape[:2]) > 4:
        x, w = st[-1]
        h2, w2 = max(1, x.shape[0] // 2), max(1, x.shape[1] // 2)
        xs = cv2.resize(x, (w2, h2), interpolation=cv2.INTER_AREA).reshape(h2, w2, -1)
        ws = cv2.resize(w, (w2, h2), interpolation=cv2.INTER_AREA).reshape(h2, w2, 1)
        g = np.minimum(1, ws * 2.0)
        st.append((xs / np.maximum(ws, 1e-5) * g, g))
    x, w = st[-1]
    r = x / np.maximum(w, 1e-5)
    for x, w in reversed(st[:-1]):
        up = cv2.resize(r, (x.shape[1], x.shape[0]), interpolation=cv2.INTER_LINEAR).reshape(x.shape)
        r = x + up * (1 - w)
    return r


_lama = None


def fill_tex(col, known, cache: Path):
    """Vá có chi tiết bằng LaMa (Carve/LaMa-ONNX, Apache-2.0, chạy trên máy) ở nửa độ phân giải, 3 ô chồng mép."""
    global _lama
    if cache.exists():  # vá là bước chậm nhất: giữ lại để chỉnh chuyển động không phải vá lại
        return cv2.imread(str(cache)).astype(np.float32) / 255
    if _lama is None:
        import onnxruntime as ort
        from huggingface_hub import hf_hub_download

        so = ort.SessionOptions()
        so.intra_op_num_threads = 3
        _lama = ort.InferenceSession(hf_hub_download("Carve/LaMa-ONNX", "lama_fp32.onnx"), so, providers=["CPUExecutionProvider"])
    H, W = known.shape
    h = int(round(H / W * 512))
    im = cv2.resize(col, (512, h), interpolation=cv2.INTER_AREA)
    hole = (cv2.resize(1 - known.astype(np.float32), (512, h), interpolation=cv2.INTER_AREA) > 0.02).astype(np.float32)
    acc, wsum = np.zeros_like(im), np.zeros((h, 1, 1), np.float32)
    ys = [0] if h <= 512 else [int(round(v)) for v in np.linspace(0, h - 512, 3)]
    for y in ys:
        t = im[y : y + 512][..., ::-1].transpose(2, 0, 1)[None].astype(np.float32)
        o = _lama.run(None, {"image": np.ascontiguousarray(t), "mask": hole[y : y + 512][None, None]})[0][0].transpose(1, 2, 0)[..., ::-1] / 255
        w = np.minimum(np.arange(512) + 1, 512 - np.arange(512)).astype(np.float32)[:, None, None]
        acc[y : y + 512] += o * w
        wsum[y : y + 512] += w
    res = np.clip(cv2.resize((acc / wsum).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC), 0, 1)
    cache.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(cache), (res * 255 + 0.5).astype(np.uint8))
    return res


def valley(d, t, r=0.12):
    """Ngưỡng cắt: chỗ ít pixel nhất quanh t (không cắt ngang một bề mặt liền)."""
    hist = np.histogram(d, bins=100, range=(0, 1))[0].astype(np.float32)
    hist = cv2.GaussianBlur(hist[None], (0, 0), 1.6)[0]
    a, b = max(4, int((t - r) * 100)), min(96, int((t + r) * 100))
    i = np.arange(a, b + 1)
    cost = hist[a : b + 1] * (1 + 0.6 * np.abs(i / 100 - t) / r)
    return float(i[int(np.argmin(cost))]) / 100


def noise(w, h, cell, rng):
    """Nhiễu mềm nhiều tầng, nối liền theo chiều ngang."""
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    tot = 0.0
    for k in range(4):
        gw, gh = max(2, w // cell), max(2, h // cell)
        g = rng.random((gh, gw)).astype(np.float32)
        out += amp * cv2.resize(np.concatenate([g, g, g], 1), (3 * w, h), interpolation=cv2.INTER_CUBIC)[:, w : 2 * w]  # lấy ô giữa của 3 ô lặp: mép phải khớp mép trái
        tot += amp
        amp *= 0.5
        cell = max(8, cell // 2)
    out /= tot
    return np.clip((out - 0.28) / 0.44, 0, 1)


def hexbgr(c):
    c = c.lstrip("#")
    return np.array([int(c[4:6], 16), int(c[2:4], 16), int(c[0:2], 16)], np.float32) / 255


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def view_at(view, i):
    if i <= view[0][0] or len(view) == 1:
        return view[0][1:]
    for a, b in zip(view, view[1:]):
        if i <= b[0]:
            t = (i - a[0]) / max(1, b[0] - a[0])
            t = t * t * (3 - 2 * t)
            return [p + (q - p) * t for p, q in zip(a[1:], b[1:])]
    return view[-1][1:]


def render(job) -> str:
    cv2.setNumThreads(job["threads"])
    c, air, W, H, n = job["depth"], job["air"], job["W"], job["H"], job["n"]
    im = cv2.resize(cv2.imread(job["img"]), (W, H), interpolation=cv2.INTER_LANCZOS4).astype(np.float32) / 255
    im = np.clip(im, 0, 1)
    d = cv2.resize(cv2.imread(job["dep"], 0), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    layers, used = [], []
    col, dd = im.copy(), d.copy()
    for t in c.get("cuts", [0.4]):
        t = t if c.get("exact") else valley(dd, t)
        m = (cv2.GaussianBlur(dd, (0, 0), 1.0) > t).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        cnt, lab, st, _ = cv2.connectedComponentsWithStats(m)
        for i in range(1, cnt):
            if st[i, 4] < W * H * 0.0008:
                m[lab == i] = 0
        share = float(m.mean())
        used.append((round(t, 2), round(share, 2)))
        if share < 0.06 or share > 0.97:  # mảnh vụn: để nằm trong lớp sau, tách ra chỉ tạo viền
            layers.append(None)
            continue
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))  # bản đồ độ sâu hay hụt vài pixel ở búi tóc, vành nón
        a = cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.3)
        inner = cv2.erode(m, np.ones((5, 5), np.uint8)) > 0
        fc = np.where(inner[..., None], col, fill(col, inner))
        md = float(np.median(dd[inner])) if inner.any() else 0.5
        fd = np.where(inner, dd, fill(dd, inner)[..., 0])
        raw = fd
        # độ sâu trong lớp: làm mềm diện rộng để vật mảnh (giáo, gậy) không cong, mà chỗ nối liền với lớp sau (cánh tay, mặt đất) không đứt
        fd = md + (cv2.GaussianBlur(fd.astype(np.float32), (0, 0), 48) - md) * c.get("flat", 0.75)
        layers.append((fc, fd.astype(np.float32), a, raw.astype(np.float32), md))
        outm = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (33, 33))) == 0
        bc, bd = fill_tex(col, outm, Path(job["dep"]).parent.parent / "_va" / f"{Path(job['img']).stem}_{job['stamp']}_{'_'.join(str(u[0]) for u in used)}.png"), fill(dd, outm)[..., 0]
        col, dd = np.where(outm[..., None], col, bc), np.where(outm, dd, bd)
    layers.append((col.astype(np.float32), dd.astype(np.float32), None, dd.astype(np.float32), float(np.median(dd))))
    L = len(layers)

    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    ax, ay = c.get("pan", [0, 0])
    z0, z1 = c.get("zoom", [0, 0.1])
    sway = c.get("sway", 0)
    fx0, fy0 = c.get("focus", [0.5, 0.42])
    extra = (c.get("extra") or [0] * L) + [0] * L
    # mặt đất chạy liền từ gần ra xa: nửa dưới khung dùng độ sâu thật (liền mạch), không dùng độ sâu riêng từng lớp → không lộ đường cắt
    g0, g1 = c.get("ground", [0.56, 0.72])
    G = smooth(Y / H, g0, g1)
    on = [j for j in range(L) if layers[j] is not None]
    xs = [layers[j][4] for j in on][::-1]
    es = [extra[j] for j in on][::-1]
    maps = {}
    for j in on:
        q = layers[j][1] * (1 - G) + layers[j][3] * G
        ex = extra[j] * (1 - G) + np.interp(layers[j][3], xs, es).astype(np.float32) * G
        maps[j] = (cv2.GaussianBlur(q.astype(np.float32), (0, 0), 6), cv2.GaussianBlur(ex.astype(np.float32), (0, 0), 6) if any(es) else None)
    base = 1.012 + 1.45 * max(abs(ax), abs(ay)) + max(0, -min(0, min(extra[:L]))) * 1.2
    cam = job["camera"]
    view = c.get("view") or [[0, *job["focus"], max(1.0, job["zoom"])]]
    rng = np.random.default_rng(int(hashlib.md5(job["sid"].encode()).hexdigest()[:8], 16))

    ne = int(air.get("embers", 0))
    E = [(rng.random() * W, rng.random() * H, 0.6 + rng.random() * 2.2, rng.random() * 6.28, 1 + rng.random() * 3) for _ in range(ne)]
    ecol = hexbgr(air.get("color", "#FFB060"))
    haze = float(air.get("haze", 0))
    if haze or job["smoke"]:
        fw, fh = W * 2 // 4, H // 4
        N1, N2 = noise(fw, fh, 90, rng), noise(fw, fh, 46, rng)
        far = layers[-1][0].reshape(-1, 3)[::37]
        lum = far.mean(1)
        fog = far[lum >= np.quantile(lum, 0.72)].mean(0)  # màu khói lấy từ chính vùng sáng của nền xa
        fog = np.clip(fog * 1.05, 0, 1)
        yy = np.linspace(0, 1, fh, dtype=np.float32)[:, None]
        band = smooth(yy, 0.18, 0.5) * (1 - 0.6 * smooth(yy, 0.72, 1.0))
        dark = np.array([0.135, 0.12, 0.07], np.float32)  # khói xanh sẫm như chân tranh

    def scroll(N, off):
        o = int(off) % N.shape[1]
        return np.roll(N, -o, 1)[:, : W // 4]

    out = Path(job["out"])
    out.parent.mkdir(parents=True, exist_ok=True)
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30", "-i", "-",
         "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "medium", "-g", "10",
         "-crf", "13", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", str(out)],
        stdin=subprocess.PIPE)
    for i in range(0, n + TAIL):
        if job["only"] is not None and i not in job["only"]:
            continue
        t = i / max(1, n - 1)
        e = t
        k = 2 * e - 1
        vx, vy, vz = view_at(view, i)
        if cam == "punch_in":
            vz = vz * (1 + 0.06 * (1 - (1 - min(1, i / 6)) ** 3))
        U = vx * W + (X - vx * W) / vz
        V = vy * H + (Y - vy * H) / vz
        fr = None
        for j in range(L - 1, -1, -1):
            if layers[j] is None:
                continue
            fc, a = layers[j][0], layers[j][2]
            sm, xm = maps[j]
            mx, my = U, V
            for _ in range(2):
                q = cv2.remap(sm, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                z = base + (z0 + (z1 - z0) * e) * (0.3 + 0.9 * q) + (0 if xm is None else cv2.remap(xm, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * e)
                mx = fx0 * W + (U - fx0 * W) / z - k * ax * W * (q - 0.3)
                my = fy0 * H + (V - fy0 * H) / z - k * ay * H * (q - 0.3)
            if sway:
                mx = mx + sway * (0.4 + q) * np.sin(i * 0.2 + Y * 0.006 + X * 0.004) * (1 - np.clip((Y / H - 0.15) * 0.6, 0, 1))
            cc = cv2.remap(fc, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
            if fr is None:
                fr = cc
            else:
                al = cv2.remap(a, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[..., None]
                fr = fr * (1 - al) + cc * al
            if haze:  # khói trôi giữa các lớp: lớp xa đặc, lớp gần mỏng
                w = 0.42 if j == L - 1 and L > 1 else (0.10 if j == 0 else 0.22)
                f1 = scroll(N1, i * (0.5 + 0.6 * (L - 1 - j)) + 60 * j) * scroll(N2, -i * 0.4 + 150 * j)
                fa = cv2.resize((np.clip(f1 * 1.9, 0, 1) * band * haze * w).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)[..., None]
                fr = fr * (1 - fa) + fog * fa
        rp = c.get("ripple")
        if rp:
            R = rp.get("r", 0.4) * W
            dx, dy = (X - rp["at"][0] * W) / R, (Y - rp["at"][1] * H) / (R * rp.get("flat", 0.45))
            rr = np.sqrt(dx * dx + dy * dy) + 1e-4
            h = np.zeros((H, W), np.float32)
            for b in rp["beats"]:
                q = (i - b) / 30
                if 0 <= q <= 1:
                    u = rr - (0.04 + 0.95 * q ** 0.8)
                    h += np.exp(-((u / 0.13) ** 2)) * np.cos(u * 2 * np.pi / 0.11) * (1 - q) * min(1, (i - b + 1) / 3)
            h *= 1 - smooth(rr, 0.7, 1.0)
            am = rp.get("amp", 9)
            fr = cv2.remap(fr.astype(np.float32), X + h * am * dx / rr, Y + h * am * 0.7 * dy / rr, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
            li = cv2.GaussianBlur(h, (0, 0), 1.5)[..., None]
            fr = fr * (1 + 0.55 * np.maximum(li, 0) - 0.45 * np.maximum(-li, 0)) + 0.07 * np.maximum(li, 0)
        if ne:
            gl = np.zeros((H // 2, W // 2, 3), np.float32)
            for x, y, r, ph, sp in E:
                xx = (x + i * sp * 1.5 + 18 * np.sin(i * 0.09 + ph)) % W
                yy2 = (y - i * sp * 2.6) % H
                b = (0.5 + 0.5 * np.sin(i * 0.3 + ph)) * (1 if yy2 < H * 0.9 else 0.5)
                cv2.circle(gl, (int(xx * 8), int(yy2 * 8)), int(r * 8 * 0.62), tuple(float(v) for v in ecol * b), -1, cv2.LINE_AA, 4)
            gl = gl + 1.6 * cv2.GaussianBlur(gl, (0, 0), 4)
            gl = cv2.resize(gl, (W, H), interpolation=cv2.INTER_LINEAR)
            fr = 1 - (1 - np.clip(fr, 0, 1)) * (1 - np.clip(gl, 0, 1))
        if job["smoke"]:
            g = smooth(np.float32(t), 0.5, 1.12)
            yy3 = np.linspace(0, 1, H // 4, dtype=np.float32)[:, None]
            xx3 = np.linspace(0, 1, W // 4, dtype=np.float32)[None]
            edge = np.maximum(np.abs(xx3 - 0.5) * 1.5, np.abs(yy3 - 0.27) * 1.15)  # mặt (giữa, 27% cao) bị che sau cùng
            s = edge + 0.55 * (scroll(N1, i * 2.2) * 0.6 + scroll(N2, -i * 1.6) * 0.4) - 0.25
            sa = smooth(s, 0.95 - 1.25 * g, 1.3 - 1.15 * g) * smooth(np.float32(g), 0.0, 0.1)
            sa = cv2.resize(sa.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)[..., None]
            tex = cv2.resize((0.75 + 0.6 * scroll(N2, i * 1.2)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)[..., None]
            fr = fr * (1 - sa) + dark * tex * sa
        fr = np.clip(fr, 0, 1).astype(np.float32)
        fr = np.clip(fr + 0.35 * (fr - cv2.GaussianBlur(fr, (0, 0), 1.4)), 0, 1)  # làm nét nhẹ sau khi phóng
        p.stdin.write((fr * 255 + 0.5).astype(np.uint8).tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError(f"{job['sid']}: ffmpeg lỗi")
    return f"{job['sid']} {n} khung · ngưỡng/độ phủ {used}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True)
    ap.add_argument("--scenes", default="")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--probe", action="store_true", help="chỉ 3 khung mỗi cảnh (đầu, giữa, cuối) → _thu/<cảnh>.mp4 để soi nhanh")
    a = ap.parse_args()
    ep = Path(resolve_episode(a.ep))
    sb = json.loads((ep / "03_storyboard.json").read_text("utf8"))
    W, H = sb["width"], sb["height"]
    mdir = ep / "assets" / "motion"
    mdir.mkdir(parents=True, exist_ok=True)
    idxp = mdir / "motion.json"
    idx = json.loads(idxp.read_text("utf8")) if idxp.exists() else {}
    want = {s for s in a.scenes.split(",") if s}
    jobs, deps = [], {}
    for s in sb["scenes"]:
        tp = s.get("template_props") or {}
        sid = s["scene_id"]
        if s["template_type"] != "anim_scene" or not tp.get("depth") or (want and sid not in want):
            continue
        img = ep / s["asset"]["file"]
        if not img.exists():
            print(f"⚠ {sid}: thiếu {s['asset']['file']}")
            continue
        dep = mdir / "_depth" / f"{img.stem}.png"
        if not dep.exists() or dep.stat().st_mtime < img.stat().st_mtime:
            deps[str(img)] = dep
        par = {"v": VERSION, "depth": tp["depth"], "air": tp.get("air") or {}, "smoke": bool(tp.get("smoke_close")), "zoom": tp.get("bg_zoom", 1), "focus": tp.get("bg_focus", [0.5, 0.5]),
               "camera": s["camera_motion"], "n": s["duration_frames"], "W": W, "H": H}
        key = hashlib.md5((json.dumps(par, sort_keys=True) + str(img.stat().st_mtime_ns)).encode()).hexdigest()
        out = mdir / f"{sid}.mp4"
        if not a.force and not a.probe and out.exists() and idx.get(sid, {}).get("key") == key:
            continue
        only = [0, par["n"] // 2, par["n"] - 1] if a.probe else None
        jobs.append({**par, "sid": sid, "img": str(img), "stamp": img.stat().st_mtime_ns // 10**9, "dep": str(dep), "out": str(mdir / "_thu" / f"{sid}.mp4") if a.probe else str(out), "key": key, "only": only, "threads": 3})
    for img, dep in deps.items():
        depth_of(Path(img), dep)
        print("độ sâu", dep.name, flush=True)
    print(f"cần dựng {len(jobs)} clip", flush=True)
    bad = 0
    with ProcessPoolExecutor(a.jobs) as ex:
        fs = {ex.submit(render, j): j for j in jobs}
        for f in as_completed(fs):
            j = fs[f]
            try:
                print(f.result(), flush=True)
                if not a.probe:
                    idx[j["sid"]] = {"key": j["key"], "frames": j["n"] + TAIL}
                    idxp.write_text(json.dumps(idx, indent=1), "utf8")
            except Exception as e:  # noqa: BLE001
                bad += 1
                print(f"✗ {j['sid']}: {e}", flush=True)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
