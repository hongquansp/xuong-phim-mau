import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {assetSrc, isAvailable} from '../components';
import {pArr, pStr} from '../lib/props';
import {displayFont, theme, unit} from '../lib/theme';
import type {Storyboard, TemplateProps, TimingWord} from '../lib/types';

/**
 * Sân khấu RỐI NƯỚC — nhánh của anim_scene, chạy khi template_props.water có mặt (AnimScene chuyển sang đây).
 * Thêm 2026-12-11 (từ đoạn thử src/dev/roi_nuoc_test.tsx). Cảnh không có `water` không bị ảnh hưởng.
 * Mọi mốc khung tính từ đầu cảnh. props (template_props):
 *   water {y}           mặt nước của ảnh nền, 0–1 theo chiều cao
 *   cam                 [[khung, phóng, tâm x, tâm y], …] — máy quay (thay camera_motion)
 *   layers[]            rối/đồ vật tách nền: file · at [x] hoặc path [[khung, x], …] · h (theo chiều cao khung)
 *     dip               phần chân luôn ngập (0–0,3) · wy: mặt nước riêng của lớp (gần máy hơn = lớn hơn)
 *     rise_at + rise    "burst" (bật lên, nước tung) | "soft" (từ từ) · from_lift: độ trồi ở trước đó
 *     sink_at + sink_steps  chìm theo nấc "ọc ọc" · lift_px: đứng cao hơn mặt nước (trên thuyền)
 *     enter_at/exit_at  hiện/ẩn tức thì (đổi tư thế) · enter: "pop"
 *     taps[], nod[]     giật nhẹ ở các khung này · chew: gật liên tục · tremble [từ, đến] · droop [từ, đến] · tilt (độ | [[khung, độ]]) · rock
 *     float             vật nổi bập bềnh · dry: không ngập, at [x, y] = điểm chân · silhouette: bóng đen sau mành
 *     memory            hình hiện thẳng đứng trong làn nước (hồi tưởng) · flip, opacity, z
 *   review              thẻ đánh giá {who, when, blocks[] (gõ theo lời) | text, from?, star_at?, stars?, wet?, y?, scale?}
 *   star_row            {y, lit, at?} hàng sao lớn (mở đầu) · stars_up {at[5], y} năm sao nổi lên từ mặt nước
 *   badge               nhãn nhỏ ở đỉnh khung · on_screen_text "1954 · Điện Biên Phủ" → năm lớn + nơi chốn
 *   smoke [khung, "fill"|"hold"|"clear"] · flash_at[] · photo_at · shake [từ, đến] · flicker [từ, đến] (ngày đêm trôi nhanh)
 *   pose[] {file, from}   đổi cả ảnh nền sang tư thế khác từ khung from (cùng góc máy) — giật nhẹ kiểu phim rối
 *   ripple_mask         ảnh PNG: chỗ đục = mặt nước trong ảnh nền, được làm gợn (nhân vật vẽ liền nền không bị méo)
 *   label {text, at, y} nhãn ngắn hiện ở khung at · phone {at [x,y], w, h, rot, star_at} thẻ nhỏ trên màn hình điện thoại
 *   review.place        thẻ địa điểm "Sông Bạch Đằng ★☆☆☆☆" {place, y, from?, star_at?, stars?, when?, note?, wet?, drift [[khung, x]]}
 *   cutaway             MẶT CẮT SÔNG: ảnh nền là lòng sông cạn (không nước), nước do máy vẽ {level [[khung, y]], clear [[khung, 0–1]]
 *                       (0 = nước đục, 1 = trong, thấy đáy), top, murk, light, front [[x0, y0, x1, y1]…] (đồ vật của nền đứng TRƯỚC thuyền)}
 *     lớp on_water      đáy thuyền = mực nước + draft; stop_y: mắc lại ở đây, không hạ theo nước nữa
 *   vignette            độ tối viền 0–1, chuyển mềm (hợp nền trời trơn); không khai báo = kiểu cũ
 *   tint + tint_o · calm · under + bubbles [từ, đến] · ripple_all · rings [[khung, x, y]] · drip [[x, y]]
 */

type Bag = Record<string, unknown>;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const keys = (v: unknown, n: number): number[][] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= n && k.every((x) => typeof x === 'number')) as number[][]) : [];
const nums = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : []);
const bag = (v: unknown): Bag | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : null);
/** [từ, đến]; không khai báo → một khoảng không bao giờ tới */
const span = (v: unknown): [number, number] => {
  const n = nums(v);
  return n.length >= 2 ? [n[0], n[1]] : [1e9, 1e9 + 1];
};

const track = (ks: number[][], f: number, i: number, ease = Easing.inOut(Easing.quad)): number => {
  if (f <= ks[0][0]) return ks[0][i];
  for (let k = 0; k < ks.length - 1; k++) {
    if (f <= ks[k + 1][0]) return interpolate(f, [ks[k][0], Math.max(ks[k][0] + 1, ks[k + 1][0])], [ks[k][i], ks[k + 1][i]], {...clamp, easing: ease});
  }
  return ks[ks.length - 1][i];
};
/** Giật một nhịp quanh khung t (0 → 1 → 0) */
const hit = (f: number, t: number) => interpolate(f, [t, t + 2, t + 7], [0, 1, 0], clamp);

const STAR = 'M50 6 L62.5 36 L95 38.8 L70.3 60 L77.8 92 L50 74.8 L22.2 92 L29.7 60 L5 38.8 L37.5 36 Z';
const StarShape: React.FC<{size: number; lit: boolean}> = ({size, lit}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{display: 'block'}}>
    <path d={STAR} fill={lit ? '#ffc21a' : 'rgba(60,30,10,0.16)'} stroke={lit ? '#a85a00' : 'rgba(60,30,10,0.35)'} strokeWidth={5} strokeLinejoin="round" />
  </svg>
);

