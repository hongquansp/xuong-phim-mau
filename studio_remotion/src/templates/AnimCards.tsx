import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadChalk} from '@remotion/google-fonts/PatrickHand';
import {loadFont as loadMono} from '@remotion/google-fonts/RobotoMono';
import {assetSrc, isAvailable} from '../components';
import {displayFont, theme, unit} from '../lib/theme';
import type {Storyboard} from '../lib/types';

/**
 * Học bạ, mũi tên sơ đồ, chữ phấn, khung hồ sơ cho anim_scene (2026-12-12) — cảnh không khai báo thì không đổi gì.
 * Mọi mốc khung tính từ đầu cảnh; tọa độ 0–1 theo khung hình.
 *   hocba        quyển học bạ: mode "cover" | "page" | "strip" · at [x,y] tâm · w (phần chiều rộng khung) · z? (mặc định cover 8, còn lại 15)
 *                tilt? (bìa: độ ngả ra sau, mặc định 46 = nằm trên bàn; ~10 = dựng đứng như tấm biển)
 *                enter_at? (bật vào) · title? year? (bìa) · close_at? (bìa: trang trong gập xuống thành bìa)
 *                field? [nhãn, giá trị] + field_at? (dòng viết tay) · photo? {file, at} (ảnh thẻ ghim góc trang)
 *                rows? [[nhãn, giá trị, khung],…] (page: giá trị viết tay · strip: giá trị là dấu đỏ)
 *                box? {title, at?, text?, type_from?, type_dur?, h?} (ô có tiêu đề, chữ máy đánh hiện dần; h = chiều cao tối thiểu, phần chiều rộng trang)
 *                stamps? [[chữ, khung, tông?],…] tông "red" | "green" | "big" · flip_at? (lật trang)
 *                trail? {line [[x,y],[x,y]], target [x,y,r], paws [[khung,x,y],…] (khung âm = đã đi trước cảnh), target_blink?}
 *   pointers[]   mũi tên sơ đồ phát sáng: from [x,y] · to [x,y] · at (khung bắt đầu vẽ) · trace? (nét chấm: dây luồn bên trong) · label? (nhãn ngắn ở gốc mũi tên)
 *                color? (vd "#E53935" — mũi tên đỏ của quân ta, ep27; mặc định trắng viền xanh như cũ)
 *   labels[] có style "chalk" → chữ phấn viết dần: text · path [[0,x,y]] (tọa độ trên ẢNH NỀN, tự theo bg_zoom/bg_focus) · w · write_from · write_dur · "\n" = xuống dòng
 *   doc_frame    {title} — viền giấy quanh cả khung + nhãn trên đỉnh (vd "THEO CIA": đây là lời kể của một bên)
 */
type Bag = Record<string, unknown>;
type Pt = [number, number];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
const pair = (v: unknown, d: Pt): Pt => (Array.isArray(v) && v.length >= 2 ? [num(v[0], d[0]), num(v[1], d[1])] : d);
const keysOf = (v: unknown, w: number): number[][] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= w && k.every((x) => typeof x === 'number')) as number[][]).slice().sort((a, b) => a[0] - b[0]) : [];
const lin = (ks: number[][], f: number, i: number): number => {
  if (!ks.length) return 0;
  if (f <= ks[0][0]) return ks[0][i];
  const last = ks[ks.length - 1];
  if (f >= last[0]) return last[i];
  const k = ks.findIndex((_, j) => j < ks.length - 1 && f >= ks[j][0] && f <= ks[j + 1][0]);
  return interpolate(f, [ks[k][0], Math.max(ks[k][0] + 1, ks[k + 1][0])], [ks[k][i], ks[k + 1][i]], clamp);
};

export const chalkFont = loadChalk('normal', {weights: ['400'], subsets: ['vietnamese', 'latin']}).fontFamily;
export const monoFont = loadMono('normal', {weights: ['500'], subsets: ['vietnamese', 'latin']}).fontFamily;

const INK = '#1F3F8F';
const BROWN = '#5A3A1B';
const toneColor = (t: string) => (t === 'green' ? '#1E7A3C' : '#C62121');

