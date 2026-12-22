import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {assetSrc, isAvailable} from '../components';
import {displayFont, theme, unit} from '../lib/theme';
import type {Storyboard} from '../lib/types';

/**
 * Nhãn dán, phiếu, thanh đơn hàng và không khí cho anim_scene (2026-12-12) — cảnh không khai báo thì không đổi gì.
 * Mọi mốc khung tính từ đầu cảnh; tọa độ 0–1 theo khung hình (nhãn gắn nền tự đi theo bg_zoom/bg_focus).
 *   labels[]     nhãn giấy dán theo phối cảnh: text · quad 4 góc [[x,y]×4] (trái trên → phải trên → phải dưới → trái dưới) đo trên ảnh nền
 *                enter_at? (bật ra) · stamp_at? (nảy + dấu giọt nước) · seal? (đã có dấu) · peel? [[khung,0–1],…] (bong mép phải, rủ quanh góc trái trên)
 *                flip_to? {text, at, half?} (lật sang mặt sau; half = dừng ở cạnh) · fly? [[khung,0–1],…] + to [4 góc] (bay đi)
 *                path? [[khung,x,y],…] + w (nhãn tự do, không cần quad) · spin_from? (xoay tít, chữ nhòe) · fly_in? {from [x,y], spin, land_at} · z?
 *                strike_at? (gạch chéo đỏ trong 6 khung) · style "chalk" → chữ phấn viết dần (AnimCards.tsx)
 *                Nhãn dán trên một LỚP: khai báo ở lớp đó, layers[].label = {text, quad (theo ảnh của lớp), aspect (rộng/cao của ảnh)}
 *   order        thanh đơn hàng: step 1–3 · status · line? (dòng nhỏ) · in_at? (âm = có sẵn từ khung 0)
 *   phieu        tờ phiếu giấy: lines [[chữ, khung hiện],…] · note? · stamp? [chữ, khung] · at [x,y]
 *   fleet        bảng ảnh lặp: file · n · cols · area [[x1,y1],[x2,y2]] · size · appear [từ, tới] · grey? (số cái xám đi) · grey_at? [từ, tới] · lift?
 *   tracers      vệt đạn ngang: from · dur · y · n · dir left|right          paint   nét cọ trắng: from · dur · strokes [[[x1,y],[x2,y]],…]
 *   mist         sương trắng: density số hoặc [[khung,d],…]                   ripple  gợn nước: at · beats [khung…] · r?
 *   shadow_wipe  bóng phủ từ trên xuống: from · dur                            snow    tuyết quanh một chỗ: from · at · w
 *   smoke        khói mỏng: at · from?                                         heat    true: hơi nóng cam rung ở viền
 *   scribble     true: nét bút chì nguệch ngoạc trên mặt giấy                  cam     [[khung, phóng, x, y],…] máy quay theo điểm (thay camera_motion)
 *   places       [[chữ, x, y, khung hiện, cỡ?],…] tên chặng (cỡ: hệ số chữ, mặc định 1) · places_z? lớp (mặc định 8 — dưới nhân vật; 60 = nổi trên)                         route   [[x,y],…] đường bay chấm chấm
 * Lớp nhân vật có thêm dark [[khung,0–1],…] (1 = bóng đen hoàn toàn).
 */
type Bag = Record<string, unknown>;
type Pt = [number, number];
type Quad = [Pt, Pt, Pt, Pt];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
const pair = (v: unknown, d: Pt): Pt => (Array.isArray(v) && v.length >= 2 ? [num(v[0], d[0]), num(v[1], d[1])] : d);
const keysOf = (v: unknown, w: number): number[][] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= w && k.every((x) => typeof x === 'number')) as number[][]).slice().sort((a, b) => a[0] - b[0]) : [];
const at = (ks: number[][], f: number, i: number): number => {
  if (!ks.length) return 0;
  if (f <= ks[0][0]) return ks[0][i];
  const last = ks[ks.length - 1];
  if (f >= last[0]) return last[i];
  const k = ks.findIndex((_, j) => j < ks.length - 1 && f >= ks[j][0] && f <= ks[j + 1][0]);
  const [a, b] = [ks[k], ks[k + 1]];
  return interpolate(f, [a[0], Math.max(a[0] + 1, b[0])], [a[i], b[i]], {...clamp, easing: Easing.inOut(Easing.quad)});
};
const quadOf = (v: unknown): Quad | null => (Array.isArray(v) && v.length === 4 && v.every((p) => Array.isArray(p) && p.length >= 2) ? (v.map((p) => pair(p, [0, 0])) as Quad) : null);

