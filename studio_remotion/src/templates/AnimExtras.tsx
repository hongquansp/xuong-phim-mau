import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, useCurrentFrame} from 'remotion';
import {assetSrc, isAvailable} from '../components';
import {theme, unit} from '../lib/theme';
import type {Storyboard} from '../lib/types';

/**
 * Phần thêm cho anim_scene (2026-12-11) — cảnh không khai báo các mục này thì không đổi gì.
 * Mọi mốc khung tính từ đầu cảnh; tọa độ 0–1 theo khung hình.
 *   swarm[]      đàn côn trùng/chim: files [a, b] (hai hình vỗ cánh, vẽ quay TRÁI) · n · size (chiều cao mỗi con theo khung)
 *                path [[khung,x,y],…] tâm đàn · spread [x,y] nửa bề rộng đám · from? (hiện từ khung) · z? (mặc định 0 = sau nhân vật,
 *                ≥ 30 = trước) · calm? (bay chậm, lượn) · grow?/shrink? (nhân cỡ tới cuối cảnh) · streak? (rượt theo hàng dài)
 *   rope         sợi dây: from [x,y] hoặc [[khung,x,y],…] (tay) · w? (nhân độ dày) · to [x,y] (đầu kia) · pull [[khung,0–1],…] (1 = căng)
 *   scent        làn hương: path [[khung,x,y],…] · color? · from?, dur? (tan sau khi hết)
 *   multi        nhiều bản của một ảnh hiện lần lượt: file · points? [[x,y,h],…] hoặc n + area [[x1,y1],[x2,y2]] + size [xa, gần] · from, to
 *   source_note  dòng nguồn nhỏ ở đỉnh khung, hiện suốt cảnh (source_note_y: 0–1 — hạ xuống khi cảnh có on_screen_text ở đỉnh; source_note_size: cỡ chữ, mặc định 34)
 *   taps[]       vòng tiếng gõ (2026-12-13, ep27 — tiếng đục trong lòng đất): at [x,y] · beats [khung…] (mỗi mốc một nhát) · r? bán kính lớn nhất
 *                theo chiều rộng khung (mặc định 0,18) · color? (mặc định trắng) — hai vòng tròn nở ra rồi tan trong 16 khung, chấm sáng ở tâm
 *   fx "rewind"  tua băng (2026-12-14, ep31 — "Giờ, tua lại"): from, dur · vạch nhiễu chạy dọc khung, dòng quét, hai mũi tên ◀◀ nhấp nháy giữa khung
 *                (icon_y? 0–1, mặc định 0,44); hình nhạt màu và giật ngang nhẹ (AnimScene). Nối liền qua nhiều cảnh: khai báo lại ở từng cảnh
 */
type Bag = Record<string, unknown>;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const list = (v: unknown, w: number): number[][] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= w && k.every((x) => typeof x === 'number')) as number[][]).slice().sort((a, b) => a[0] - b[0]) : [];
const pair = (v: unknown, d: [number, number]): [number, number] => (Array.isArray(v) && v.length >= 2 ? [num(v[0], d[0]), num(v[1], d[1])] : d);

const along = (ks: number[][], f: number, i: number, soft = true): number => {
  if (!ks.length) return 0.5;
  if (ks.length === 1 || f <= ks[0][0]) return ks[0][i];
  const last = ks[ks.length - 1];
  if (f >= last[0]) return last[i];
  for (let k = 0; k < ks.length - 1; k++) {
    const [a, b] = [ks[k], ks[k + 1]];
    if (f >= a[0] && f <= b[0]) return interpolate(f, [a[0], Math.max(a[0] + 1, b[0])], [a[i], b[i]], {...clamp, easing: soft ? Easing.inOut(Easing.quad) : Easing.linear});
  }
  return last[i];
};