/** Dấu mực: nảy to rồi áp xuống, hơi nghiêng */
const Stamp: React.FC<{text: string; at: number; tone: string; size: number; u: number; style?: React.CSSProperties}> = ({text, at, tone, size, u, style}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const t = f - at;
  const c = toneColor(tone);
  const s = at < -50 ? 1 : 1 + 0.9 * Math.exp(-t / 1.8);
  return (
    <div
      style={{
        position: 'absolute',
        border: `${Math.max(5, size * 0.09)}px solid ${c}`,
        borderRadius: size * 0.16,
        padding: `${size * 0.04}px ${size * 0.26}px`,
        color: c,
        fontFamily: displayFont,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1.12,
        whiteSpace: 'nowrap',
        background: 'rgba(255,248,230,0.35)',
        transform: `translate(-50%,-50%) rotate(-8deg) scale(${s})`,
        opacity: (at < -50 ? 1 : Math.min(1, (t + 1) / 2)) * 0.93,
        boxShadow: `inset 0 0 ${size * 0.08}px rgba(198,33,33,0.25)`,
        ...style,
      }}
    >
      {text}
      <div style={{position: 'absolute', inset: size * 0.06, border: `${Math.max(2, size * 0.03)}px solid ${c}`, borderRadius: size * 0.1, opacity: 0.55}} />
    </div>
  );
};

/** Chữ viết tay hiện dần từ trái sang */
const Hand: React.FC<{text: string; at: number; size: number; color?: string}> = ({text, at, size, color = INK}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const p = at < -50 ? 1 : interpolate(f - at, [0, 7], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  return <span style={{fontFamily: chalkFont, fontSize: size, color, lineHeight: 1, display: 'inline-block', clipPath: `inset(-20% ${(1 - p) * 100}% -20% 0)`, transform: 'rotate(-2deg)'}}>{text}</span>;
};

/** Một dấu chân mèo (đệm + 4 ngón), hướng theo góc a (rad) */
const Paw: React.FC<{x: number; y: number; a: number; s: number; o: number}> = ({x, y, a, s, o}) => (
  <g transform={`translate(${x},${y}) rotate(${(a * 180) / Math.PI + 90}) scale(${s})`} opacity={o} fill="#4A3426">
    <ellipse cx="0" cy="6" rx="7" ry="6" />
    <ellipse cx="-8" cy="-4" rx="3" ry="3.6" />
    <ellipse cx="-3" cy="-9" rx="3" ry="3.6" />
    <ellipse cx="3" cy="-9" rx="3" ry="3.6" />
    <ellipse cx="8" cy="-4" rx="3" ry="3.6" />
  </g>
);

const Trail: React.FC<{t: Bag; sb: Storyboard}> = ({t, sb}) => {
  const f = useCurrentFrame();
  const W = sb.width;
  const H = sb.height;
  const u = unit(sb);
  const line = Array.isArray(t.line) ? (t.line as unknown[]).map((p) => pair(p, [0.5, 0.5])) : [];
  const [tx, ty, tr] = Array.isArray(t.target) ? [num(t.target[0], 0.7), num(t.target[1], 0.4), num(t.target[2], 0.05)] : [0.7, 0.4, 0.05];
  const paws = keysOf(t.paws, 3);
  const prints: {x: number; y: number; a: number; k: number}[] = [];
  if (paws.length) {
    // một dấu mỗi bước ~38 px quãng đường, so le trái/phải
    const step = 38 * u;
    let acc = step;
    let k = 0;
    let [px, py] = [lin(paws, paws[0][0], 1) * W, lin(paws, paws[0][0], 2) * H];
    for (let g = paws[0][0] + 0.5; g <= f; g += 0.5) {
      const [x, y] = [lin(paws, g, 1) * W, lin(paws, g, 2) * H];
      const d = Math.hypot(x - px, y - py);
      if (d > 0) {
        acc += d;
        if (acc >= step) {
          acc = 0;
          const a = Math.atan2(y - py, x - px);
          const side = k % 2 ? 1 : -1;
          prints.push({x: x + Math.cos(a + Math.PI / 2) * side * 10 * u, y: y + Math.sin(a + Math.PI / 2) * side * 10 * u, a, k: g});
          k++;
        }
      }
      [px, py] = [x, y];
    }
  }
  const blink = t.target_blink === true ? 1 + 0.12 * Math.max(0, Math.sin(f / 4)) : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, width: W, height: H, overflow: 'visible'}}>
      {line.length >= 2 && <polyline points={line.map(([x, y]) => `${x * W},${y * H}`).join(' ')} fill="none" stroke={BROWN} strokeWidth={6 * u} strokeDasharray={`${18 * u} ${14 * u}`} strokeLinecap="round" opacity={0.7} />}
      <g transform={`translate(${tx * W},${ty * H}) scale(${blink})`}>
        {[1, 0.66, 0.33].map((k, i) => (
          <circle key={i} r={tr * W * k} fill={i % 2 ? '#FFF8E6' : '#D3332A'} stroke={BROWN} strokeWidth={i ? 0 : 4 * u} />
        ))}
      </g>
      {prints.map((p, i) => (
        <Paw key={i} x={p.x} y={p.y} a={p.a} s={1.5 * u} o={Math.min(0.85, (f - p.k + 2) / 4)} />
      ))}
    </svg>
  );
};