/** Bộ lọc làm mặt nước gợn: hai lớp nhiễu trôi ngược chiều */
const RippleFilter: React.FC<{id: string; f: number; W: number; H: number; scale: number; blur?: number}> = ({id, f, W, H, scale, blur = 0}) => (
  <filter id={id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x={0} y={0} width={W} height={H} colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.006 0.045" numOctaves={2} seed={7} result="n1" />
    <feOffset in="n1" dx={0} dy={(f * 1.7) % 400} result="m1" />
    <feTurbulence type="fractalNoise" baseFrequency="0.011 0.075" numOctaves={1} seed={23} result="n2" />
    <feOffset in="n2" dx={0} dy={-((f * 1.1) % 400)} result="m2" />
    <feComposite in="m1" in2="m2" operator="arithmetic" k1={0} k2={0.5} k3={0.5} k4={0} result="m" />
    <feDisplacementMap in="SourceGraphic" in2="m" scale={scale} xChannelSelector="R" yChannelSelector="G" result="d" />
    {blur ? <feGaussianBlur in="d" stdDeviation={`${blur * 0.5} ${blur}`} /> : null}
  </filter>
);

/** Trạng thái của một lớp tại khung f: vị trí, độ trồi, góc nghiêng */
type Pose = {show: boolean; x: number; wy: number; h: number; bottom: number; rot: number; sx: number; sy: number; lift: number; o: number; events: {at: number; power: number}[]};
const poseOf = (l: Bag, idx: number, f: number, fps: number, W: number, H: number, waterY: number): Pose => {
  const still = l.dry === true || l.memory === true;
  const enterAt = num(l.enter_at, -1);
  const h = num(l.h, 0.4) * H;
  const wy = num(l.wy, waterY) * H;
  const dip = num(l.dip, 0.1);
  const path = keys(l.path, 2);
  const at = nums(l.at);
  const x = (path.length ? track(path, f, 1, Easing.out(Easing.quad)) : (at[0] ?? 0.5)) * W;
  const events: Pose['events'] = [];
  const soft = pStr(l, 'rise') === 'soft';
  const riseAt = typeof l.rise_at === 'number' ? l.rise_at : null;
  let lift = 1;
  if (riseAt !== null) {
    const from = num(l.from_lift, 0);
    if (soft) lift = interpolate(f, [riseAt, riseAt + 34], [from, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    else {
      lift = Math.min(1.1, from + (1 - from) * spring({frame: f - riseAt, fps, config: {damping: 13.5, stiffness: 150, mass: 0.85}}));
      events.push({at: riseAt, power: 1});
    }
  }
  if (typeof l.sink_at === 'number') {
    const n = Math.max(1, num(l.sink_steps, 4));
    for (let i = 0; i < n; i++) {
      const s = l.sink_at + i * 6;
      lift -= (1.15 / n) * interpolate(f, [s, s + 5], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
      events.push({at: s, power: 0.35});
    }
  }
  const float = l.float === true;
  const seed = idx * 1.7;
  const bob = Math.sin(f / (float ? 11 : 8) + seed) * (float ? 9 : 5);
  const tiltK = keys(l.tilt, 2);
  const tilt = tiltK.length ? track(tiltK, f, 1) : num(l.tilt, 0);
  const tapV = [...nums(l.taps), ...nums(l.nod)].reduce((s, t) => s + hit(f, t), 0) + (l.chew === true ? Math.max(0, Math.sin(f / 2.4)) * 0.55 : 0);
  const [ta, tb] = span(l.tremble);
  const tremble = f >= ta && f <= tb ? Math.sin(f * 2.6) * 1.2 : 0;
  const droop = interpolate(f, span(l.droop), [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  const rot = (Math.sin(f / 10 + seed) * 1.6 + Math.sin(f / 6 + seed) * num(l.rock, 0)) * (still ? 0.2 : 1) + tapV * 2.4 + tremble + tilt + droop * 3;
  const pop = pStr(l, 'enter') === 'pop' && enterAt >= 0 ? spring({frame: f - enterAt, fps, config: {damping: 9, stiffness: 210, mass: 0.6}}) : 1;
  const squash = riseAt !== null && !soft ? interpolate(f, [riseAt, riseAt + 4, riseAt + 10], [1.07, 1.05, 1], clamp) : 1;
  const bottom = still ? (at[1] ?? 0.6) * H : wy + dip * h + (1 - lift) * h * (1 - dip) - num(l.lift_px, 0) * H + bob;
  return {show: f >= enterAt && f < num(l.exit_at, 1e9) && lift > -0.12, x, wy, h, bottom, rot, sx: pop / squash, sy: pop * squash * (1 - droop * 0.06), lift, o: num(l.opacity, 1), events};
};

/** Ảnh của lớp; chưa vẽ thì hiện hình rối phác kèm tên file (bản nháp — bản cuối bị render.mjs chặn khi thiếu ảnh) */
const Figure: React.FC<{l: Bag; p: Pose; sb: Storyboard}> = ({l, p, sb}) => {
  const file = pStr(l, 'file') ?? '';
  const ready: boolean = isAvailable(sb, file);
  const stakes = /\/coc_/.test(file);
  const prop = stakes || /\/(thuyen|mam_co|mu_|phao_|ngua_|voi)/.test(file);
  const flip = l.flip === true ? -1 : 1;
  return (
    <div style={{position: 'absolute', left: p.x, top: p.bottom - p.h, height: p.h, transform: `translateX(-50%) rotate(${p.rot}deg) scale(${p.sx * flip}, ${p.sy})`, transformOrigin: '50% 88%', opacity: p.o}}>
      {ready ? (
        <Img src={assetSrc(file)} style={{height: p.h, width: 'auto', display: 'block'}} />
      ) : (
        <div style={{height: p.h, width: p.h * (stakes ? 0.75 : /thuyen/.test(file) ? 2.6 : prop ? 1.3 : 0.62), position: 'relative'}}>
          <svg width="100%" height="100%" viewBox={prop ? '0 0 130 100' : '0 0 62 100'} preserveAspectRatio="none">
            {stakes ? (
              <path d="M18 100 V34 L28 8 L38 34 V100 Z M54 100 V26 L66 0 L78 26 V100 Z M94 100 V42 L103 18 L112 42 V100 Z" fill="#a4672f" stroke="#4b2a10" strokeWidth={2.5} />
            ) : prop ? (
              <rect x={4} y={6} width={122} height={92} rx={18} fill="#a4672f" stroke="#4b2a10" strokeWidth={2.5} />
            ) : (
              <>
                <path d="M10 100 Q8 58 31 54 Q54 58 52 100 Z" fill="#8a5a3a" stroke="#4b2a10" strokeWidth={1.2} />
                <ellipse cx={31} cy={30} rx={27} ry={28} fill="#e0a868" stroke="#4b2a10" strokeWidth={1.2} />
                <circle cx={21} cy={27} r={5} fill="#fff" />
                <circle cx={41} cy={27} r={5} fill="#fff" />
                <circle cx={21} cy={27} r={2} />
                <circle cx={41} cy={27} r={2} />
                <circle cx={13} cy={38} r={4.5} fill="#d8301c" />
                <circle cx={49} cy={38} r={4.5} fill="#d8301c" />
                <path d="M24 44 Q31 41 38 44" fill="none" stroke="#7a1c10" strokeWidth={1.8} />
              </>
            )}
          </svg>
          <div style={{position: 'absolute', left: '-20%', right: '-20%', top: prop ? '30%' : '62%', textAlign: 'center', fontFamily: theme.font, fontWeight: 800, fontSize: 28, lineHeight: 1.15, color: '#fff', WebkitTextStroke: '6px rgba(40,18,6,0.9)', paintOrder: 'stroke fill', transform: `scaleX(${flip})`}}>
            {file.replace(/^assets\/cast\//, '').replace(/\.png$/, '').replace(/_/g, ' ')}
          </div>
        </div>
      )}
    </div>
  );
};

const Splash: React.FC<{t: number; x: number; wy: number; half: number; power: number; seed: string; W: number; H: number}> = ({t, x, wy, half, power, seed, W, H}) => {
  if (t < 0 || t > 30) return null;
  const up = Math.sin(Math.min(1, t / 20) * Math.PI);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
      {power > 0.6 && t <= 20 ? (
        <g style={{filter: 'blur(1.3px)', mixBlendMode: 'screen'}} opacity={interpolate(t, [0, 3, 12, 20], [0, 0.75, 0.45, 0], clamp)}>
          {Array.from({length: 40}, (_, i) => {
            const r = (k: string) => random(`${seed}c${i}${k}`);
            const side = i % 2 ? 1 : -1;
            const x0 = x + side * (half * (0.55 + r('x') * 0.5) + t * (1.5 + r('v') * 4));
            const hh = half * 0.9 * (0.35 + r('h') * 0.65) * up;
            const w = 3 + r('w') * 8;
            const lean = side * (14 + r('l') * 85);
            return <path key={i} d={`M ${x0 - w} ${wy} Q ${x0 + lean * 0.3} ${wy - hh * 0.5} ${x0 + lean} ${wy - hh} Q ${x0 + w + lean * 0.4} ${wy - hh * 0.4} ${x0 + w} ${wy} Z`} fill={i % 3 ? 'rgba(190,255,226,0.5)' : 'rgba(255,255,255,0.75)'} />;
          })}
        </g>
      ) : null}
      {Array.from({length: Math.round(30 + 110 * power)}, (_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const side = r('s') < 0.5 ? -1 : 1;
        const vx = side * (1 + r('vx') * 8 * (0.4 + power * 0.6));
        const vy = -(12 + 24 * power) * (0.35 + r('vy') * 0.65);
        const px = x + side * half * (0.45 + r('x') * 0.75) + vx * t;
        const py = wy + vy * t + 0.75 * t * t;
        if (py > wy + 6) return null;
        const ang = (Math.atan2(vy + 1.5 * t, vx) * 180) / Math.PI;
        const size = 1.6 + r('r') ** 3 * 8;
        const st = 1 + Math.min(1.6, Math.hypot(vx, vy + 1.5 * t) / 16);
        return (
          <g key={i} opacity={interpolate(t, [0, 3, 30], [0, 1, 0.5], clamp)} transform={`translate(${px} ${py}) rotate(${ang})`}>
            <ellipse rx={size * st} ry={size} fill="rgba(150,235,200,0.45)" />
            <ellipse cx={size * 0.35 * st} cy={-size * 0.25} rx={size * 0.5 * st} ry={size * 0.38} fill="rgba(255,255,255,0.95)" />
          </g>
        );
      })}
    </svg>
  );
};

const Ring: React.FC<{t: number; x: number; y: number; r0: number; W: number; H: number; flat?: number; strong?: number}> = ({t, x, y, r0, W, H, flat = 0.13, strong = 0.5}) => {
  if (t < 0 || t > 46) return null;
  const p = t / 46;
  const rx = r0 + Easing.out(Easing.quad)(p) * r0 * 2.6;
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, mixBlendMode: 'screen'}} opacity={(1 - p) * strong}>
      <ellipse cx={x} cy={y + (flat < 0.3 ? 14 + p * 24 : 0)} rx={rx} ry={rx * flat} fill="none" stroke="#c9ffe4" strokeWidth={5 * (1 - p) + 1} />
    </svg>
  );
};

/** Khói/sương trắng: cùng hạt giống và khung tuyệt đối nên liền mạch qua nhiều cảnh */
const Smoke: React.FC<{f: number; abs: number; from: number; kind: string; dur: number; W: number; H: number}> = ({f, abs, from, kind, dur, W, H}) => {
  const t = f - from;
  if (t < 0) return null;
  const level = kind === 'fill' ? interpolate(t, [0, 18], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)}) : kind === 'hold' ? 1 : interpolate(t, [0, dur * 0.9], [1, 0.12], {...clamp, easing: Easing.inOut(Easing.quad)});
  const flat = kind === 'clear' ? interpolate(t, [0, dur * 0.6], [0.9, 0], clamp) : level * 0.9;
  return (
    <AbsoluteFill style={{zIndex: 700, pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: '#e4ece6', opacity: flat}} />
      {Array.from({length: 22}, (_, i) => {
        const r = (k: string) => random(`khoi${i}${k}`);
        const size = (0.4 + r('s') * 0.5) * W * (0.5 + level * 0.7);
        const x = r('x') * W + Math.sin(abs / 40 + i) * 40;
        const y = r('y') * H - Math.sin(abs / 55 + i * 2) * 30;
        return <div key={i} style={{position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size * 0.72, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(255,255,255,0.85), rgba(225,235,228,0.4) 45%, rgba(225,235,228,0) 70%)', opacity: level * (0.45 + r('o') * 0.5)}} />;
      })}
    </AbsoluteFill>
  );
};

/** Thẻ đánh giá: lời khách gõ ra theo đúng giọng đọc, sao rơi xuống. Luôn có dòng "Đánh giá hư cấu" */
const ReviewCard: React.FC<{r: Bag; f: number; abs: number; sb: Storyboard; W: number; H: number}> = ({r, f, abs, sb, W, H}) => {
  const {fps} = useVideoConfig();
  const from = typeof r.from === 'number' ? r.from : null;
  if (from !== null && f < from) return null;
  const inn = from === null ? 1 : spring({frame: f - from, fps, config: {damping: 13, stiffness: 150}});
  const wet = r.wet === true;
  const starAt = typeof r.star_at === 'number' ? r.star_at : null;
  const lit = r.stars === 1 || (starAt !== null && f >= starAt);
  const star = starAt === null ? 1 : spring({frame: f - starAt, fps, config: {damping: 8, stiffness: 190, mass: 0.7}});
  const slam = starAt === null ? 0 : interpolate(f, [starAt, starAt + 2, starAt + 8], [0, 9, 0], clamp);
  const fixed = pStr(r, 'text');
  const ids = pArr<string>(r, 'blocks');
  const words: TimingWord[] = (sb.render?.timing_blocks ?? []).filter((b) => ids.includes(b.block_id)).flatMap((b) => b.words ?? []);
  const full = (fixed ?? words.map((w) => w.text).join(' ')).replace(/([.!?])\s+(?=\S)/gu, '$1\n');
  // số ký tự đã gõ tới khung này (cùng độ dài chuỗi vì "\n" thay đúng một dấu cách)
  let n = 0;
  if (fixed) n = full.length;
  else for (const w of words) {
    if (abs < w.start_frame) break;
    const part = Math.min(1, (abs - w.start_frame + 1) / Math.max(1, w.end_frame - w.start_frame));
    n += Math.ceil(part * w.text.length) + (part >= 1 ? 1 : 0);
  }
  const typing = !fixed && n < full.length;
  const ink = wet ? '#24382c' : '#3a1a0a';
  return (
    <div style={{position: 'absolute', zIndex: 800, left: 0, right: 0.05 * W, top: num(r.y, 0.635) * H + (1 - inn) * H * 0.42 + slam + Math.sin(f / 14) * (wet ? 9 : 4), display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
      <div style={{width: 840, boxSizing: 'border-box', flexShrink: 0, transform: `rotate(${(wet ? 4 : -1.4) + Math.sin(f / 17) * 0.6}deg) scale(${num(r.scale, 1) * (W / 1080)})`, transformOrigin: '50% 0%', background: wet ? 'linear-gradient(180deg,#cfe0cf,#a9c7ae)' : 'linear-gradient(180deg,#fff3d6,#f6dfae)', border: `9px solid ${wet ? '#5b2a22' : '#8f1d16'}`, outline: `4px solid ${wet ? '#8f8a4c' : '#e0a52e'}`, borderRadius: 30, padding: '20px 36px 16px', boxShadow: '0 24px 46px rgba(0,20,12,0.6)', fontFamily: theme.font, color: ink}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{fontSize: 36, fontWeight: 800}}>{pStr(r, 'who') ?? 'Một vị khách'}</div>
          <div style={{fontSize: 30, fontWeight: 600, opacity: 0.7}}>{pStr(r, 'when') ?? ''}</div>
        </div>
        <div style={{display: 'flex', gap: 10, margin: '6px 0 4px'}}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{position: 'relative', width: 76, height: 76}}>
              <StarShape size={76} lit={false} />
              {i === 0 && lit ? (
                <div style={{position: 'absolute', inset: 0, transform: `scale(${interpolate(star, [0, 1], [2.8, 1])}) rotate(${interpolate(star, [0, 1], [-50, 0])}deg)`, filter: 'drop-shadow(0 0 18px rgba(255,190,30,0.9))'}}>
                  <StarShape size={76} lit />
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <div style={{position: 'relative', fontSize: 46, fontWeight: 800, lineHeight: 1.28, whiteSpace: 'pre-wrap', filter: wet ? 'blur(0.7px)' : undefined}}>
          <div style={{visibility: 'hidden'}}>{full || ' '}</div>
          <div style={{position: 'absolute', inset: 0}}>
            {full.slice(0, n)}
            {typing && Math.floor(f / 6) % 2 === 0 ? <span style={{color: '#8f1d16'}}>|</span> : null}
          </div>
        </div>
        <div style={{fontSize: 22, fontWeight: 600, opacity: 0.6, marginTop: 2}}>Đánh giá hư cấu · sự kiện có thật</div>
      </div>
    </div>
  );
};

/** Thẻ địa điểm: tên nơi + 5 sao. Dùng lại y hệt ở đầu và cuối phim để người xem nhận ra ngay */
const PlaceCard: React.FC<{r: Bag; f: number; W: number; H: number; fps: number}> = ({r, f, W, H, fps}) => {
  const from = typeof r.from === 'number' ? r.from : null;
  if (from !== null && f < from) return null;
  const k = W / 1080;
  const inn = from === null ? 1 : spring({frame: f - from, fps, config: {damping: 12, stiffness: 160}});
  const starAt = typeof r.star_at === 'number' ? r.star_at : null;
  const lit = r.stars === 1 || (starAt !== null && f >= starAt);
  const s = starAt === null ? 1 : spring({frame: f - starAt, fps, config: {damping: 8, stiffness: 190, mass: 0.7}});
  const slam = starAt === null ? 0 : interpolate(f, [starAt, starAt + 2, starAt + 8], [0, 12, 0], clamp);
  const wet = r.wet === true;
  const drift = keys(r.drift, 2);
  const dx = drift.length ? track(drift, f, 1, Easing.out(Easing.quad)) * W : 0;
  const when = pStr(r, 'when');
  const note = pStr(r, 'note');
  return (
    <div style={{position: 'absolute', zIndex: 800, left: dx, width: W, top: num(r.y, 0.08) * H + (1 - inn) * H * 0.3 + slam + (wet ? Math.sin(f / 11) * 10 : 0), display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
      <div style={{transform: `rotate(${wet ? Math.sin(f / 15) * 2.2 - 3 : 0}deg) scale(${k * num(r.scale, 1)})`, transformOrigin: '50% 0%', background: wet ? 'linear-gradient(180deg,#f3f1e2,#cfe0cf)' : '#fffdf6', color: '#2a1608', borderRadius: 34, padding: '20px 44px 18px', boxShadow: '0 14px 34px rgba(0,0,0,0.42)', border: '5px solid #5d2a12', fontFamily: theme.font, textAlign: 'center'}}>
        <div style={{fontSize: 58, fontWeight: 900, lineHeight: 1.1, whiteSpace: 'nowrap'}}>
          {pStr(r, 'place')}
          {when ? <span style={{fontSize: 38, fontWeight: 700, opacity: 0.65, marginLeft: 20}}>{when}</span> : null}
        </div>
        <div style={{display: 'flex', justifyContent: 'center', gap: 14, margin: '10px 0 4px'}}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{position: 'relative', width: 96, height: 96}}>
              <StarShape size={96} lit={false} />
              {i === 0 && lit ? (
                <div style={{position: 'absolute', inset: 0, transform: `scale(${interpolate(s, [0, 1], [3.6, 1.1])}) rotate(${interpolate(s, [0, 1], [-60, 0])}deg)`, filter: 'drop-shadow(0 0 16px rgba(255,180,20,0.9))'}}>
                  <StarShape size={96} lit />
                </div>
              ) : null}
            </div>
          ))}
        </div>
        {note ? <div style={{fontSize: 28, fontWeight: 700, opacity: 0.72}}>{note}</div> : null}
      </div>
    </div>
  );
};

/** Nhãn gỗ đỏ hiện đúng khung at */
const Label: React.FC<{l: Bag; f: number; H: number; u: number; fps: number}> = ({l, f, H, u, fps}) => {
  const t = f - num(l.at, 0);
  if (t < 0) return null;
  const s = spring({frame: t, fps, config: {damping: 11, stiffness: 190, mass: 0.7}});
  return (
    <div style={{position: 'absolute', zIndex: 810, top: num(l.y, 0.115) * H, left: 0, right: 0, display: 'flex', justifyContent: 'center', transform: `scale(${0.5 + s * 0.5})`, opacity: interpolate(t, [0, 4], [0, 1], clamp)}}>
      <div style={{fontFamily: theme.font, fontWeight: 900, fontSize: 62 * u, lineHeight: 1.2, color: '#ffeec2', background: '#8d1a12', border: `${5 * u}px solid #4d0c07`, borderRadius: 20 * u, padding: `${10 * u}px ${34 * u}px`, boxShadow: '0 10px 24px rgba(0,0,0,0.4)'}}>{pStr(l, 'text')}</div>
    </div>
  );
};

/** Mặt cắt sông: lòng sông cạn là ảnh nền, nước là lớp do máy vẽ nên mực nước tụt xuống được thật */
const Cutaway: React.FC<{c: Bag; f: number; id: string; W: number; H: number; bgFile: string | null; layers: Bag[]}> = ({c, f, id, W, H, bgFile, layers}) => {
  const lk = keys(c.level, 2);
  const ck = keys(c.clear, 2);
  const level = (lk.length ? track(lk, f, 1) : 0.5) * H;
  const clear = ck.length ? track(ck, f, 1) : 1;
  const bob = Math.sin(f / 13) * 4;
  const yL = level + Math.sin(f / 17) * 3;
  const top = num(c.top, 0.515) * H; // mép nước sát bờ xa khi nước đầy
  const band = Math.max(16, interpolate(yL, [top, top + 0.06 * H], [0.02 * H, 16], clamp));
  const wave = (amp: number, ph: number) => Array.from({length: 28}, (_, i) => `${(i / 27) * W} ${yL + Math.sin(i * 0.9 + f / 7 + ph) * amp + Math.sin(i * 0.37 - f / 11) * amp * 0.7}`).join(' L ');
  const murk = pStr(c, 'murk');
  const light = pStr(c, 'light');
  const plate = <Img src={assetSrc(bgFile as string)} style={{position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover'}} />;
  const front = keys(c.front, 4);
  const boxes = layers.map((l, i) => {
    const show = f >= num(l.enter_at, -1) && f < num(l.exit_at, 1e9);
    const path = keys(l.path, 2);
    const x = (path.length ? track(path, f, 1, Easing.inOut(Easing.sin)) : (nums(l.at)[0] ?? 0.5)) * W;
    const h = num(l.h, 0.2) * H;
    const stop = num(l.stop_y, 9) * H;
    const free = yL + num(l.draft, 0.03) * H + bob * num(l.bob, 1);
    const stuck = free >= stop;
    const tk = keys(l.tilt, 2);
    const rot = (tk.length ? track(tk, f, 1, Easing.out(Easing.back(2))) : num(l.tilt, 0)) + (stuck ? 0 : Math.sin(f / 15 + i * 1.3) * num(l.rock, 1.1));
    const step = l.row === true ? Math.abs(Math.sin(f / 5 + i)) * -0.006 * H : 0;
    return {l, i, show, x, h, bottom: Math.min(free, stop) + step, rot, stuck};
  });
  return (
    <>
      {plate}
      {/* mặt nước nhìn chếch, sát bờ xa */}
      <div style={{position: 'absolute', left: 0, right: 0, top: yL - band, height: band + 6, overflow: 'hidden', background: 'linear-gradient(180deg, #8fd9b8 0%, #2f9d78 45%, #14805c 100%)'}}>
        {murk ? <Img src={assetSrc(murk)} style={{position: 'absolute', left: -40 + Math.sin(f / 30) * 18, top: 0, width: W + 80, height: band * 3, opacity: 0.75, filter: 'brightness(1.5)'}} /> : null}
      </div>
      {boxes.filter((b) => b.show).sort((a, b) => num(a.l.z, a.i) - num(b.l.z, b.i)).map((b) => (
        <div key={b.i} style={{position: 'absolute', left: b.x, top: b.bottom - b.h, height: b.h, transform: `translateX(-50%) rotate(${b.rot}deg)`, transformOrigin: '50% 92%'}}>
          <Img src={assetSrc(pStr(b.l, 'file') ?? '')} style={{height: b.h, width: 'auto', display: 'block', transform: b.l.flip === true ? 'scaleX(-1)' : undefined}} />
        </div>
      ))}
      {/* cọc hàng trước: cắt lại từ chính ảnh nền, đứng trước thân thuyền */}
      {front.map(([x0, y0, x1, y1], i) => (
        <div key={`ft${i}`} style={{position: 'absolute', inset: 0, clipPath: `polygon(${((x0 + x1) / 2) * 100}% ${y0 * 100}%, ${x1 * 100}% ${(y0 + (x1 - x0) * 0.62) * 100}%, ${x1 * 100}% ${y1 * 100}%, ${x0 * 100}% ${y1 * 100}%, ${x0 * 100}% ${(y0 + (x1 - x0) * 0.62) * 100}%)`}}>{plate}</div>
      ))}
      {/* khối nước: phần dưới mực nước nhuộm xanh, khúc xạ nhẹ */}
      <div style={{position: 'absolute', inset: 0, clipPath: `path('M 0 ${H} L ${wave(5, 0)} L ${W} ${H} Z')`}}>
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(120,232,190,0.5), rgba(40,170,120,0.62))', mixBlendMode: 'multiply'}} />
        <div style={{position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(120,255,200,0.2) ${yL}px, rgba(20,170,110,0.06) ${yL + 260}px, rgba(0,70,50,0.4) ${H}px)`}} />
        {clear > 0 && front.map(([x0, y0, x1, y1], i) => (
          <div key={`fs${i}`} style={{position: 'absolute', inset: 0, opacity: 0.42 * clear, filter: 'brightness(1.12)', clipPath: `polygon(${((x0 + x1) / 2) * 100}% ${y0 * 100}%, ${x1 * 100}% ${(y0 + (x1 - x0) * 0.62) * 100}%, ${x1 * 100}% ${y1 * 100}%, ${x0 * 100}% ${y1 * 100}%, ${x0 * 100}% ${(y0 + (x1 - x0) * 0.62) * 100}%)`}}>{plate}</div>
        ))}
        {light ? <Img src={assetSrc(light)} style={{position: 'absolute', left: -60 + Math.sin(f / 23) * 34, top: yL + 20, width: W + 120, height: H - yL, opacity: 0.22, mixBlendMode: 'soft-light', filter: 'brightness(1.5) contrast(1.4)'}} /> : null}
        {Array.from({length: 5}, (_, i) => (
          <div key={`tia${i}`} style={{position: 'absolute', left: W * (0.06 + i * 0.21) + Math.sin(f / 40 + i) * 26, top: yL - 30, width: 90 + (i % 3) * 50, height: H * 0.42, transform: 'skewX(-14deg)', background: 'linear-gradient(180deg, rgba(235,255,225,0.16), rgba(235,255,225,0))', filter: 'blur(14px)', mixBlendMode: 'screen'}} />
        ))}
        {Array.from({length: 16}, (_, i) => {
          const sp = 1.4 + random(`${id}bv${i}`) * 2.2;
          const y = H - ((f * sp + random(`${id}by${i}`) * H) % (H - yL));
          const r = 3 + random(`${id}br${i}`) * 7;
          return <div key={`bb${i}`} style={{position: 'absolute', left: random(`${id}bx${i}`) * W + Math.sin(f / 9 + i) * 8, top: y, width: r * 2, height: r * 2, borderRadius: '50%', border: '2px solid rgba(230,255,240,0.6)', background: 'rgba(200,255,230,0.15)'}} />;
        })}
        {clear < 1 && murk ? (
          <div style={{position: 'absolute', left: 0, top: yL - 12, width: W, height: H - yL + 12, opacity: 1 - clear, overflow: 'hidden', background: '#0c7a52'}}>
            <div style={{position: 'absolute', inset: 0, transform: 'scale(1.06)', filter: `url(#${id}-bg)`}}>
              <Img src={assetSrc(murk)} style={{position: 'absolute', left: 0, top: 0, width: W, height: H - yL + 12, objectFit: 'fill'}} />
            </div>
          </div>
        ) : null}
      </div>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <path d={`M ${wave(5, 0)}`} fill="none" stroke="rgba(236,255,244,0.95)" strokeWidth={7} />
        <path d={`M ${wave(6, 2)}`} fill="none" stroke="rgba(150,255,210,0.55)" strokeWidth={16} transform="translate(0 12)" />
        {/* bọt trắng ở mũi và đuôi thuyền */}
        {boxes.filter((b) => b.show && !b.stuck).map((b) => {
          const half = b.h * num(b.l.foam, 0.6);
          return Array.from({length: 26}, (_, j) => {
            const p = ((f * 0.045 + j / 26) % 1) * 2;
            const side = j % 3 ? -1 : 1;
            return <circle key={`${b.i}-${j}`} cx={b.x + side * half * (0.92 - p * 0.34) + Math.sin(j * 7) * 14} cy={yL - Math.sin(Math.min(1, p) * Math.PI) * b.h * 0.06 * random(`${id}fo${b.i}${j}`) + 4} r={(2 + random(`${id}fr${b.i}${j}`) * 8) * (b.h / (0.25 * H))} fill="rgba(255,255,255,0.85)" />;
          });
        })}
        {/* nước nhỏ ròng từ thân thuyền mắc cọc */}
        {boxes.filter((b) => b.show && b.stuck).map((b) => Array.from({length: 14}, (_, j) => {
          const t = (f * 1.0 + j * 5) % 22;
          const y = b.bottom - b.h * 0.1 + 0.9 * t * t;
          return y < yL ? <ellipse key={`n${b.i}${j}`} cx={b.x + (j / 13 - 0.5) * b.h * 1.1} cy={y} rx={3.4} ry={9} fill="rgba(225,255,245,0.9)" /> : null;
        }))}
      </svg>
      {keys(c.splash, 2).map(([at, x], i) => <Splash key={`cs${i}`} t={f - at} x={x * W} wy={yL} half={0.24 * W} power={1} seed={`${id}cs${i}`} W={W} H={H} />)}
    </>
  );
};

export const WaterStage: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = scene.template_props;
  const W = sb.width;
  const H = sb.height;
  const u = unit(sb);
  const id = scene.scene_id;
  const abs = f + scene.start_frame;
  const waterY = num(bag(p.water)?.y, 0.56);
  const WY = waterY * H;
  const calm = p.calm === true;
  const under = p.under === true;
  const layers = pArr<Bag>(p, 'layers').filter((l) => bag(l));
  const posed = layers.map((l, i) => ({l, i, q: poseOf(l, i, f, fps, W, H, waterY)}));
  const wets = posed.filter(({l, q}) => l.on_water !== true && l.dry !== true && l.memory !== true && q.show);
  const order = [...posed].sort((a, b) => num(a.l.z, a.i) - num(b.l.z, b.i));
  const poses = pArr<Bag>(p, 'pose').filter((x) => bag(x) && isAvailable(sb, pStr(x, 'file') ?? ''));
  const posed2 = [...poses].reverse().find((x) => f >= num(x.from, 0));
  const bgFile = posed2 ? pStr(posed2, 'file') ?? scene.asset.file : scene.asset.file;
  const hasBg = isAvailable(sb, bgFile);
  const cutaway = bag(p.cutaway);
  const mask = pStr(p, 'ripple_mask');
  const label = bag(p.label);
  const phone = bag(p.phone);
  const jolt = poses.reduce((s, x) => s + hit(f, num(x.from, 0)), 0);

  const cam = keys(p.cam, 4);
  const [z, cx, cy] = cam.length ? [track(cam, f, 1), track(cam, f, 2), track(cam, f, 3)] : [1, 0.5, 0.5];
  const [s0, s1] = span(p.shake);
  const k = f >= s0 && f <= s1 ? interpolate(f, [s0, s1], [1, 0.15], clamp) * 14 : 0;
  const shake = k ? `translate(${(random(`${id}x${f}`) - 0.5) * k}px, ${(random(`${id}y${f}`) - 0.5) * k}px) ` : '';

  const bg = isAvailable(sb, bgFile) ? (
    <Img src={assetSrc(bgFile)} style={{position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover'}} />
  ) : (
    <AbsoluteFill style={{background: waterY > 0 ? `linear-gradient(180deg, #1d4a47 0%, #2f6e5e ${waterY * 100 - 0.2}%, #0a4a34 ${waterY * 100}%, #032418 100%)` : 'radial-gradient(circle, #14604a, #03261a)'}}>
      {(sb.render?.draft ?? true) && (
        <div style={{position: 'absolute', top: 0.23 * H, left: 70, right: 70, textAlign: 'center', fontFamily: theme.font, fontWeight: 700, fontSize: 34, color: 'rgba(255,255,255,0.5)'}}>NỀN: {(bgFile ?? '').replace(/^assets\/broll\/|\.png$/g, '').replace(/_/g, ' ')}</div>
      )}
    </AbsoluteFill>
  );
  const starRow = bag(p.star_row);
  const starsUp = bag(p.stars_up);
  const smoke = Array.isArray(p.smoke) ? p.smoke : null;
  const photoAt = num(p.photo_at, -1e9);
  const [fa, fb] = span(p.flicker);
  const [b0, b1] = span(p.bubbles);
  const review = bag(p.review);
  const tint = pStr(p, 'tint');
  const badge = pStr(p, 'badge');

  return (
    <AbsoluteFill style={{background: '#02130d', overflow: 'hidden', isolation: 'isolate'}}>
      <AbsoluteFill style={{transform: `${shake}scale(${z * (1 + jolt * 0.03)})`, transformOrigin: `${cx * 100}% ${cy * 100}%`}}>
        <svg width={0} height={0} style={{position: 'absolute'}}>
          <defs>
            <RippleFilter id={`${id}-bg`} f={f} W={W} H={H} scale={calm ? 13 : 26} />
            <RippleFilter id={`${id}-re`} f={f} W={W} H={H} scale={calm ? 30 : 58} blur={3} />
            <RippleFilter id={`${id}-me`} f={f} W={W} H={H} scale={17} />
          </defs>
        </svg>
        {cutaway && hasBg ? (
          <Cutaway c={cutaway} f={f} id={id} W={W} H={H} bgFile={bgFile} layers={layers.filter((l) => l.on_water === true)} />
        ) : p.ripple_all === true || under ? (
          <AbsoluteFill style={{transform: 'scale(1.05)'}}>
            <AbsoluteFill style={{filter: hasBg ? `url(#${id}-${under ? 'me' : 'bg'})` : undefined}}>{bg}</AbsoluteFill>
          </AbsoluteFill>
        ) : (
          bg
        )}
        {/* mặt nước trong ảnh liền: chỉ vùng nước (theo mặt nạ) gợn, nhân vật giữ nguyên */}
        {mask && hasBg && !cutaway && isAvailable(sb, mask) && (
          <div style={{position: 'absolute', inset: 0, WebkitMaskImage: `url(${assetSrc(mask)})`, WebkitMaskSize: '100% 100%'}}>
            <div style={{position: 'absolute', inset: 0, filter: `url(#${id}-bg)`}}>{bg}</div>
          </div>
        )}
        {phone && num(phone.until, 1e9) > f && (
          <div style={{position: 'absolute', left: (nums(phone.at)[0] ?? 0.5) * W, top: (nums(phone.at)[1] ?? 0.5) * H, width: num(phone.w, 0.07) * W, height: num(phone.h, 0.06) * H, transform: `translate(-50%, -50%) rotate(${num(phone.rot, 0)}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4}}>
            <div style={{width: '80%', height: 7, borderRadius: 4, background: 'rgba(70,40,20,0.65)'}} />
            <div style={{display: 'flex'}}>{[0, 1, 2, 3, 4].map((i) => <StarShape key={i} size={(num(phone.w, 0.07) * W) / 5.6} lit={i === 0 && f >= num(phone.star_at, 0)} />)}</div>
            <div style={{width: '64%', height: 6, borderRadius: 4, background: 'rgba(70,40,20,0.35)'}} />
          </div>
        )}
        {/* nửa dưới của nền gợn sóng */}
        {hasBg && waterY > 0 && !under && (
          <div style={{position: 'absolute', inset: 0, clipPath: `inset(${WY + 14}px 0 0 0)`}}>
            <div style={{position: 'absolute', inset: 0, transform: 'scaleX(1.06)'}}>
              <div style={{position: 'absolute', inset: 0, filter: `url(#${id}-bg)`}}>{bg}</div>
            </div>
          </div>
        )}
        {/* bóng soi dưới nước — một bộ lọc chung cho mọi lớp */}
        {waterY > 0 && wets.length > 0 && (
          <div style={{position: 'absolute', inset: 0, clipPath: `inset(${WY}px 0 0 0)`, opacity: 0.6, WebkitMaskImage: `linear-gradient(180deg, transparent ${WY}px, #000 ${WY + 12}px, rgba(0,0,0,0.5) ${WY + 420}px, transparent ${WY + 800}px)`}}>
            <div style={{position: 'absolute', inset: 0, filter: `url(#${id}-re) brightness(0.62) saturate(1.1)`}}>
              {wets.map(({l, i, q}) => (
                <div key={i} style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transform: 'scaleY(-1)', transformOrigin: `50% ${q.wy}px`}}>
                  <div style={{position: 'absolute', inset: 0, clipPath: `inset(0 0 ${H - q.wy}px 0)`}}>
                    <Figure l={l} p={q} sb={sb} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {keys(p.rings, 3).map(([t0, x, y], i) => (
          <Ring key={`g${i}`} t={f - t0} x={x * W} y={y * H} r0={130} W={W} H={H} flat={0.5} strong={0.7} />
        ))}
        {order.map(({l, i, q}) => {
          if (l.on_water === true) return null; // vẽ trong Cutaway
          if (l.dry === true) {
            const dark = l.silhouette === true;
            return q.show ? (
              <div key={i} style={{position: 'absolute', inset: 0, filter: dark ? 'brightness(0) blur(5px)' : undefined, opacity: dark ? 0.62 : 1}}>
                <Figure l={l} p={q} sb={sb} />
              </div>
            ) : null;
          }
          if (l.memory === true) {
            const t0 = num(l.enter_at, -99);
            return q.show ? (
              <div key={i} style={{position: 'absolute', inset: 0, filter: `url(#${id}-me) saturate(0.72) brightness(0.9)`, opacity: interpolate(f, [t0, t0 + 16], [0, 0.9], clamp), WebkitMaskImage: `linear-gradient(180deg, #000 ${q.bottom - q.h * 0.28}px, transparent ${q.bottom - 4}px)`}}>
                <Figure l={l} p={q} sb={sb} />
              </div>
            ) : null;
          }
          const half = num(l.half, (q.h / H) * 0.26) * H * interpolate(q.lift, [0.05, 0.3, 0.6, 1], [0.3, 1, 1.15, 0.95], clamp);
          const wl = q.wy + Math.sin(f / 8 + i) * 2;
          const rim = Array.from({length: 25}, (_, j) => {
            const a = (j / 24) * Math.PI;
            return `${q.x - Math.cos(a) * half} ${wl + 4 + Math.sin(a) * half * 0.085 + Math.sin(j * 1.1 + f / 3) * 2.2}`;
          }).join(' L ');
          return (
            <React.Fragment key={i}>
              {q.events.map((e, n) => <Ring key={`r${n}`} t={f - e.at} x={q.x} y={q.wy} r0={half * 0.9} W={W} H={H} />)}
              {q.show && l.float !== true && <Ring t={(f + i * 17) % 46} x={q.x} y={q.wy} r0={half * 0.9} W={W} H={H} strong={calm ? 0.16 : 0.22} />}
              {q.show && (
                <div style={{position: 'absolute', inset: 0, clipPath: `path('M 0 0 H ${W} V ${wl + 4} H ${q.x + half} Q ${q.x} ${wl + 8 + half * 0.17} ${q.x - half} ${wl + 4} H 0 Z')`}}>
                  <Figure l={l} p={q} sb={sb} />
                </div>
              )}
              {q.show && q.lift > 0.04 && !num(l.lift_px, 0) && (
                <svg width={W} height={H} style={{position: 'absolute', inset: 0}} opacity={0.75}>
                  <path d={`M ${rim}`} fill="none" stroke="rgba(214,255,236,0.8)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {q.events.map((e, n) => (
                <Splash key={`s${n}`} t={f - e.at} x={q.x} wy={q.wy} half={half} power={e.power * Math.min(1, q.h / (0.38 * H))} seed={`${id}${i}${n}`} W={W} H={H} />
              ))}
            </React.Fragment>
          );
        })}
        {/* nước nhỏ tong tỏng */}
        {keys(p.drip, 2).map(([x, y], i) => {
          const t = (f + i * 9) % 18;
          const py = y * H + 0.9 * t * t;
          return py < WY ? <div key={`d${i}`} style={{position: 'absolute', left: x * W, top: py, width: 9, height: 15, borderRadius: '50%', background: 'rgba(220,255,240,0.9)'}} /> : null;
        })}
        {/* năm sao nổi lên từ mặt nước (sao của người kể) */}
        {starsUp &&
          nums(starsUp.at).map((t0, i) => {
            const t = f - (t0 - 10);
            if (t < 0) return null;
            const q = spring({frame: t, fps, config: {damping: 15, stiffness: 90, mass: 0.9}});
            const size = 150 - Math.abs(i - 2) * 14;
            const x = W * (0.5 + (i - 2) * 0.158);
            const y = interpolate(q, [0, 1], [WY + 40, (num(starsUp.y, 0.17) + Math.abs(i - 2) * 0.02) * H]);
            const pulse = interpolate(f, [t0, t0 + 3, t0 + 18], [0, 1, 0.25], clamp);
            return (
              <div key={`u${i}`} style={{position: 'absolute', left: x - size / 2, top: y - size / 2 + Math.sin(f / 15 + i) * 4, opacity: interpolate(t, [0, 5], [0, 1], clamp), filter: `drop-shadow(0 0 ${14 + pulse * 40}px rgba(255,200,60,0.95))`, transform: `rotate(${(1 - q) * -120}deg) scale(${1 + pulse * 0.16})`}}>
                <StarShape size={size} lit />
              </div>
            );
          })}
      </AbsoluteFill>

      {tint && <AbsoluteFill style={{background: tint, opacity: num(p.tint_o, 0.15), mixBlendMode: 'screen'}} />}
      {/* ngày đêm trôi nhanh: 4 vòng sáng – tối */}
      {f >= fa && f <= fb && (
        <>
          <AbsoluteFill style={{background: '#030a24', opacity: ((1 - Math.cos(((f - fa) / (fb - fa)) * 8 * Math.PI)) / 2) * 0.6}} />
          <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 20%, #ffd27a, transparent 60%)', opacity: ((1 + Math.cos(((f - fa) / (fb - fa)) * 8 * Math.PI)) / 2) * 0.28, mixBlendMode: 'screen'}} />
        </>
      )}
      {f >= b0 && f <= b1 && (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
          {Array.from({length: 34}, (_, i) => {
            const t = f - (b0 + random(`${id}b${i}`) * (b1 - b0) * 0.8);
            if (t < 0) return null;
            const r = 8 + random(`${id}r${i}`) * 24;
            const x = W * (0.3 + random(`${id}x${i}`) * 0.4) + Math.sin(t / 5 + i) * 14;
            const y = H * 0.86 - t * (15 + random(`${id}v${i}`) * 12);
            return (
              <g key={i} opacity={interpolate(t, [0, 5], [0, 0.9], clamp)}>
                <circle cx={x} cy={y} r={r} fill="rgba(160,255,214,0.2)" stroke="rgba(220,255,240,0.85)" strokeWidth={2.6} />
                <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.2} fill="#fff" />
              </g>
            );
          })}
        </svg>
      )}
      {/* tối viền: vignette [0–1] = bản chuyển mềm, hợp nền trời trơn; không khai báo = kiểu cũ */}
      <AbsoluteFill style={{background: p.vignette === undefined ? `radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,10,6,${calm ? 0.35 : 0.58}))` : `radial-gradient(ellipse 78% 74% at 50% 46%, transparent 40%, rgba(0,10,6,${num(p.vignette, 0.3) * 0.12}) 60%, rgba(0,10,6,${num(p.vignette, 0.3) * 0.42}) 80%, rgba(0,10,6,${num(p.vignette, 0.3)}) 105%)`}} />
      {smoke && <Smoke f={f} abs={abs} from={num(smoke[0], 0)} kind={String(smoke[1] ?? 'fill')} dur={scene.duration_frames} W={W} H={H} />}
      {nums(p.flash_at).map((t, i) => (
        <AbsoluteFill key={`fl${i}`} style={{zIndex: 720, background: '#fff6d8', opacity: interpolate(f, [t - 1, t, t + 2, t + 8], [0, 0.95, 0.7, 0], clamp)}} />
      ))}
      {f >= photoAt - 14 && f < photoAt + 12 && (
        <AbsoluteFill style={{zIndex: 730}}>
          <div style={{position: 'absolute', left: '11%', right: '15%', top: '10%', height: '42%', background: ['0 0', '100% 0', '0 100%', '100% 100%'].flatMap((c) => [`linear-gradient(#fff,#fff) ${c}/90px 8px no-repeat`, `linear-gradient(#fff,#fff) ${c}/8px 90px no-repeat`]).join(','), transform: `scale(${interpolate(f, [photoAt - 14, photoAt], [1.1, 1], clamp)})`}} />
          <AbsoluteFill style={{background: '#fff', opacity: interpolate(f, [photoAt - 1, photoAt, photoAt + 7], [0, 0.8, 0], clamp)}} />
        </AbsoluteFill>
      )}

      {starRow && (
        <div style={{position: 'absolute', zIndex: 790, left: 0, right: 0, top: num(starRow.y, 0.635) * H, display: 'flex', justifyContent: 'center', gap: 20 * u}}>
          {[0, 1, 2, 3, 4].map((i) => {
            const t0 = num(starRow.at, 0);
            const s = spring({frame: f - t0, fps, config: {damping: 8, stiffness: 190, mass: 0.7}});
            return (
              <div key={i} style={{position: 'relative', width: 138 * u, height: 138 * u, filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.5))'}}>
                <svg width="100%" height="100%" viewBox="0 0 100 100">
                  <path d={STAR} fill="rgba(0,30,20,0.55)" stroke="rgba(255,236,180,0.85)" strokeWidth={4.5} strokeLinejoin="round" />
                </svg>
                {i === 0 && num(starRow.lit, 0) >= 1 && f >= t0 && (
                  <div style={{position: 'absolute', inset: 0, transform: `scale(${interpolate(s, [0, 1], [3.4, 1.12])}) rotate(${interpolate(s, [0, 1], [-60, 0])}deg)`, filter: 'drop-shadow(0 0 26px rgba(255,190,30,0.95))'}}>
                    <StarShape size={138 * u} lit />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {review && (pStr(review, 'place') ? <PlaceCard r={review} f={f} W={W} H={H} fps={fps} /> : <ReviewCard r={review} f={f} abs={abs} sb={sb} W={W} H={H} />)}
      {label && <Label l={label} f={f} H={H} u={u} fps={fps} />}
      {scene.on_screen_text && <Title text={scene.on_screen_text} u={u} H={H} />}
      {badge && (
        <div style={{position: 'absolute', zIndex: 810, top: 0.088 * H, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
          <div style={{fontFamily: theme.font, fontWeight: 700, fontSize: 30 * u, color: '#eafff4', background: 'rgba(0,24,16,0.6)', borderRadius: 40, padding: `${8 * u}px ${24 * u}px`}}>{badge}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** "1954 · Điện Biên Phủ" → năm thật lớn, nơi chốn nhỏ bên dưới */
const Title: React.FC<{text: string; u: number; H: number}> = ({text, u, H}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [a, b] = text.split(' · ');
  const base: React.CSSProperties = {fontFamily: displayFont, WebkitTextStroke: `${14 * u}px #5d0f0b`, paintOrder: 'stroke fill', lineHeight: 1.04, textAlign: 'center'};
  return (
    <div style={{position: 'absolute', zIndex: 810, top: 0.085 * H, left: 0, right: 0, transform: `scale(${spring({frame: f - 2, fps, config: {damping: 12, stiffness: 170}})})`, filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.5))'}}>
      <div style={{...base, fontSize: (b ? 158 : 84) * u, color: '#ffe7a8'}}>{a}</div>
      {b && <div style={{...base, fontSize: 70 * u, color: '#fff'}}>{b}</div>}
    </div>
  );
};