/** Ma trận đưa hình chữ nhật w×h (góc trái trên ở 0,0) khít vào tứ giác q (px) */
export const project = (w: number, h: number, q: Quad): string => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const [dx1, dx2, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-6;
  const g = (sx * dy2 - dx2 * sy) / det;
  const k = (dx1 * sy - sx * dy1) / det;
  const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((v) => v.toFixed(8)).join(',')})`;
};
const center = (q: Quad): Pt => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];
const mapQ = (q: Quad, fn: (p: Pt) => Pt): Quad => q.map(fn) as Quad;
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Một tấm nhãn giấy; q = 4 góc (px) trong hệ tọa độ của khung chứa */
const Paper: React.FC<{q: Quad; aspect: number; text: string; seal: number; blur: number; seed: string; strike?: number}> = ({q, aspect, text, seal, blur, seed, strike = 0}) => {
  const h = 240;
  const w = h * aspect;
  const len = Math.max(1, Array.from(text).length);
  const size = Math.min(h * 0.66, (w * 0.84) / (0.66 * len));
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', transform: project(w, h, q), filter: blur > 0.2 ? `blur(${blur}px)` : undefined}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(160deg, #FFF6DD 0%, #F7E6BE 62%, #E9D09A 100%)',
          border: `${h * 0.03}px solid #5A3A1B`,
          borderRadius: h * 0.05,
          boxShadow: `0 ${h * 0.04}px ${h * 0.07}px rgba(30,15,0,0.45)`,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <div style={{position: 'absolute', inset: h * 0.055, border: `${h * 0.012}px dashed rgba(120,70,30,0.55)`, borderRadius: h * 0.03}} />
        <span style={{fontFamily: displayFont, fontWeight: 800, fontSize: size, lineHeight: 1.1, letterSpacing: size * 0.02, color: '#B3261E', whiteSpace: 'nowrap', paddingTop: size * 0.06}}>{text}</span>
        {seal > 0 && (
          <svg viewBox="0 0 100 100" style={{position: 'absolute', right: -h * 0.07, bottom: -h * 0.08, width: h * 0.42, height: h * 0.42, opacity: Math.min(1, seal * 1.4) * 0.85, transform: `rotate(-14deg) scale(${2 - seal})`}}>
            <circle cx="50" cy="50" r="44" fill="none" stroke="#1F5FA8" strokeWidth="7" />
            <circle cx="50" cy="50" r="33" fill="none" stroke="#1F5FA8" strokeWidth="3" />
            <path d="M50 26 C60 42 66 49 66 58 A16 16 0 0 1 34 58 C34 49 40 42 50 26 Z" fill="#1F5FA8" />
          </svg>
        )}
        {strike > 0 && (
          <svg viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', inset: 0, width: w, height: h, overflow: 'visible'}}>
            {[
              [w * 0.08, h * 0.12, w * 0.92, h * 0.88],
              [w * 0.92, h * 0.12, w * 0.08, h * 0.88],
            ].map(([x1, y1, x2, y2], k) => {
              const len = Math.hypot(x2 - x1, y2 - y1);
              const t = Math.min(1, Math.max(0, strike * 2 - k));
              return t > 0 ? <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#D3141B" strokeWidth={h * 0.11} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - t)} opacity={0.92} /> : null;
            })}
          </svg>
        )}
      </div>
      {/* băng keo giấy ở hai góc trên */}
      {[0, 1].map((k) => (
        <div key={k} style={{position: 'absolute', top: -h * 0.07, left: k ? undefined : -h * 0.08, right: k ? -h * 0.08 : undefined, width: h * 0.42, height: h * 0.15, background: 'rgba(226,199,140,0.92)', transform: `rotate(${k ? 24 + random(seed) * 8 : -26}deg)`, boxShadow: '0 2px 5px rgba(0,0,0,0.25)'}} />
      ))}
    </div>
  );
};