const Cover: React.FC<{h: Bag; sb: Storyboard; W: number}> = ({h, sb, W}) => {
  const f = useCurrentFrame();
  const u = unit(sb);
  const H = W * 0.64;
  const closeAt = typeof h.close_at === 'number' ? h.close_at : null;
  const ang = closeAt === null ? 0 : interpolate(f, [closeAt, closeAt + 12], [178, 0], {...clamp, easing: Easing.in(Easing.cubic)});
  const stamps = (Array.isArray(h.stamps) ? h.stamps : []).filter((s): s is unknown[] => Array.isArray(s) && typeof s[0] === 'string');
  const face = (
    <>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(160deg,#3B6E5C,#24493D)', borderRadius: 14 * u, border: `${6 * u}px solid #1B342C`, boxSizing: 'border-box'}} />
      <div style={{position: 'absolute', inset: 22 * u, border: `${5 * u}px solid #D9B65C`, borderRadius: 8 * u}} />
      <div style={{position: 'absolute', inset: 0, paddingTop: H * 0.1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{fontFamily: displayFont, fontWeight: 800, fontSize: W * 0.12, lineHeight: 1.05, color: '#F1CF74', letterSpacing: W * 0.004, textShadow: '0 3px 0 #1B342C'}}>{str(h.title, 'HỌC BẠ')}</div>
        {str(h.year) && <div style={{fontFamily: displayFont, fontWeight: 800, fontSize: W * 0.15, lineHeight: 1.05, color: '#FFE08A', textShadow: '0 4px 0 #1B342C'}}>{str(h.year)}</div>}
      </div>
      {stamps.map((s, i) => (
        <Stamp key={i} text={s[0] as string} at={num(s[1], 0)} tone={str(s[2], 'red')} size={W * 0.06} u={u} style={{left: '72%', top: '17%'}} />
      ))}
    </>
  );
  return (
    <div style={{position: 'relative', width: W, height: H, transform: `perspective(1600px) rotateX(${num(h.tilt, 46)}deg)`, transformOrigin: '50% 100%'}}>
      {/* gáy giấy (độ dày quyển sổ) */}
      <div style={{position: 'absolute', left: 6 * u, right: 6 * u, bottom: -24 * u, height: 30 * u, borderRadius: 8 * u, background: 'repeating-linear-gradient(180deg,#F7EED6 0 5px,#E2D3AE 5px 7px)', border: `${4 * u}px solid #3E2A16`, boxSizing: 'border-box'}} />
      {/* trang trong (thấy khi bìa đang mở) */}
      {ang > 0 && <div style={{position: 'absolute', inset: 0, background: '#FBF4DE', borderRadius: 14 * u, border: `${5 * u}px solid #6B4A2A`, boxSizing: 'border-box', backgroundImage: `repeating-linear-gradient(180deg, rgba(0,0,0,0) 0 ${40 * u}px, rgba(80,120,170,0.25) ${40 * u}px ${42 * u}px)`}} />}
      <div style={{position: 'absolute', inset: 0, transformOrigin: '50% 0%', transform: `rotateX(${ang}deg)`, boxShadow: `0 ${18 * u}px ${30 * u}px rgba(0,0,0,0.45)`, borderRadius: 14 * u}}>
        {ang > 90 ? <div style={{position: 'absolute', inset: 0, background: '#EFE3C2', borderRadius: 14 * u, border: `${5 * u}px solid #6B4A2A`}} /> : face}
      </div>
    </div>
  );
};

const Page: React.FC<{h: Bag; sb: Storyboard; W: number}> = ({h, sb, W}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const field = Array.isArray(h.field) ? (h.field as unknown[]).map((x) => String(x)) : null;
  const fieldAt = num(h.field_at, -99);
  const photo = isBag(h.photo) ? h.photo : null;
  const rows = (Array.isArray(h.rows) ? h.rows : []).filter((r): r is unknown[] => Array.isArray(r) && typeof r[0] === 'string');
  const box = isBag(h.box) ? h.box : null;
  const stamps = (Array.isArray(h.stamps) ? h.stamps : []).filter((s): s is unknown[] => Array.isArray(s) && typeof s[0] === 'string');
  const flipAt = typeof h.flip_at === 'number' ? h.flip_at : null;
  const pad = 46 * u;
  let typed = '';
  let cursor = false;
  if (box && str(box.text)) {
    const chars = Array.from(str(box.text));
    const t0 = num(box.type_from, 0);
    const n = Math.round(interpolate(f, [t0, t0 + num(box.type_dur, 30)], [0, chars.length], clamp));
    typed = chars.slice(0, n).join('');
    cursor = n < chars.length || Math.floor(f / 8) % 2 === 0;
  }
  const boxIn = box ? spring({frame: f - num(box.at, -99), fps, config: {damping: 13, stiffness: 210, mass: 0.5}}) : 0;
  const photoFile = photo ? str(photo.file) : '';
  const photoAt = photo ? num(photo.at, -99) : 0;
  const photoIn = photo ? (photoAt < -50 ? 1 : spring({frame: f - photoAt, fps, config: {damping: 11, stiffness: 230, mass: 0.5}})) : 0;
  const flipT = flipAt === null ? 1 : interpolate(f, [flipAt, flipAt + 9], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)});
  return (
    <div
      style={{
        position: 'relative',
        width: W,
        minHeight: W * (box && !field ? 0.62 : 0.5),
        background: '#FBF4DE',
        backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0) ${64 * u}px, rgba(205,60,50,0.45) ${64 * u}px ${67 * u}px, rgba(0,0,0,0) ${67 * u}px), repeating-linear-gradient(180deg, rgba(0,0,0,0) 0 ${52 * u}px, rgba(80,120,170,0.22) ${52 * u}px ${54 * u}px)`,
        border: `${6 * u}px solid #6B4A2A`,
        borderRadius: 18 * u,
        boxShadow: `0 ${16 * u}px ${32 * u}px rgba(0,0,0,0.45)`,
        padding: `${pad * 0.7}px ${pad}px ${pad}px ${pad * 1.9}px`,
        boxSizing: 'border-box',
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: theme.font, fontWeight: 800, fontSize: 34 * u, letterSpacing: 6 * u, color: '#7A2E12'}}>
        <span>HỌC BẠ</span>
        {!photo && <span style={{fontSize: 28 * u, letterSpacing: 2 * u, color: '#9A6A3A'}}>TUYỆT MẬT</span>}
      </div>
      {field && (
        <div style={{marginTop: 18 * u, display: 'flex', alignItems: 'baseline', gap: 18 * u, maxWidth: photo ? '64%' : '100%'}}>
          <span style={{fontFamily: theme.font, fontWeight: 700, fontSize: 40 * u, color: BROWN}}>{field[0]}:</span>
          <Hand text={field[1] ?? ''} at={fieldAt} size={104 * u} />
        </div>
      )}
      {rows.map((r, i) => (
        <div key={i} style={{marginTop: 14 * u, display: 'flex', alignItems: 'baseline', gap: 16 * u}}>
          <span style={{fontFamily: theme.font, fontWeight: 700, fontSize: 40 * u, color: BROWN}}>{r[0] as string}:</span>
          <Hand text={String(r[1] ?? '')} at={num(r[2], -99)} size={84 * u} />
        </div>
      ))}
      {box && boxIn > 0.01 && (
        <div style={{marginTop: 22 * u, border: `${5 * u}px solid ${BROWN}`, borderRadius: 12 * u, background: 'rgba(255,252,240,0.85)', transform: `scale(${0.85 + 0.15 * boxIn})`, opacity: Math.min(1, boxIn * 1.5), transformOrigin: '50% 0%', minHeight: W * num(box.h, 0.3)}}>
          <div style={{background: '#7A2E12', color: '#FFF4DA', fontFamily: theme.font, fontWeight: 800, fontSize: 36 * u, letterSpacing: 3 * u, padding: `${8 * u}px ${18 * u}px`, borderRadius: `${6 * u}px ${6 * u}px 0 0`}}>{str(box.title)}</div>
          <div style={{fontFamily: monoFont, fontWeight: 500, fontSize: 50 * u, lineHeight: 1.35, color: '#26201A', padding: `${16 * u}px ${20 * u}px`}}>
            {typed}
            {cursor && <span style={{display: 'inline-block', width: 26 * u, height: 50 * u, background: '#26201A', verticalAlign: 'text-bottom', marginLeft: 4 * u}} />}
          </div>
        </div>
      )}
      {photo && photoIn > 0.01 && (
        <div style={{position: 'absolute', right: 34 * u, top: 70 * u, width: W * 0.27, height: W * 0.32, background: '#fff', padding: 10 * u, boxSizing: 'border-box', boxShadow: '0 6px 14px rgba(0,0,0,0.35)', transform: `rotate(5deg) scale(${photoIn})`}}>
          <div style={{width: '100%', height: '100%', background: 'linear-gradient(180deg,#CFE3F2,#9FC3DD)', overflow: 'hidden', display: 'flex', alignItems: 'flex-end', justifyContent: 'center'}}>
            {photoFile && isAvailable(sb, photoFile) && <Img src={assetSrc(photoFile)} style={{width: '150%', marginBottom: '-62%', objectFit: 'contain'}} />}
          </div>
          <div style={{position: 'absolute', left: '40%', top: -18 * u, width: 26 * u, height: 70 * u, border: `${5 * u}px solid #8A8F96`, borderRadius: 14 * u}} />
        </div>
      )}
      {stamps.map((s, i) => {
        const tone = str(s[2], 'red');
        const big = tone === 'big';
        return <Stamp key={i} text={s[0] as string} at={num(s[1], 0)} tone={tone} size={(big ? 88 : 70) * u} u={u} style={big ? {left: '50%', top: '74%'} : {left: '70%', top: box ? '70%' : '40%'}} />;
      })}
      {flipAt !== null && flipT < 1 && (
        <div style={{position: 'absolute', inset: -6 * u, transformOrigin: '0% 50%', transform: `perspective(1800px) rotateY(${-178 * flipT}deg)`, background: flipT < 0.5 ? '#FBF4DE' : '#EFE3C2', backgroundImage: `repeating-linear-gradient(180deg, rgba(0,0,0,0) 0 ${52 * u}px, rgba(80,120,170,0.22) ${52 * u}px ${54 * u}px)`, border: `${6 * u}px solid #6B4A2A`, borderRadius: 18 * u, boxShadow: `0 0 ${30 * u}px rgba(0,0,0,0.35)`}} />
      )}
    </div>
  );
};