export const Swarm: React.FC<{s: Bag; sb: Storyboard; dur: number; seed: string}> = ({s, sb, dur, seed}) => {
  const f = useCurrentFrame();
  const files = (Array.isArray(s.files) ? (s.files as string[]) : []).filter((x) => isAvailable(sb, x));
  const from = num(s.from, 0);
  if (!files.length || f < from) return null;
  const [W, H] = [sb.width, sb.height];
  const n = Math.round(num(s.n, 20));
  const path = list(s.path, 3);
  const [sx, sy] = pair(s.spread, [0.2, 0.1]);
  const calm = s.calm === true;
  const t = interpolate(f, [from, dur], [0, 1], clamp);
  const k = 1 + (num(s.grow, num(s.shrink, 1)) - 1) * t;
  const bees = Array.from({length: n}, (_, i) => {
    const r = (key: string) => random(`${seed}-${key}-${i}`);
    const depth = r('d'); // 0 xa, 1 gần
    const lag = (s.streak === true ? 14 : 5) * r('l') * (calm ? 0.4 : 1);
    const ang = r('a') * Math.PI * 2;
    const rad = Math.sqrt(r('r'));
    const w = calm ? 0.35 : 1;
    const pos = (g: number): [number, number] => {
      const q = g - lag;
      const wx = Math.sin(q * 0.31 * w * (0.7 + r('u') * 0.7) + r('p') * 7) * 0.5 + Math.sin(q * 0.83 * w + r('q') * 7) * 0.16;
      const wy = Math.sin(q * 0.37 * w * (0.7 + r('v') * 0.7) + r('s') * 7) * 0.5 + Math.sin(q * 0.97 * w + r('t') * 7) * 0.2;
      return [along(path, q, 1) + Math.cos(ang) * rad * sx + wx * sx * 0.35, along(path, q, 2) + Math.sin(ang) * rad * sy + wy * sy * 0.6];
    };
    const [x, y] = pos(f);
    const [x2, y2] = pos(f + 1);
    const trend = along(path, f - lag + 3, 1) - along(path, f - lag - 3, 1);
    const right = Math.abs(trend) > 0.012 ? trend > 0 : r('f') > 0.5;
    const tilt = Math.max(-28, Math.min(28, (Math.atan2((y2 - y) * H, Math.abs((x2 - x) * W) + 6) * 180) / Math.PI)) * 0.6;
    const size = num(s.size, 0.04) * H * (0.55 + depth * 0.85) * k;
    const flap = files[Math.floor((f + i * 3) / 2) % files.length];
    return {i, x, y, right, tilt, size, depth, flap};
  }).sort((a, b) => a.depth - b.depth);
  return (
    <AbsoluteFill style={{zIndex: num(s.z, 0) >= 30 ? 600 : 9, pointerEvents: 'none', opacity: interpolate(f, [from, from + 3], [from > 0 ? 0 : 1, 1], clamp)}}>
      {bees.map((b) => (
        <Img
          key={b.i}
          src={assetSrc(b.flap)}
          style={{position: 'absolute', left: b.x * W, top: b.y * H, height: b.size, width: 'auto', transform: `translate(-50%,-50%) scaleX(${b.right ? -1 : 1}) rotate(${-b.tilt}deg)`, filter: b.depth < 0.35 ? 'brightness(0.82)' : undefined}}
        />
      ))}
    </AbsoluteFill>
  );
};