type Zoom = {z: number; x: number; y: number};
/** view = kích thước px của khung chứa; zoom = phép phóng nền để nhãn bám theo ảnh nền */
const OneLabel: React.FC<{l: Bag; W: number; H: number; zoom: Zoom; seed: string; dur: number}> = ({l, W, H, zoom, seed, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const px = (p: Pt): Pt => [(zoom.x + (p[0] - zoom.x) * zoom.z) * W, (zoom.y + (p[1] - zoom.y) * zoom.z) * H];
  const enterAt = num(l.enter_at, -999);
  if (f < enterAt) return null;
  const path = keysOf(l.path, 3);
  const raw = quadOf(l.quad);
  let q: Quad;
  let aspect: number;
  if (path.length) {
    const w = num(l.w, 0.3) * W;
    const hh = w / 2.5;
    const c: Pt = [at(path, f, 1) * W, at(path, f, 2) * H];
    const moving = Math.hypot((at(path, f + 1, 1) - at(path, f - 1, 1)) * W, (at(path, f + 1, 2) - at(path, f - 1, 2)) * H);
    const tilt = (Math.sin(f / 7) * 5 + Math.min(10, moving * 0.5)) * (Math.PI / 180);
    const rot = ([x, y]: Pt): Pt => [c[0] + x * Math.cos(tilt) - y * Math.sin(tilt), c[1] + x * Math.sin(tilt) + y * Math.cos(tilt) + Math.sin(f / 9) * 6];
    q = [rot([-w / 2, -hh / 2]), rot([w / 2, -hh / 2]), rot([w / 2, hh / 2]), rot([-w / 2, hh / 2])];
    aspect = 2.5;
  } else if (raw) {
    q = mapQ(raw, px);
    aspect = (dist(q[0], q[1]) + dist(q[3], q[2])) / Math.max(1, dist(q[0], q[3]) + dist(q[1], q[2]));
  } else return null;

  let text = str(l.text);
  let blur = 0;
  // bay rời khỏi chỗ dán
  const fly = keysOf(l.fly, 2);
  const to = quadOf(l.to);
  if (fly.length && to) {
    const t = at(fly, f, 1);
    const t2 = to.map((p) => [p[0] * W, p[1] * H]) as Quad;
    const wob = Math.sin(f / 5) * 26 * Math.min(1, t * 4);
    q = q.map((p, i) => [p[0] + (t2[i][0] - p[0]) * t + wob, p[1] + (t2[i][1] - p[1]) * t + Math.sin(f / 4 + (i % 2 ? 1.4 : 0)) * 14 * Math.min(1, t * 5)]) as Quad;
  }
  // bay vào, xoay tít rồi áp xuống
  const fi = isBag(l.fly_in) ? l.fly_in : null;
  let squash = 1;
  if (fi) {
    const land = num(fi.land_at, 12);
    const t = interpolate(f, [0, land], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
    const from = pair(fi.from, [0.5, -0.1]);
    const c = center(q);
    const dx = (from[0] * W - c[0]) * (1 - t);
    const dy = (from[1] * H - c[1]) * (1 - t);
    const th = (1 - t) * num(fi.spin, 2) * Math.PI * 2;
    q = mapQ(q, (p) => [p[0] + dx, p[1] + dy]);
    squash = Math.max(0.06, Math.abs(Math.cos(th)));
    blur = t < 1 ? 5 : 0;
  }
  // xoay tít tại chỗ, nhanh dần
  if (typeof l.spin_from === 'number' && f >= l.spin_from) {
    const t = f - l.spin_from;
    squash = Math.max(0.06, Math.abs(Math.cos(0.06 * t * t)));
    blur = Math.min(7, t * 0.8);
    if (t > 2) text = '';
  }
  // lật sang mặt sau
  const fl = isBag(l.flip_to) ? l.flip_to : null;
  if (fl) {
    const a = num(fl.at, 10);
    if (fl.half === true) squash *= interpolate(f, [a, Math.max(a + 1, dur - 1)], [1, 0.12], clamp);
    else {
      squash *= Math.max(0.04, Math.abs(Math.cos(interpolate(f, [a, a + 8], [0, Math.PI], {...clamp, easing: Easing.inOut(Easing.quad)}))));
      if (f >= a + 4) text = str(fl.text);
    }
  }
  if (squash < 1) {
    const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const [ml, mr] = [mid(q[0], q[3]), mid(q[1], q[2])];
    const s = (p: Pt, m: Pt): Pt => [m[0] + (p[0] - m[0]) * squash, m[1] + (p[1] - m[1]) * squash];
    q = [s(q[0], ml), s(q[1], mr), s(q[2], mr), s(q[3], ml)];
  }
  // bong mép: rủ xuống quanh góc trái trên
  const peel = keysOf(l.peel, 2);
  if (peel.length) {
    const th = at(peel, f, 1) * 52 * (Math.PI / 180) + (at(peel, f, 1) > 0.3 ? Math.sin(f / 3) * 0.02 : 0);
    const o = q[0];
    q = mapQ(q, ([x, y]) => [o[0] + (x - o[0]) * Math.cos(th) - (y - o[1]) * Math.sin(th), o[1] + (x - o[0]) * Math.sin(th) + (y - o[1]) * Math.cos(th)]);
  }
  // nảy khi đóng dấu / bật ra
  let sc = 1;
  const stampAt = typeof l.stamp_at === 'number' ? l.stamp_at : null;
  if (stampAt !== null && f >= stampAt) sc *= 1 + 0.16 * Math.exp(-(f - stampAt) / 3.2) * Math.cos((f - stampAt) / 1.6);
  if (enterAt > -900) sc *= spring({frame: f - enterAt, fps, config: {damping: 11, stiffness: 220, mass: 0.5}});
  if (sc !== 1) {
    const c = center(q);
    q = mapQ(q, (p) => [c[0] + (p[0] - c[0]) * sc, c[1] + (p[1] - c[1]) * sc]);
  }
  const seal = l.seal === true ? 1 : stampAt !== null && l.no_seal !== true ? interpolate(f, [stampAt, stampAt + 3], [0, 1], clamp) : 0;
  // gạch chéo đỏ (sai / bị gạch bỏ), vẽ trong 6 khung
  const strike = typeof l.strike_at === 'number' ? interpolate(f, [l.strike_at, l.strike_at + 6], [0, 1], clamp) : 0;
  return <Paper q={q} aspect={aspect} text={text} seal={seal} blur={blur} seed={seed} strike={strike} />;
};

export const Labels: React.FC<{list: Bag[]; sb: Storyboard; zoom: Zoom; seed: string; dur: number}> = ({list, sb, zoom, seed, dur}) => (
  <>
    {list.map((l, i) => (
      <div key={i} style={{position: 'absolute', inset: 0, zIndex: 10 + Math.round(num(l.z, -1)), pointerEvents: 'none'}}>
        <OneLabel l={l} W={sb.width} H={sb.height} zoom={l.path ? {z: 1, x: 0.5, y: 0.5} : zoom} seed={`${seed}-lb${i}`} dur={dur} />
      </div>
    ))}
  </>
);

/** Nhãn dán trên ảnh của một lớp (đi, xoay, phóng cùng lớp đó) */
export const LayerLabel: React.FC<{label: Bag; h: number; seed: string; dur: number}> = ({label, h, seed, dur}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: h * num(label.aspect, 1), height: h, pointerEvents: 'none'}}>
    <OneLabel l={label} W={h * num(label.aspect, 1)} H={h} zoom={{z: 1, x: 0.5, y: 0.5}} seed={seed} dur={dur} />
  </div>
);