const Strip: React.FC<{h: Bag; sb: Storyboard; W: number}> = ({h, sb, W}) => {
  const u = unit(sb);
  const rows = (Array.isArray(h.rows) ? h.rows : []).filter((r): r is unknown[] => Array.isArray(r) && typeof r[0] === 'string');
  return (
    <div style={{position: 'relative', width: W, background: '#FBF4DE', border: `${6 * u}px solid #6B4A2A`, borderRadius: 18 * u, boxShadow: `0 ${12 * u}px ${26 * u}px rgba(0,0,0,0.4)`, padding: `${12 * u}px ${30 * u}px ${16 * u}px`, boxSizing: 'border-box'}}>
      <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 28 * u, letterSpacing: 6 * u, color: '#7A2E12'}}>HỌC BẠ · ĐIỂM</div>
      {rows.map((r, i) => (
        <div key={i} style={{position: 'relative', height: 104 * u, display: 'flex', alignItems: 'center', borderTop: i ? `${3 * u}px dashed rgba(90,58,27,0.4)` : undefined}}>
          <span style={{fontFamily: displayFont, fontWeight: 800, fontSize: 64 * u, color: BROWN}}>{r[0] as string}:</span>
          <Stamp text={String(r[1] ?? '')} at={num(r[2], -99)} tone="red" size={70 * u} u={u} style={{left: '78%', top: '50%'}} />
        </div>
      ))}
    </div>
  );
};