export const Rope: React.FC<{r: Bag; sb: Storyboard}> = ({r, sb}) => {
  const f = useCurrentFrame();
  const [W, H] = [sb.width, sb.height];
  const fromPath = list(r.from, 3);
  const [ax, ay] = fromPath.length ? [along(fromPath, f, 1), along(fromPath, f, 2)] : pair(r.from, [0.4, 0.6]);
  const w = num(r.w, 1);
  const [bx, by] = pair(r.to, [0.8, 0.2]);
  const pull = list(r.pull, 2);
  const t = pull.length ? along(pull, f, 1) : 1;
  const prev = pull.length ? along(pull, f - 2, 1) : 1;
  const shake = Math.sin(f * 2.4) * Math.min(1, Math.abs(t - prev) * 6) * 10;
  const sag = (1 - t) * 0.1 * H + 6;
  const d = `M ${ax * W} ${ay * H} Q ${((ax + bx) / 2) * W + shake} ${((ay + by) / 2) * H + sag * 2 + shake} ${bx * W} ${by * H}`;
  return (
    <AbsoluteFill style={{zIndex: 9, pointerEvents: 'none'}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <path d={d} fill="none" stroke="#4A2E14" strokeWidth={15 * w} strokeLinecap="round" />
        <path d={d} fill="none" stroke="#D9AE6B" strokeWidth={8 * w} strokeLinecap="round" strokeDasharray={w > 1.5 ? undefined : '15 5'} />
      </svg>
    </AbsoluteFill>
  );
};

export const Scent: React.FC<{s: Bag; sb: Storyboard; seed: string}> = ({s, sb, seed}) => {
  const f = useCurrentFrame();
  const [W, H] = [sb.width, sb.height];
  const from = num(s.from, 0);
  const dur = num(s.dur, 40);
  if (f < from) return null;
  const path = list(s.path, 3);
  const color = typeof s.color === 'string' ? s.color : '#FF8FC4';
  const fade = interpolate(f, [from + dur, from + dur + 14], [1, 0], clamp);
  if (fade <= 0) return null;
  const tail = 26; // đuôi dài bao nhiêu khung
  const strands = [-1, 0, 1].map((k) =>
    Array.from({length: 26}, (_, i) => {
      const q = f - (i / 25) * tail;
      const a = i * 0.42 - f * 0.22 + k * 1.7;
      return q < from ? null : [along(path, q, 1, false) * W + Math.cos(a) * 14, along(path, q, 2, false) * H + k * 46 + Math.sin(a) * (22 + i * 1.5), 1 - i / 25] as const;
    }).filter((x): x is readonly [number, number, number] => x !== null)
  );
  return (
    <AbsoluteFill style={{zIndex: 500, pointerEvents: 'none', opacity: fade}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {/* vẽ đặc rồi làm mờ cả nhóm — tránh lộ hạt ở chỗ hai đoạn chồng nhau */}
        {strands.map((pts, k) => (
          <g key={k} opacity={k === 1 ? 0.95 : 0.8}>
            {pts.slice(1).map((p, i) => (
              <line key={i} x1={pts[i][0]} y1={pts[i][1]} x2={p[0]} y2={p[1]} stroke={k === 1 ? '#FFC2DF' : color} strokeWidth={4 + 44 * p[2] ** 0.8} strokeLinecap="round" />
            ))}
          </g>
        ))}
        {Array.from({length: 12}, (_, i) => {
          const q = f - random(`${seed}-sc-${i}`) * tail;
          if (q < from) return null;
          return <circle key={i} cx={along(path, q, 1, false) * W + (random(`${seed}-sx-${i}`) - 0.5) * 150} cy={along(path, q, 2, false) * H + (random(`${seed}-sy-${i}`) - 0.5) * 230 + Math.sin((f + i * 9) / 6) * 12} r={5 + random(`${seed}-sr-${i}`) * 9} fill="#FFE9F4" opacity={0.85} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

export const Multi: React.FC<{m: Bag; sb: Storyboard; seed: string}> = ({m, sb, seed}) => {
  const f = useCurrentFrame();
  const file = typeof m.file === 'string' ? m.file : '';
  if (!isAvailable(sb, file)) return null;
  const [W, H] = [sb.width, sb.height];
  const from = num(m.from, 0);
  const to = num(m.to, 40);
  let pts = (Array.isArray(m.points) ? m.points : []).filter((p) => Array.isArray(p) && p.length >= 3) as number[][];
  if (!pts.length) {
    const area = Array.isArray(m.area) ? m.area : [];
    const [x1, y1] = pair(area[0], [0.05, 0.25]);
    const [x2, y2] = pair(area[1], [0.95, 0.7]);
    const [hf, hn] = pair(m.size, [0.02, 0.08]);
    pts = Array.from({length: Math.round(num(m.n, 40))}, (_, i) => {
      const d = random(`${seed}-my-${i}`) ** 1.6; // nhiều ở xa
      return [x1 + random(`${seed}-mx-${i}`) * (x2 - x1), y1 + d * (y2 - y1), hf + d * (hn - hf)];
    });
  }
  const order = pts.slice().sort((a, b) => b[1] - a[1]); // gần hiện trước, lan dần ra xa
  return (
    <AbsoluteFill style={{zIndex: 9, pointerEvents: 'none'}}>
      {order.map(([x, y, h], i) => {
        const at = from + (i / Math.max(1, order.length - 1)) ** 0.75 * (to - from);
        const p = interpolate(f, [at, at + 7], [0, 1], {...clamp, easing: Easing.out(Easing.back(2.2))});
        if (f < at) return null;
        return <Img key={i} src={assetSrc(file)} style={{position: 'absolute', left: x * W, top: y * H, height: h * H, width: 'auto', zIndex: Math.round(y * 100), transform: `translate(-50%,0) scale(${p}) rotate(${Math.sin((f + i * 11) / 14) * 2}deg)`, transformOrigin: '50% 0%'}} />;
      })}
    </AbsoluteFill>
  );
};

/** fx "straw": rơm bung ra từ điểm `at` */
export const Straw: React.FC<{fx: Bag; sb: Storyboard; seed: string}> = ({fx, sb, seed}) => {
  const f = useCurrentFrame();
  const t = f - num(fx.from, 0);
  const dur = num(fx.dur, 30);
  if (t < 0 || t > dur + 24) return null;
  const [ax, ay] = pair(fx.at, [0.5, 0.5]);
  return (
    <AbsoluteFill style={{zIndex: 700, pointerEvents: 'none'}}>
      {Array.from({length: 46}, (_, i) => {
        const r = (k: string) => random(`${seed}-st-${k}-${i}`);
        const g = t - r('t') * dur * 0.8;
        if (g < 0 || g > 34) return null;
        const vx = (r('x') - 0.5) * 38;
        const vy = -8 - r('y') * 26;
        return (
          <div
            key={i}
            style={{position: 'absolute', left: ax * sb.width + vx * g, top: ay * sb.height + vy * g + 0.95 * g * g, width: 46 + r('w') * 60, height: 9, borderRadius: 5, background: r('c') > 0.5 ? '#F2C84B' : '#E0A93A', border: '2px solid #7A5416', transform: `translate(-50%,-50%) rotate(${r('a') * 360 + g * (r('v') - 0.5) * 40}deg)`, opacity: interpolate(g, [26, 34], [1, 0], clamp)}}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Giật ngang + nhạt màu cho cả khung khi đang tua băng; null = không tua */
export const rewindOf = (fxs: Bag[], f: number, seed: string): {dx: number; filter: string} | null => {
  const r = fxs.find((x) => x.kind === 'rewind' && f >= num(x.from, 0) && f <= num(x.from, 0) + num(x.dur, 30));
  if (!r) return null;
  return {dx: (random(`${seed}-rw-${Math.floor(f / 2)}`) - 0.5) * 26, filter: 'saturate(0.45) contrast(1.15) brightness(1.08)'};
};

export const Rewind: React.FC<{fx: Bag; sb: Storyboard; seed: string}> = ({fx, sb, seed}) => {
  const f = useCurrentFrame();
  const t = f - num(fx.from, 0);
  if (t < 0 || t > num(fx.dur, 30)) return null;
  const u = unit(sb);
  const [W, H] = [sb.width, sb.height];
  const s = 74 * u;
  const tri = (x: number) => `${x + s},${-s * 0.85} ${x},0 ${x + s},${s * 0.85}`;
  return (
    <AbsoluteFill style={{zIndex: 820, pointerEvents: 'none', overflow: 'hidden'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 3px, rgba(0,0,0,0) 3px, rgba(0,0,0,0) 7px)'}} />
      {Array.from({length: 4}, (_, i) => {
        // dải nhiễu trôi ngược từ dưới lên
        const y = H * (1.15 - ((t * (0.07 + i * 0.013) + i * 0.29) % 1.3));
        const h = (26 + random(`${seed}-rb-${i}`) * 60) * u;
        return (
          <div key={i} style={{position: 'absolute', left: 0, top: y, width: W, height: h, background: 'linear-gradient(180deg, rgba(255,255,255,0), rgba(255,255,255,0.34) 45%, rgba(255,255,255,0))'}}>
            {Array.from({length: 22}, (_, k) => {
              const q = (a: string) => random(`${seed}-rn-${a}-${i}-${k}-${t}`);
              return <div key={k} style={{position: 'absolute', left: q('x') * W, top: q('y') * h, width: (30 + q('w') * 190) * u, height: (2 + q('h') * 5) * u, background: '#fff', opacity: 0.35 + q('o') * 0.6}} />;
            })}
          </div>
        );
      })}
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: t % 10 < 7 ? 0.95 : 0.35, filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.7))'}}>
        <g transform={`translate(${W / 2} ${H * num(fx.icon_y, 0.44)})`} fill="#fff">
          <polygon points={tri(-s)} />
          <polygon points={tri(0)} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export const SourceNote: React.FC<{text: string; sb: Storyboard; dur: number; y?: number | null; size?: number | null}> = ({text, sb, dur, y, size}) => {
  const u = unit(sb);
  if (useCurrentFrame() >= dur) return null; // đoạn chồng hình khi chuyển cảnh: nhường chỗ cho chữ của cảnh sau
  return (
    <AbsoluteFill style={{zIndex: 940, alignItems: 'center', justifyContent: 'flex-start', paddingTop: sb.height * (y ?? (sb.format === 'short' ? 0.1 : 0.05)), pointerEvents: 'none'}}>
      <div style={{fontFamily: theme.font, fontWeight: 600, fontSize: (size ?? 34) * u, lineHeight: 1.3, color: '#fff', background: 'rgba(0,0,0,0.5)', padding: `${8 * u}px ${22 * u}px`, borderRadius: 999}}>{text}</div>
    </AbsoluteFill>
  );
};

export const Taps: React.FC<{list: Bag[]; sb: Storyboard}> = ({list, sb}) => {
  const f = useCurrentFrame();
  const u = unit(sb);
  return (
    <AbsoluteFill style={{zIndex: 80, pointerEvents: 'none'}}>
      <svg width={sb.width} height={sb.height}>
        {list.flatMap((t, k) => {
          const [x, y] = pair(t.at, [0.5, 0.5]);
          const R = num(t.r, 0.18) * sb.width;
          const col = typeof t.color === 'string' ? t.color : '#FFFFFF';
          const beats = (Array.isArray(t.beats) ? t.beats : []).filter((b): b is number => typeof b === 'number');
          return beats.flatMap((b, i) =>
            [0, 5].map((lag) => {
              const q = (f - b - lag) / 16;
              if (q < 0 || q > 1) return null;
              const e = 1 - (1 - q) * (1 - q);
              return <circle key={`${k}-${i}-${lag}`} cx={x * sb.width} cy={y * sb.height} r={R * (0.12 + 0.88 * e)} fill="none" stroke={col} strokeWidth={(10 * (1 - q) + 3) * u} opacity={(1 - q) * (lag ? 0.55 : 0.9)} />;
            }).concat(f >= b && f < b + 5 ? [<circle key={`${k}-${i}-c`} cx={x * sb.width} cy={y * sb.height} r={(14 - (f - b) * 2) * u} fill={col} opacity={0.9} />] : [])
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