const TankIcon: React.FC<{size: number; color: string}> = ({size, color}) => (
  <svg viewBox="0 0 120 70" style={{width: size, height: (size * 70) / 120, display: 'block'}}>
    <path d="M6 46 L34 12 Q38 8 45 8 L92 8 Q100 8 104 14 L115 34 Q118 41 112 47 L96 60 Q92 63 86 63 L22 63 Q4 62 6 46 Z" fill={color} stroke="#3B2410" strokeWidth="5" strokeLinejoin="round" />
    <rect x="44" y="28" width="30" height="20" rx="3" fill="#F3E3C3" stroke="#3B2410" strokeWidth="4" />
    <rect x="72" y="34" width="34" height="7" rx="3" fill="#3B2410" />
  </svg>
);

/** Thanh đơn hàng ba chặng — bìa kraft, chiếc xe nhỏ đứng ở chặng hiện tại (thiết kế riêng của xưởng) */
export const OrderBar: React.FC<{o: Bag; sb: Storyboard; dur: number}> = ({o, sb, dur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const inAt = num(o.in_at, 0);
  if (f < inAt || f >= dur) return null;
  const s = spring({frame: f - inAt, fps, config: {damping: 13, stiffness: 200, mass: 0.6}});
  const step = Math.max(1, Math.min(3, Math.round(num(o.step, 1))));
  const status = str(o.status);
  const done = step === 3;
  const W = 850 * u;
  const size = Math.min(112 * u, (W * 0.88) / (0.62 * Math.max(1, Array.from(status).length)));
  const x = (k: number) => 0.14 + k * 0.36;
  const run = done ? interpolate(f - inAt, [0, 10], [x(1), x(2)], {...clamp, easing: Easing.out(Easing.cubic)}) : x(step - 1) + (step === 2 ? Math.sin(f / 10) * 0.012 + 0.04 : 0);
  return (
    <AbsoluteFill style={{zIndex: 945, alignItems: 'center', justifyContent: 'flex-start', paddingTop: sb.height * 0.092, pointerEvents: 'none'}}>
      <div style={{width: W, transform: `translateY(${(1 - s) * -420 * u}px)`, background: 'linear-gradient(180deg, #F8EBCD, #EBD3A0)', border: `${6 * u}px solid #5A3A1B`, borderRadius: 26 * u, boxShadow: `0 ${12 * u}px ${26 * u}px rgba(0,0,0,0.4)`, padding: `${16 * u}px 0 ${20 * u}px`, position: 'relative'}}>
        <div style={{fontFamily: displayFont, fontWeight: 800, fontSize: size, lineHeight: 1.16, textAlign: 'center', color: done ? '#1E7A3C' : '#7A2E12', whiteSpace: 'nowrap', transform: done ? `scale(${1 + 0.14 * Math.exp(-Math.max(0, f - inAt - 4) / 5)})` : undefined}}>{status}</div>
        {str(o.line) && <div style={{fontFamily: theme.font, fontWeight: 700, fontSize: 38 * u, lineHeight: 1.2, textAlign: 'center', color: '#5A3A1B'}}>{str(o.line)}</div>}
        <div style={{position: 'relative', height: 76 * u, marginTop: 6 * u}}>
          <div style={{position: 'absolute', left: `${x(0) * 100}%`, right: `${(1 - x(2)) * 100}%`, top: 54 * u, height: 10 * u, borderRadius: 9, background: 'repeating-linear-gradient(90deg,#B99058 0 18px,rgba(0,0,0,0) 18px 30px)'}} />
          <div style={{position: 'absolute', left: `${x(0) * 100}%`, width: `${(run - x(0)) * 100}%`, top: 54 * u, height: 10 * u, borderRadius: 9, background: '#1E7A3C'}} />
          {[0, 1, 2].map((k) => (
            <div key={k} style={{position: 'absolute', left: `${x(k) * 100}%`, top: 59 * u, width: 30 * u, height: 30 * u, marginLeft: -15 * u, marginTop: -15 * u, borderRadius: '50%', background: k < step ? '#1E7A3C' : '#F8EBCD', border: `${5 * u}px solid #5A3A1B`, boxSizing: 'border-box'}} />
          ))}
          <div style={{position: 'absolute', left: `${run * 100}%`, top: -4 * u, transform: `translateX(-50%) translateY(${Math.abs(Math.sin(f / 3)) * (done ? 0 : 3)}px)`}}>
            <TankIcon size={96 * u} color="#8A7446" />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Tờ phiếu gửi hàng: từng dòng hiện theo lời, dấu đỏ ở cuối */
export const Phieu: React.FC<{p: Bag; sb: Storyboard}> = ({p, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const [x, y] = pair(p.at, [0.5, 0.55]);
  const lines = (Array.isArray(p.lines) ? p.lines : []).filter((l): l is [string, number] => Array.isArray(l) && typeof l[0] === 'string');
  const stamp = Array.isArray(p.stamp) ? p.stamp : null;
  const s = spring({frame: f, fps, config: {damping: 15, stiffness: 190, mass: 0.6}});
  const W = 900 * u;
  const st = stamp ? f - num(stamp[1], 999) : -1;
  return (
    <div style={{position: 'absolute', left: x * sb.width, top: y * sb.height, width: W, transform: `translate(-50%,-50%) translateX(${(1 - s) * sb.width}px) rotate(${-2 + (st >= 0 ? Math.exp(-st / 3) * 1.6 : 0)}deg)`, zIndex: 60, background: 'linear-gradient(165deg,#FFF7E1,#F3DFB3)', border: `${6 * u}px solid #5A3A1B`, borderRadius: 18 * u, boxShadow: `0 ${18 * u}px ${34 * u}px rgba(0,0,0,0.45)`, padding: `${40 * u}px ${30 * u}px ${34 * u}px`, boxSizing: 'border-box', minHeight: 430 * u}}>
      <div style={{position: 'absolute', left: '50%', top: -26 * u, width: 190 * u, height: 52 * u, marginLeft: -95 * u, background: 'rgba(222,192,130,0.95)', transform: 'rotate(2deg)', boxShadow: '0 2px 6px rgba(0,0,0,0.25)'}} />
      {lines.map(([t, a], i) => {
        const q = spring({frame: f - a, fps, config: {damping: 12, stiffness: 240, mass: 0.45}});
        const size = Math.min(118 * u, (W * 0.88) / (0.62 * Array.from(t).length));
        return <div key={i} style={{fontFamily: displayFont, fontWeight: 800, fontSize: size, lineHeight: 1.2, textAlign: 'center', color: i ? '#4A2E14' : '#B3261E', whiteSpace: 'nowrap', opacity: f < a ? 0 : 1, transform: `scale(${0.6 + 0.4 * q})`}}>{t}</div>;
      })}
      {str(p.note) && <div style={{fontFamily: theme.font, fontWeight: 600, fontSize: 38 * u, textAlign: 'center', color: '#7A5A33', marginTop: 14 * u}}>({str(p.note)})</div>}
      {stamp && st >= 0 && (
        <div style={{position: 'absolute', right: 34 * u, bottom: -46 * u, padding: `${8 * u}px ${26 * u}px`, border: `${8 * u}px solid #C62121`, borderRadius: 14 * u, color: '#C62121', background: 'rgba(255,246,222,0.94)', fontFamily: displayFont, fontWeight: 800, fontSize: 66 * u, lineHeight: 1.15, whiteSpace: 'nowrap', transform: `rotate(-7deg) scale(${1 + 0.7 * Math.exp(-st / 1.8)})`, opacity: Math.min(1, (st + 1) / 2)}}>{String(stamp[0])}</div>
      )}
    </div>
  );
};

export const Fleet: React.FC<{m: Bag; sb: Storyboard; seed: string}> = ({m, sb, seed}) => {
  const f = useCurrentFrame();
  const file = str(m.file);
  if (!isAvailable(sb, file)) return null;
  const [W, H] = [sb.width, sb.height];
  const n = Math.round(num(m.n, 20));
  const cols = Math.max(1, Math.round(num(m.cols, 7)));
  const rows = Math.ceil(n / cols);
  const area = Array.isArray(m.area) ? m.area : [];
  const [x1, y1] = pair(area[0], [0.12, 0.26]);
  const [x2, y2] = pair(area[1], [0.88, 0.7]);
  const [a0, a1] = pair(m.appear, [0, 20]);
  const grey = Math.round(num(m.grey, 0));
  const [g0, g1] = pair(m.grey_at, [0, 12]);
  // chọn cái nào xám: thứ tự xáo trộn cố định (không theo mã cảnh, để hai cảnh cùng bảng khớp nhau)
  const order = Array.from({length: n}, (_, i) => i).sort((a, b) => random(`fleet-${a}`) - random(`fleet-${b}`));
  const rank = new Map(order.slice(0, grey).map((i, k) => [i, k]));
  const size = num(m.size, 0.05) * H;
  return (
    <AbsoluteFill style={{zIndex: 9, pointerEvents: 'none'}}>
      {Array.from({length: n}, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = (x1 + ((x2 - x1) * c) / Math.max(1, cols - 1)) * W;
        const y = (y1 + ((y2 - y1) * r) / Math.max(1, rows - 1)) * H;
        const t0 = a0 + ((a1 - a0) * (r * cols + c)) / Math.max(1, n - 1);
        if (f < t0) return null;
        const p = interpolate(f, [t0, t0 + 6], [0, 1], {...clamp, easing: Easing.out(Easing.back(2))});
        const k = rank.get(i);
        const off = k === undefined ? 0 : interpolate(f, [g0 + ((g1 - g0) * k) / Math.max(1, grey - 1), g0 + ((g1 - g0) * k) / Math.max(1, grey - 1) + 4], [0, 1], clamp);
        const up = m.lift === true && k === undefined ? interpolate(f, [0, 30], [0, 0.011 * H], {...clamp, easing: Easing.inOut(Easing.quad)}) : 0;
        const rot = (random(`fleet-r-${i}`) - 0.5) * 8 + off * (random(`fleet-t-${i}`) - 0.5) * 90 + Math.sin(f / 2 + i) * 0.8 * (1 - off);
        return (
          <React.Fragment key={i}>
            <Img src={assetSrc(file)} style={{position: 'absolute', left: x, top: y - up, height: size, width: 'auto', transform: `translate(-50%,-50%) scale(${p * (1 - off * 0.08)}) rotate(${rot}deg)`, filter: off > 0 ? `grayscale(${off}) brightness(${1.28 - 0.78 * off})` : 'brightness(1.28) saturate(1.15) drop-shadow(0 5px 5px rgba(0,0,0,0.45))'}} />
            {off > 0.5 &&
              [0, 1, 2].map((s) => {
                const q = ((f + s * 11 + i * 5) % 33) / 33;
                return <div key={s} style={{position: 'absolute', left: x + Math.sin(q * 4 + i) * 10, top: y - size * (0.3 + q * 0.7), width: size * (0.25 + q * 0.35), height: size * (0.25 + q * 0.35), marginLeft: -size * 0.2, borderRadius: '50%', background: 'rgba(70,66,62,0.75)', opacity: (1 - q) * 0.8}} />;
              })}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

export const Tracers: React.FC<{t: Bag; sb: Storyboard; seed: string}> = ({t, sb, seed}) => {
  const f = useCurrentFrame() - num(t.from, 0);
  const dur = num(t.dur, 16);
  if (f < 0 || f > dur + 8) return null;
  const left = str(t.dir, 'left') === 'left';
  return (
    <AbsoluteFill style={{zIndex: 620, pointerEvents: 'none', overflow: 'hidden'}}>
      {Array.from({length: Math.round(num(t.n, 8))}, (_, i) => {
        const g = f - (i / num(t.n, 8)) * dur;
        if (g < 0 || g > 8) return null;
        const p = g / 8;
        const len = 300;
        const x = left ? (1.2 - p * 1.6) * sb.width : (-0.2 + p * 1.6) * sb.width;
        const y = (num(t.y, 0.35) + (random(`${seed}-tr-${i}`) - 0.5) * 0.02) * sb.height;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: len, height: 17, borderRadius: 9, transform: `translate(-50%,-50%) rotate(${left ? -1 : 1}deg)`, background: `linear-gradient(${left ? 90 : 270}deg, #FFF3B0 0%, #FF8A1E 30%, rgba(255,110,20,0) 100%)`, boxShadow: '0 0 18px rgba(255,120,20,0.9)'}} />;
      })}
    </AbsoluteFill>
  );
};

/** Nét cọ trắng uốn như chữ viết tay nhưng không thành chữ */
export const PaintStrokes: React.FC<{p: Bag; sb: Storyboard}> = ({p, sb}) => {
  const f = useCurrentFrame();
  const from = num(p.from, 0);
  const dur = Math.max(1, num(p.dur, 30));
  const strokes = (Array.isArray(p.strokes) ? p.strokes : []) as number[][][];
  const n = Math.max(1, strokes.length);
  const [W, H] = [sb.width, sb.height];
  return (
    <AbsoluteFill style={{zIndex: 8, pointerEvents: 'none'}}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {strokes.map((s, i) => {
          const [a, b] = [pair(s[0], [0.1, 0.4]), pair(s[1], [0.9, 0.4])];
          const t = interpolate(f, [from + (i / n) * dur, from + ((i + 1) / n) * dur], [0, 1], clamp);
          const N = 160;
          const pts = Array.from({length: Math.round(N * t) + 1}, (_, k) => {
            const q = k / N;
            const ph = q * Math.PI * 2 * (9 + i * 2) + i;
            const amp = 0.021 * H * (0.65 + 0.35 * Math.sin(q * 17 + i * 3));
            return `${((a[0] + (b[0] - a[0]) * q) * W + Math.cos(ph) * 0.018 * W).toFixed(1)},${((a[1] + (b[1] - a[1]) * q) * H + Math.sin(ph) * amp).toFixed(1)}`;
          });
          if (t <= 0) return null;
          return <polyline key={i} points={pts.join(' ')} fill="none" stroke="#F7F4EA" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" opacity={0.94} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

export const Mist: React.FC<{m: Bag; sb: Storyboard; seed: string}> = ({m, sb, seed}) => {
  const f = useCurrentFrame();
  const ks = keysOf(m.density, 2);
  const d = ks.length ? at(ks, f, 1) : num(m.density, 0.6);
  return (
    <AbsoluteFill style={{zIndex: 14, pointerEvents: 'none', overflow: 'hidden', maskImage: 'linear-gradient(180deg, black 0%, black 60%, transparent 76%)', WebkitMaskImage: 'linear-gradient(180deg, black 0%, black 60%, transparent 76%)'}}>
      <AbsoluteFill style={{background: '#EEF3F3', opacity: Math.min(0.96, d)}} />
      {Array.from({length: 7}, (_, i) => {
        const w = (0.9 + random(`${seed}-mw-${i}`) * 0.8) * sb.width;
        const x = (random(`${seed}-mx-${i}`) * 1.2 - 0.1) * sb.width + Math.sin(f / 60 + i) * 60 + (i % 2 ? 1 : -1) * f * 0.8;
        const y = (0.12 + i * 0.085) * sb.height;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: w, height: w * 0.36, marginLeft: -w / 2, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 68%)', opacity: 0.25 * Math.min(1, d * 4) + d * 0.55}} />;
      })}
    </AbsoluteFill>
  );
};

export const Ripple: React.FC<{r: Bag; sb: Storyboard}> = ({r, sb}) => {
  const f = useCurrentFrame();
  const [x, y] = pair(r.at, [0.5, 0.5]);
  const R = num(r.r, 0.16) * sb.width;
  const flat = num(r.flat, 0.34);
  const beats = (Array.isArray(r.beats) ? r.beats : []).filter((b): b is number => typeof b === 'number');
  return (
    <AbsoluteFill style={{zIndex: 80, pointerEvents: 'none'}}>
      <svg width={sb.width} height={sb.height}>
        <defs>
          <clipPath id="mat-nuoc"><ellipse cx={x * sb.width} cy={y * sb.height} rx={R} ry={R * flat} /></clipPath>
        </defs>
        <g clipPath="url(#mat-nuoc)">
          {beats.flatMap((b, i) =>
            [0, 4, 8].map((lag) => {
              const t = (f - b - lag) / 16;
              if (t < 0 || t > 1) return null;
              return <ellipse key={`${i}-${lag}`} cx={x * sb.width} cy={y * sb.height} rx={R * t * 1.05} ry={R * flat * t * 1.05} fill="none" stroke="#FFFFFF" strokeWidth={13 * (1 - t) + 4} opacity={(1 - t) * 0.95} />;
            })
          )}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export const ShadowWipe: React.FC<{s: Bag; sb: Storyboard}> = ({s, sb}) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [num(s.from, 0), num(s.from, 0) + num(s.dur, 8)], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  return <div style={{position: 'absolute', left: '-10%', top: 0, width: '120%', height: sb.height * 1.1 * t, zIndex: 500, background: 'linear-gradient(180deg, rgba(14,18,34,0.46) 0%, rgba(14,18,34,0.34) 86%, rgba(14,18,34,0) 100%)', mixBlendMode: 'multiply', pointerEvents: 'none'}} />;
};

/** fx kind "burst": chớp sao tại một điểm (tia lửa đầu nòng, tiếng gõ "keng") — không phủ cả khung như flash */
export const Burst: React.FC<{fx: Bag; sb: Storyboard; seed: string}> = ({fx, sb, seed}) => {
  const f = useCurrentFrame() - num(fx.from, 0);
  const dur = num(fx.dur, 6);
  if (f < 0 || f > dur) return null;
  const [x, y] = pair(fx.at, [0.5, 0.5]);
  const R = num(fx.size, 0.1) * sb.width * interpolate(f, [0, 1.5, dur], [0.6, 1.1, 0.75], clamp);
  const star = (r: number, k: number) => Array.from({length: 20}, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + random(`${seed}-${k}-a`) * 2;
    const q = r * (i % 2 ? 0.45 : 0.8 + random(`${seed}-${k}-${i}`) * 0.4);
    return `${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`;
  }).join(' ');
  return (
    <svg width={sb.width} height={sb.height} style={{position: 'absolute', left: 0, top: 0, zIndex: 650, opacity: interpolate(f, [dur - 2, dur], [1, 0], clamp)}}>
      <g transform={`translate(${x * sb.width} ${y * sb.height})`}>
        <polygon points={star(R, 1)} fill="#FF9A1F" stroke="#3B1A08" strokeWidth={7} strokeLinejoin="round" />
        <polygon points={star(R * 0.58, 2)} fill="#FFF3B0" />
      </g>
    </svg>
  );
};

export const Snow: React.FC<{s: Bag; sb: Storyboard; seed: string}> = ({s, sb, seed}) => {
  const f = useCurrentFrame() - num(s.from, 0);
  if (f < 0) return null;
  const [x, y] = pair(s.at, [0.6, 0.6]);
  const w = num(s.w, 0.4);
  const h = num(s.h, 0.42);
  return (
    <AbsoluteFill style={{zIndex: 300, pointerEvents: 'none', opacity: interpolate(f, [0, 4], [0, 1], clamp)}}>
      {Array.from({length: 46}, (_, i) => {
        const r = (k: string) => random(`${seed}-sn-${k}-${i}`);
        const q = (r('y') + f * (0.012 + r('v') * 0.012)) % 1;
        const d = 14 + r('d') * 22;
        return <div key={i} style={{position: 'absolute', left: (x - w / 2 + r('x') * w) * sb.width + Math.sin(f / 6 + i) * 12, top: (y - h / 2 + q * h) * sb.height, width: d, height: d, borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 0 0 3px rgba(90,130,170,0.45)', opacity: Math.sin(q * Math.PI)}} />;
      })}
    </AbsoluteFill>
  );
};

export const Smoke: React.FC<{s: Bag; sb: Storyboard; seed: string}> = ({s, sb, seed}) => {
  const f = useCurrentFrame() - num(s.from, -60);
  if (f < 0) return null;
  const [x, y] = pair(s.at, [0.5, 0.4]);
  const k = num(s.size, 1);
  return (
    <AbsoluteFill style={{zIndex: 30, pointerEvents: 'none'}}>
      {Array.from({length: 10}, (_, i) => {
        const q = ((f + i * 6) % 60) / 60;
        if (f + i * 6 < 60 && f < i * 6) return null;
        const d = (60 + q * 190) * k;
        return <div key={i} style={{position: 'absolute', left: x * sb.width + Math.sin(q * 3 + random(`${seed}-sm-${i}`) * 6) * 60 * q + q * 70 * k, top: y * sb.height - q * 330 * k, width: d, height: d, marginLeft: -d / 2, marginTop: -d / 2, borderRadius: '50%', background: 'radial-gradient(circle, rgba(52,48,47,0.9) 0%, rgba(52,48,47,0) 70%)', opacity: 1 - q}} />;
      })}
    </AbsoluteFill>
  );
};

export const Heat: React.FC<{sb: Storyboard; seed: string}> = ({sb, seed}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{zIndex: 400, pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, rgba(255,90,0,0) 42%, rgba(255,84,0,0.55) 100%)', opacity: 0.75 + Math.sin(f / 5) * 0.2}} />
      {Array.from({length: 16}, (_, i) => {
        const q = ((f * (0.9 + random(`${seed}-hv-${i}`)) + random(`${seed}-hs-${i}`) * 90) % 90) / 90;
        return <div key={i} style={{position: 'absolute', left: random(`${seed}-hx-${i}`) * sb.width + Math.sin(f / 8 + i) * 18, top: (1 - q) * sb.height, width: 10, height: 10, borderRadius: '50%', background: '#FFD36B', boxShadow: '0 0 14px 5px rgba(255,140,30,0.7)', opacity: Math.sin(q * Math.PI)}} />;
      })}
    </AbsoluteFill>
  );
};

/** Nét bút chì nguệch ngoạc nằm trên mặt giấy (phối cảnh thấp) */
export const Scribble: React.FC<{sb: Storyboard; area?: unknown}> = ({sb, area}) => {
  const a = Array.isArray(area) ? area : [];
  const [x1, y1] = pair(a[0], [0.24, 0.58]);
  const [x2, y2] = pair(a[1], [0.86, 0.93]);
  const rows = 6;
  return (
    <svg width={sb.width} height={sb.height} style={{position: 'absolute', left: 0, top: 0, zIndex: 1, opacity: 0.42}}>
      {Array.from({length: rows}, (_, r) => {
        const t = (r / (rows - 1)) ** 1.5;
        const y = (y1 + (y2 - y1) * t) * sb.height;
        const half = ((x2 - x1) / 2) * (0.62 + 0.5 * t) * sb.width;
        const cx = ((x1 + x2) / 2) * sb.width;
        const end = r === rows - 1 ? 0.45 : 1;
        const pts = Array.from({length: 120}, (_, k) => {
          const q = (k / 119) * end;
          const gap = Math.sin(q * 21 + r * 2) > 0.82 ? 0.15 : 1;
          return `${(cx - half + q * 2 * half).toFixed(1)},${(y + Math.sin(q * 130 + r) * (7 + 15 * t) * gap).toFixed(1)}`;
        });
        return <polyline key={r} points={pts.join(' ')} fill="none" stroke="#5B5560" strokeWidth={3 + 4 * t} strokeLinecap="round" strokeLinejoin="round" />;
      })}
    </svg>
  );
};

export const Places: React.FC<{places: unknown; route: unknown; sb: Storyboard; scale: number; z?: number}> = ({places, route, sb, scale, z = 8}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ps = (Array.isArray(places) ? places : []).filter((p): p is [string, number, number, number] => Array.isArray(p) && typeof p[0] === 'string');
  const rt = (Array.isArray(route) ? route : []).map((p) => pair(p, [0.5, 0.5]));
  const [W, H] = [sb.width, sb.height];
  const u = unit(sb);
  return (
    <AbsoluteFill style={{zIndex: z, pointerEvents: 'none'}}>
      {rt.length > 1 && (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
          <polyline points={rt.map((p) => `${p[0] * W},${p[1] * H}`).join(' ')} fill="none" stroke="#FFFFFF" strokeWidth={9} strokeDasharray="4 26" strokeLinecap="round" opacity={0.95} />
        </svg>
      )}
      {ps.map((p, i) => {
        const [t, x, y, a] = p;
        const k = typeof (p as unknown[])[4] === 'number' ? ((p as unknown[])[4] as number) : 1; // hệ số cỡ chữ tùy chọn (phần tử thứ 5, ep26)
        const s = spring({frame: f - a, fps, config: {damping: 11, stiffness: 230, mass: 0.5}});
        if (f < a) return null;
        return <div key={i} style={{position: 'absolute', left: x * W, top: y * H, transform: `translate(-50%,-50%) scale(${s})`, fontFamily: displayFont, fontWeight: 800, fontSize: (104 * u * k) / scale, lineHeight: 1.15, color: '#fff', background: '#1F5FA8', border: `${(8 * u * k) / scale}px solid #fff`, borderRadius: 999, padding: `${(4 * u * k) / scale}px ${(38 * u * k) / scale}px`, boxShadow: '0 8px 18px rgba(0,0,0,0.35)', whiteSpace: 'nowrap'}}>{t}</div>;
      })}
    </AbsoluteFill>
  );
};

/** Máy quay theo điểm: [khung, phóng, x, y] — điểm (x,y) vào giữa khung, không để lộ mép ảnh */
export const camOf = (v: unknown, f: number, W: number, H: number): {transform: string; z: number} | null => {
  const ks = keysOf(v, 4);
  if (!ks.length) return null;
  const z = at(ks, f, 1);
  const half = 0.5 / z;
  const x = Math.max(half, Math.min(1 - half, at(ks, f, 2)));
  const y = Math.max(half, Math.min(1 - half, at(ks, f, 3)));
  return {z, transform: `scale(${z}) translate(${(0.5 - x) * W}px, ${(0.5 - y) * H}px)`};
};

/** Độ tối của một lớp: 0 = bình thường, 1 = bóng đen */
export const darkOf = (v: unknown, f: number): number => {
  const ks = keysOf(v, 2);
  return ks.length ? at(ks, f, 1) : num(v, 0);
};