/** Quyển học bạ — đặt trong sân khấu (đi cùng máy quay), lớp z cao hơn đè lên được */
export const HocBa: React.FC<{h: Bag; sb: Storyboard}> = ({h, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const mode = str(h.mode, 'page');
  const [cx, cy] = pair(h.at, mode === 'cover' ? [0.5, 0.86] : [0.5, 0.4]);
  const W = num(h.w, mode === 'strip' ? 0.86 : 0.8) * sb.width;
  const enterAt = num(h.enter_at, -999);
  const ein = enterAt > -900 ? spring({frame: f - enterAt, fps, config: {damping: 14, stiffness: 190, mass: 0.6}}) : 1;
  const z = num(h.z, mode === 'cover' ? 8 : 15);
  return (
    <div style={{position: 'absolute', inset: 0, zIndex: 10 + Math.round(z), pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: cx * sb.width, top: cy * sb.height, transform: `translate(-50%,-50%) translateY(${(1 - ein) * sb.height * 0.4}px) scale(${0.8 + 0.2 * ein})`, opacity: Math.min(1, ein * 1.4)}}>
        {mode === 'cover' ? <Cover h={h} sb={sb} W={W} /> : mode === 'strip' ? <Strip h={h} sb={sb} W={W} /> : <Page h={h} sb={sb} W={W} />}
      </div>
      {mode === 'page' && isBag(h.trail) && <Trail t={h.trail} sb={sb} />}
    </div>
  );
};

/** Mũi tên sơ đồ phát sáng, vẽ dần từ from tới to; tới nơi thì vòng sáng nhịp đập */
export const Pointers: React.FC<{list: Bag[]; sb: Storyboard}> = ({list, sb}) => {
  const f = useCurrentFrame();
  const W = sb.width;
  const H = sb.height;
  const u = unit(sb);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, width: W, height: H, zIndex: 40, pointerEvents: 'none', overflow: 'visible'}}>
      {list.map((p, i) => {
        const at = num(p.at, 0);
        if (f < at) return null;
        const [x0, y0] = pair(p.from, [0.2, 0.2]);
        const [x1, y1] = pair(p.to, [0.5, 0.5]);
        const t = at < -50 ? 1 : interpolate(f - at, [0, 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
        const [ex, ey] = [(x0 + (x1 - x0) * t) * W, (y0 + (y1 - y0) * t) * H];
        const a = Math.atan2(y1 * H - y0 * H, x1 * W - x0 * W);
        const hd = 34 * u;
        const head = `${ex},${ey} ${ex - hd * Math.cos(a - 0.45)},${ey - hd * Math.sin(a - 0.45)} ${ex - hd * Math.cos(a + 0.45)},${ey - hd * Math.sin(a + 0.45)}`;
        const pulse = 1 + 0.25 * Math.sin((f - at) / 4);
        const col = str(p.color);
        const main = col || '#FFFFFF';
        const glowC = col ? col + '8C' : 'rgba(120,230,255,0.55)';
        const ring = col ? col + 'F2' : 'rgba(150,240,255,0.95)';
        return (
          <g key={i}>
            <line x1={x0 * W} y1={y0 * H} x2={ex} y2={ey} stroke={col ? 'rgba(255,255,255,0.55)' : glowC} strokeWidth={22 * u} strokeLinecap="round" />
            <line x1={x0 * W} y1={y0 * H} x2={ex} y2={ey} stroke={main} strokeWidth={(col ? 11 : 8) * u} strokeLinecap="round" strokeDasharray={p.trace === true ? `${4 * u} ${18 * u}` : undefined} />
            {t > 0.85 && <polygon points={head} fill={main} stroke={col ? '#FFFFFF' : 'rgba(120,230,255,0.9)'} strokeWidth={6 * u} strokeLinejoin="round" />}
            {t >= 1 && <circle cx={x1 * W} cy={y1 * H} r={30 * u * pulse} fill="none" stroke={ring} strokeWidth={7 * u} />}
            {str(p.label) && (() => {
              const txt = str(p.label);
              const fs = 44 * u;
              const bw = Array.from(txt).length * fs * 0.66 + 36 * u;
              const bh = fs * 1.5;
              const lx = Math.min(W - bw / 2 - 80 * u, Math.max(bw / 2 + 80 * u, x0 * W - Math.cos(a) * bh * 0.7)); // lề rộng: máy quay phóng vào không cắt nhãn
              const ly = y0 * H - Math.sin(a) * bh * 0.7;
              const o = at < -50 ? 1 : Math.min(1, (f - at + 1) / 4);
              return (
                <g opacity={o}>
                  <rect x={lx - bw / 2} y={ly - bh / 2} width={bw} height={bh} rx={bh / 2} fill="#0B1F4D" stroke="rgba(150,240,255,0.95)" strokeWidth={5 * u} />
                  <text x={lx} y={ly + fs * 0.36} textAnchor="middle" fontFamily={displayFont} fontWeight={800} fontSize={fs} fill="#FFFFFF">
                    {txt}
                  </text>
                </g>
              );
            })()}
          </g>
        );
      })}
    </svg>
  );
};

type Zoom = {z: number; x: number; y: number};
/** Chữ phấn viết dần trên bảng — tọa độ theo ảnh nền, đi theo bg_zoom/bg_focus */
export const ChalkLabels: React.FC<{list: Bag[]; sb: Storyboard; zoom: Zoom}> = ({list, sb, zoom}) => {
  const f = useCurrentFrame();
  const W = sb.width;
  const H = sb.height;
  const u = unit(sb);
  return (
    <>
      {list.map((l, i) => {
        const path = keysOf(l.path, 3);
        if (!path.length) return null;
        const [x, y] = [(zoom.x + (path[0][1] - zoom.x) * zoom.z) * W, (zoom.y + (path[0][2] - zoom.y) * zoom.z) * H];
        const text = str(l.text);
        const w = num(l.w, 0.3) * W * zoom.z;
        const longest = Math.max(1, ...text.split('\n').map((t) => Array.from(t).length));
        const size = Math.min(130 * u * zoom.z, w / (0.5 * longest));
        const from = num(l.write_from, 0);
        const p = interpolate(f, [from, from + num(l.write_dur, 12)], [0, 1], clamp);
        if (p <= 0) return null;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%) rotate(-4deg)', zIndex: 10 + Math.round(num(l.z, -1)), whiteSpace: 'pre', textAlign: 'center', fontFamily: chalkFont, fontSize: size, lineHeight: 1, color: 'rgba(250,250,245,0.93)', textShadow: `0 0 ${2 * u}px rgba(255,255,255,0.7), ${2 * u}px ${2 * u}px 0 rgba(255,255,255,0.18)`, clipPath: `inset(-30% ${(1 - p) * 100}% -30% 0)`, letterSpacing: size * 0.03}}>
            {text}
          </div>
        );
      })}
    </>
  );
};

/** Viền giấy hồ sơ quanh cả khung + nhãn trên đỉnh: nội dung bên trong là lời kể của một bên */
export const DocFrame: React.FC<{d: Bag; sb: Storyboard}> = ({d, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const b = 38 * u;
  const s = spring({frame: f, fps, config: {damping: 14, stiffness: 200, mass: 0.6}});
  return (
    <AbsoluteFill style={{zIndex: 930, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', inset: 0, border: `${b}px solid #F2E4C4`, boxShadow: `inset 0 0 0 ${5 * u}px #6B4A2A, inset 0 ${10 * u}px ${30 * u}px rgba(0,0,0,0.45)`}} />
      <div style={{position: 'absolute', left: '50%', top: sb.height * 0.085, transform: `translate(-50%,0) rotate(-2deg) scale(${s})`, background: '#F2E4C4', border: `${6 * u}px solid #6B4A2A`, borderRadius: 14 * u, padding: `${6 * u}px ${34 * u}px`, fontFamily: displayFont, fontWeight: 800, fontSize: 70 * u, color: '#B3261E', whiteSpace: 'nowrap', boxShadow: '0 6px 14px rgba(0,0,0,0.35)'}}>
        {str(d.title, 'THEO CIA')}
      </div>
    </AbsoluteFill>
  );
};
