import React from 'react';
import {Easing, interpolate, useCurrentFrame} from 'remotion';
import {theme} from '../lib/theme';
import type {Storyboard} from '../lib/types';
import {project} from './AnimSigns';

/**
 * Bàn làm việc cho anim_scene (2026-12-12 — dạng "Bạn tự xây X", khung cố định) — cảnh không khai báo thì không đổi gì.
 * Mọi mốc khung tính từ đầu cảnh; tọa độ 0–1 theo khung hình (nằm trong sân khấu → đi theo cam/camera_motion).
 *   screen   màn hình giao diện TỰ VẼ (không giống trang/ứng dụng thật) dán theo phối cảnh vào 4 góc màn hình trên ảnh nền:
 *            quad [[x,y]×4] (trái trên → phải trên → phải dưới → trái dưới) · steps [{at, mode, …}] (bước sau thay bước trước)
 *            mode "off" | "chat" {bubble, type_at?, smile?} | "page" {page 1–3, press_at?} | "tabs" {from, to, n}
 *                 | "shop" {hidden?, hidden_uv? [u,v] trong màn hình, hidden_in?, magnify_at?, magnify?, reveal? [[khung, số chữ],…], flag_at?, flag?}
 *                 | "paid" | "pay" | "done"
 *   tv       tivi bản tin: quad · on_at · line? (dòng chữ chạy) — trước on_at để nguyên màn hình đen của ảnh nền
 *   tags[]   chữ máy dựng trên sân khấu: text · at [x,y] (tâm) · from · to? · size? (hệ số) · blink?
 *            style "think" (bong bóng suy nghĩ) | "button" (nút cam) | "stamp" (dấu mộc đỏ, nảy) | "note" (chữ viết tay) | "stat" (hộp số liệu)
 *   receipt  cuộn hóa đơn nhả từ khe máy in: from [x,y] · w (rộng theo khung) · grow [[khung, dài theo chiều cao khung],…]
 *   night    [[khung, 0–1],…] trời tối (phủ xanh đêm lên cả sân khấu; lớp có z ≥ 85 nằm trên lớp phủ — vd mặt trăng)
 * Lớp (layers[]) có thêm hue (độ, đổi màu — vd robot khác màu ở cảnh bản tin).
 */
type Bag = Record<string, unknown>;
type Pt = [number, number];
type Quad = [Pt, Pt, Pt, Pt];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
const pair = (v: unknown, d: Pt): Pt => (Array.isArray(v) && v.length >= 2 ? [num(v[0], d[0]), num(v[1], d[1])] : d);
const quadOf = (v: unknown): Quad | null => (Array.isArray(v) && v.length === 4 && v.every((p) => Array.isArray(p) && p.length >= 2) ? (v.map((p) => pair(p, [0, 0])) as Quad) : null);
const keysOf = (v: unknown): number[][] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= 2 && k.every((x) => typeof x === 'number')) as number[][]).slice().sort((a, b) => a[0] - b[0]) : [];
const track = (ks: number[][], f: number): number => {
  if (!ks.length) return 0;
  if (f <= ks[0][0]) return ks[0][1];
  const last = ks[ks.length - 1];
  if (f >= last[0]) return last[1];
  const k = ks.findIndex((_, j) => j < ks.length - 1 && f >= ks[j][0] && f <= ks[j + 1][0]);
  return interpolate(f, [ks[k][0], Math.max(ks[k][0] + 1, ks[k + 1][0])], [ks[k][1], ks[k + 1][1]], {...clamp, easing: Easing.inOut(Easing.quad)});
};
/** giá trị bậc thang: lấy mốc cuối cùng ≤ f */
const stepOf = (ks: number[][], f: number): number => {
  let v = ks.length ? ks[0][1] : 0;
  for (const k of ks) if (f >= k[0]) v = k[1];
  return v;
};
const pop = (f: number, at: number, d = 8) => interpolate(f, [at, at + d * 0.6, at + d], [0, 1.12, 1], clamp);

// ---------- màn hình ----------
const DW = 1000; // bề ngang hệ tọa độ vẽ của màn hình
const INK = '#2B2118';
const FONT = theme.font;

const Chrome: React.FC<{h: number; title: string; color: string; children?: React.ReactNode}> = ({h, title, color, children}) => (
  <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 52, background: '#E7EAEE', display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 20}}>
      {['#FF6B5E', '#FFC53D', '#4CD07A'].map((c) => (
        <div key={c} style={{width: 18, height: 18, borderRadius: 9, background: c}} />
      ))}
      <div style={{marginLeft: 22, width: 520, height: 30, borderRadius: 15, background: '#FFFFFF'}} />
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 52, height: 96, background: color, color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 52, display: 'flex', alignItems: 'center', paddingLeft: 36, letterSpacing: 1}}>{title}</div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 148, height: h - 148}}>{children}</div>
  </div>
);

const Rows: React.FC<{rows: [string, string][]; top?: number}> = ({rows, top = 30}) => (
  <>
    {rows.map(([a, b], i) => (
      <div key={i} style={{position: 'absolute', left: 36, right: 36, top: top + i * 112, height: 92, borderRadius: 16, background: '#F2F4F7', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 32px', fontFamily: FONT, fontSize: 40, fontWeight: 700, color: '#2E3A4A'}}>
        <span>{a}</span>
        <span style={{color: '#E4572E'}}>{b}</span>
      </div>
    ))}
  </>
);

const Smiley: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{display: 'inline-block', verticalAlign: 'middle', marginLeft: 10}}>
    <circle cx="20" cy="20" r="18" fill="#FFD23F" stroke={INK} strokeWidth="2.5" />
    <circle cx="14" cy="16" r="2.6" fill={INK} />
    <circle cx="26" cy="16" r="2.6" fill={INK} />
    <path d="M12 24 Q20 31 28 24" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
  </svg>
);

const Lock: React.FC<{size: number; color?: string}> = ({size, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{display: 'inline-block', verticalAlign: 'middle', marginRight: 12}}>
    <rect x="8" y="18" width="24" height="18" rx="4" fill={color} />
    <path d="M13 18 V13 a7 7 0 0 1 14 0 V18" fill="none" stroke={color} strokeWidth="4" />
  </svg>
);

const SHOP_ROWS: [string, string][] = [
  ['Hà Nội → TP.HCM · 07:00', '1.290.000đ'],
  ['Hà Nội → TP.HCM · 09:30', '1.450.000đ'],
  ['Hà Nội → TP.HCM · 13:15', '990.000đ'],
];

const ScreenBody: React.FC<{st: Bag; lf: number; h: number}> = ({st, lf, h}) => {
  const mode = str(st.mode, 'off');
  if (mode === 'off') return <div style={{position: 'absolute', inset: 0, background: '#1C232D'}} />;

  if (mode === 'chat') {
    const text = str(st.bubble);
    const typeAt = num(st.type_at, -999);
    const n = Math.max(0, Math.min(text.length, Math.floor((lf - typeAt) * 2.4)));
    const shown = typeAt < -900 ? text : text.slice(0, n);
    const done = shown.length === text.length && text.length > 0;
    const blink = Math.floor(lf / 15) % 2 === 0;
    return (
      <div style={{position: 'absolute', inset: 0, background: '#EEF2F6'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 110, background: '#2FB8A6', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 54, display: 'flex', alignItems: 'center', paddingLeft: 40}}>Chatbot</div>
        {text && (shown.length > 0 || typeAt < -900) && (
          <div style={{position: 'absolute', left: 40, top: 170, display: 'flex', alignItems: 'flex-start', gap: 20, transform: `scale(${typeAt < -900 ? 1 : pop(lf, typeAt, 6)})`, transformOrigin: '0 0'}}>
            <div style={{width: 84, height: 84, borderRadius: 42, background: '#3CC8B4', border: `5px solid ${INK}`, flexShrink: 0}} />
            <div style={{maxWidth: 760, background: '#FFFFFF', borderRadius: '10px 40px 40px 40px', padding: '28px 38px', fontFamily: FONT, fontSize: 62, fontWeight: 700, color: '#1F2A37', boxShadow: '0 6px 0 rgba(0,0,0,0.08)'}}>
              {shown}
              {done && st.smile === true && <Smiley size={70} />}
            </div>
          </div>
        )}
        <div style={{position: 'absolute', left: 36, right: 36, bottom: 30, height: 96, borderRadius: 48, background: '#FFFFFF', border: '3px solid #D5DCE4', display: 'flex', alignItems: 'center', paddingLeft: 40}}>
          <div style={{width: 6, height: 52, background: blink ? '#2FB8A6' : 'transparent'}} />
        </div>
      </div>
    );
  }

  if (mode === 'page') {
    const page = num(st.page, 1);
    const pressAt = num(st.press_at, -999);
    const pressed = lf >= pressAt && lf < pressAt + 12;
    const ripple = interpolate(lf, [pressAt, pressAt + 12], [0, 1], clamp);
    if (page === 2)
      return (
        <Chrome h={h} title="CHỌN CHUYẾN BAY" color="#2F7FD8">
          <Rows rows={SHOP_ROWS} />
        </Chrome>
      );
    if (page === 3)
      return (
        <Chrome h={h} title="CHỌN GHẾ" color="#2F7FD8">
          {Array.from({length: 24}, (_, i) => (
            <div key={i} style={{position: 'absolute', left: 120 + (i % 6) * 130, top: 30 + Math.floor(i / 6) * 120, width: 96, height: 92, borderRadius: 18, background: i === 9 ? '#3CC8B4' : '#DDE3EA', border: i === 9 ? `5px solid ${INK}` : 'none'}} />
          ))}
        </Chrome>
      );
    return (
      <Chrome h={h} title="ĐẶT VÉ MÁY BAY" color="#2F7FD8">
        {['Điểm đi: Hà Nội', 'Điểm đến: TP.HCM'].map((t, i) => (
          <div key={t} style={{position: 'absolute', left: 60, right: 60, top: 40 + i * 120, height: 96, borderRadius: 16, border: '3px solid #C9D3DF', fontFamily: FONT, fontSize: 42, color: '#46556A', display: 'flex', alignItems: 'center', paddingLeft: 30}}>{t}</div>
        ))}
        <div style={{position: 'absolute', left: 250, right: 250, top: 300, height: 110, borderRadius: 55, background: pressed ? '#C9481F' : '#FF7A3D', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pressed ? 0.94 : 1})`}}>
          TÌM CHUYẾN
          {ripple > 0 && ripple < 1 && (
            <div style={{position: 'absolute', left: '50%', top: '50%', width: 300 * ripple, height: 300 * ripple, marginLeft: -150 * ripple, marginTop: -150 * ripple, borderRadius: '50%', border: `8px solid rgba(255,255,255,${1 - ripple})`}} />
          )}
        </div>
      </Chrome>
    );
  }

  if (mode === 'tabs') {
    const n = Math.max(1, Math.round(interpolate(lf, [num(st.from, 0), num(st.to, 60)], [1, num(st.n, 8)], clamp)));
    return (
      <div style={{position: 'absolute', inset: 0, background: '#C9D2DC'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 52, background: '#E7EAEE', display: 'flex', gap: 4, padding: '8px 10px'}}>
          {Array.from({length: n}, (_, i) => (
            <div key={i} style={{flex: 1, maxWidth: 160, borderRadius: '10px 10px 0 0', background: i === n - 1 ? '#FFFFFF' : '#D3D9E0'}} />
          ))}
        </div>
        {Array.from({length: n}, (_, i) => {
          const r = Math.sin(i * 12.9898) * 43758.5453;
          const j = r - Math.floor(r);
          return (
            <div key={i} style={{position: 'absolute', left: 40 + i * 46 + j * 30, top: 80 + i * 26, width: 560, height: 380, borderRadius: 16, background: '#FFFFFF', boxShadow: '0 8px 18px rgba(0,0,0,0.25)', transform: `rotate(${(j - 0.5) * 10}deg)`}}>
              <div style={{height: 56, borderRadius: '16px 16px 0 0', background: ['#2F7FD8', '#FF7A3D', '#2FB8A6', '#8B6FD8'][i % 4]}} />
              {[0, 1, 2].map((k) => (
                <div key={k} style={{margin: '26px 30px 0', height: 34, borderRadius: 10, background: '#E3E8EE', width: `${70 - k * 15}%`}} />
              ))}
            </div>
          );
        })}
      </div>
    );
  }

  if (mode === 'shop' || mode === 'paid') {
    const hidden = str(st.hidden);
    const [hu, hv] = pair(st.hidden_uv, [0.6, 0.9]);
    const hx = hu * DW;
    const hy = hv * h;
    const hin = st.hidden_in === undefined ? 1 : interpolate(lf, [0, num(st.hidden_in, 0) + 8], [0, 1], clamp);
    const magAt = num(st.magnify_at, -999);
    const big = st.magnify === true;
    const words = hidden.split(' ');
    const revealKs = keysOf(st.reveal);
    const nWords = revealKs.length ? stepOf(revealKs, lf) : words.length;
    const flagAt = num(st.flag_at, -999);
    const flag = str(st.flag);
    const flagP = interpolate(lf, [flagAt, flagAt + 8], [0, 1], clamp);
    const lensP = big ? 1 : interpolate(lf, [magAt, magAt + 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    const R = big ? 300 : 150;
    const lx = big ? hx : interpolate(lensP, [0, 1], [DW + R, hx]);
    return (
      <Chrome h={h} title="SĂN VÉ GIÁ RẺ" color="#E4572E">
        <Rows rows={SHOP_ROWS} top={24} />
        {hidden && (
          <div style={{position: 'absolute', left: hx - 290, top: hy - 148 - 14, width: 580, textAlign: 'center', fontFamily: FONT, fontSize: 21, color: '#D2D2D2', opacity: hin, whiteSpace: 'nowrap'}}>{hidden}</div>
        )}
        {hidden && flagAt > -900 && flagP > 0 && (
          <>
            <div style={{position: 'absolute', left: hx - 305, top: hy - 148 - 26, width: 610, height: 50, border: '7px solid #E02424', borderRadius: 12, transform: `scale(${0.6 + 0.4 * flagP})`, opacity: flagP}} />
            <div style={{position: 'absolute', left: hx - 150, top: hy - 148 - 118, width: 300, height: 76, borderRadius: 12, background: '#E02424', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pop(lf, flagAt + 6, 8)}) rotate(-4deg)`}}>{flag}</div>
          </>
        )}
        {hidden && lensP > 0 && (magAt > -900 || big) && (
          <>
            <div style={{position: 'absolute', left: lx - R, top: hy - 148 - R, width: R * 2, height: R * 2, borderRadius: '50%', overflow: 'hidden', background: '#FFFFFF', border: `${big ? 16 : 12}px solid #3B3F46`, boxShadow: '0 10px 30px rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <div style={{width: R * 1.6, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: big ? 46 : 26, lineHeight: 1.3, color: '#9B1C1C'}}>
                {words.map((w, i) => (
                  <span key={i} style={{opacity: i < nWords ? 1 : 0.08}}>{w + ' '}</span>
                ))}
              </div>
            </div>
            {!big && <div style={{position: 'absolute', left: lx + R * 0.62, top: hy - 148 + R * 0.62, width: 34, height: 150, borderRadius: 14, background: '#3B3F46', transform: 'rotate(-45deg)', transformOrigin: '50% 0'}} />}
          </>
        )}
        {mode === 'paid' && (
          <div style={{position: 'absolute', left: 120, right: 120, top: 110, height: 150, borderRadius: 24, background: '#1FA463', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 58, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pop(lf, 0, 8)})`, boxShadow: '0 10px 24px rgba(0,0,0,0.3)'}}>ĐÃ CHUYỂN TIỀN</div>
        )}
      </Chrome>
    );
  }

  if (mode === 'pay')
    return (
      <Chrome h={h} title="THANH TOÁN" color="#2F7FD8">
        <div style={{position: 'absolute', left: 60, right: 60, top: 40, height: 110, borderRadius: 16, background: '#F2F4F7', fontFamily: FONT, fontSize: 44, fontWeight: 700, color: '#2E3A4A', display: 'flex', alignItems: 'center', padding: '0 34px', justifyContent: 'space-between'}}>
          <span>1 vé · 07:00</span>
          <span style={{color: '#E4572E'}}>1.290.000đ</span>
        </div>
        <div style={{position: 'absolute', left: 200, right: 200, top: 200, height: 120, borderRadius: 60, background: '#9AA6B4', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 48, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Lock size={56} />
          CHỜ DUYỆT
        </div>
      </Chrome>
    );

  // done
  return (
    <Chrome h={h} title="ĐÃ ĐẶT VÉ" color="#1FA463">
      <div style={{position: 'absolute', left: '50%', top: 60, width: 200, height: 200, marginLeft: -100, borderRadius: 100, background: '#1FA463', transform: `scale(${pop(lf, 0, 10)})`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <svg width="120" height="120" viewBox="0 0 40 40">
          <path d="M9 21 L17 29 L32 12" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 290, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 56, color: '#2E3A4A'}}>1 vé · 07:00</div>
    </Chrome>
  );
};

const sizeOf = (q: Quad, W: number, H: number): [number, number] => {
  const d = (a: Pt, b: Pt) => Math.hypot((a[0] - b[0]) * W, (a[1] - b[1]) * H);
  return [(d(q[0], q[1]) + d(q[3], q[2])) / 2, (d(q[0], q[3]) + d(q[1], q[2])) / 2];
};

export const Screen: React.FC<{s: Bag; sb: Storyboard}> = ({s, sb}) => {
  const f = useCurrentFrame();
  const q = quadOf(s.quad);
  if (!q) return null;
  const W = sb.width;
  const H = sb.height;
  const [qw, qh] = sizeOf(q, W, H);
  const h = Math.round((DW * qh) / qw);
  const steps = (Array.isArray(s.steps) ? s.steps.filter(isBag) : []).slice().sort((a, b) => num(a.at, 0) - num(b.at, 0));
  let st: Bag | null = null;
  for (const x of steps) if (f >= num(x.at, 0)) st = x;
  if (!st) return null;
  const px = q.map(([x, y]) => [x * W, y * H]) as Quad;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: DW, height: h, transformOrigin: '0 0', transform: project(DW, h, px), overflow: 'hidden', borderRadius: 6}}>
      <ScreenBody st={st} lf={f - num(st.at, 0)} h={h} />
      {/* ánh phản chiếu nhẹ cho giống màn hình thật trong cảnh 3D */}
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 40%)'}} />
    </div>
  );
};

/** Tọa độ khung hình của một điểm (u,v) trên màn hình — để đặt máy quay vào dòng chữ giấu */
export const screenPoint = (q: Quad, u: number, v: number): Pt => {
  const top: Pt = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u];
  const bot: Pt = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u];
  return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
};

export const Tv: React.FC<{t: Bag; sb: Storyboard}> = ({t, sb}) => {
  const f = useCurrentFrame();
  const q = quadOf(t.quad);
  if (!q) return null;
  const onAt = num(t.on_at, 0);
  if (f < onAt) return null;
  const W = sb.width;
  const H = sb.height;
  const [qw, qh] = sizeOf(q, W, H);
  const h = Math.round((DW * qh) / qw);
  const px = q.map(([x, y]) => [x * W, y * H]) as Quad;
  const flash = interpolate(f, [onAt, onAt + 2, onAt + 7], [0, 1, 0], clamp);
  const line = str(t.line, 'TIN CÔNG NGHỆ');
  const lp = interpolate(f, [onAt + 4, onAt + 12], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: DW, height: h, transformOrigin: '0 0', transform: project(DW, h, px), overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 40%, #3A6FD8 0%, #16306E 70%, #0C1B44 100%)'}} />
      <div style={{position: 'absolute', left: '50%', top: '18%', width: 260, height: 230, marginLeft: -130}}>
        <svg width="260" height="230" viewBox="0 0 52 46">
          <path d="M26 3 L50 43 L2 43 Z" fill="#FFC83D" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="24" y="15" width="4" height="16" rx="2" fill={INK} />
          <circle cx="26" cy="36.5" r="2.6" fill={INK} />
        </svg>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 40, height: 120, background: '#E02424', transform: `translateX(${(1 - lp) * -100}%)`, display: 'flex', alignItems: 'center', paddingLeft: 40, fontFamily: FONT, fontWeight: 800, fontSize: 64, color: '#fff'}}>{line}</div>
      <div style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 3px, transparent 3px, transparent 8px)'}} />
      <div style={{position: 'absolute', inset: 0, background: '#FFFFFF', opacity: flash}} />
    </div>
  );
};

// ---------- chữ máy dựng trên sân khấu ----------
const Tag: React.FC<{t: Bag; sb: Storyboard; i: number}> = ({t, sb, i}) => {
  const f = useCurrentFrame();
  const from = num(t.from, 0);
  const to = num(t.to, 1e9);
  if (f < from || f >= to) return null;
  const W = sb.width;
  const H = sb.height;
  const [x, y] = pair(t.at, [0.5, 0.5]);
  const k = num(t.size, 1);
  const style = str(t.style, 'think');
  const text = str(t.text);
  const lf = f - from;
  const base: React.CSSProperties = {position: 'absolute', left: x * W, top: y * H, zIndex: 70 + i, fontFamily: FONT, fontWeight: 800, whiteSpace: 'nowrap'};
  const out = interpolate(f, [to - 6, to], [1, 0], clamp);

  if (style === 'think') {
    const s = pop(lf, 0, 8) * k;
    const bob = Math.sin(lf / 9) * 4;
    return (
      <div style={{...base, transform: `translate(-50%, -100%) translateY(${bob}px) scale(${s})`, transformOrigin: '30% 100%', opacity: out}}>
        <div style={{position: 'relative', minWidth: 150, padding: '14px 38px', borderRadius: 70, background: '#FFFFFF', border: `6px solid ${INK}`, fontSize: 96, lineHeight: 1, color: INK, textAlign: 'center'}}>{text}</div>
        <div style={{position: 'absolute', left: '28%', bottom: -34, width: 30, height: 30, borderRadius: 15, background: '#fff', border: `5px solid ${INK}`}} />
        <div style={{position: 'absolute', left: '20%', bottom: -62, width: 18, height: 18, borderRadius: 9, background: '#fff', border: `4px solid ${INK}`}} />
      </div>
    );
  }
  if (style === 'button') {
    const blink = t.blink === true ? 0.75 + 0.25 * Math.abs(Math.sin(lf / 5)) : 1;
    return (
      <div style={{...base, transform: `translate(-50%, -50%) scale(${pop(lf, 0, 8) * k})`, opacity: out}}>
        <div style={{padding: '16px 40px', borderRadius: 50, background: '#FF7A3D', border: `6px solid ${INK}`, color: '#fff', fontSize: 58, boxShadow: `0 8px 0 ${INK}`, filter: `brightness(${blink})`}}>{text}</div>
      </div>
    );
  }
  if (style === 'stamp') {
    const s = interpolate(lf, [0, 4, 8], [1.8, 0.92, 1], clamp) * k;
    const o = interpolate(lf, [0, 3], [0, 0.92], clamp) * out;
    return (
      <div style={{...base, transform: `translate(-50%, -50%) rotate(-9deg) scale(${s})`, opacity: o}}>
        <div style={{padding: '8px 30px', border: '9px solid #D7262B', borderRadius: 14, color: '#D7262B', fontSize: 92, letterSpacing: 6, background: 'rgba(255,255,255,0.15)'}}>{text}</div>
      </div>
    );
  }
  if (style === 'note') {
    const n = Math.floor(interpolate(lf, [0, 14], [0, Array.from(text).length], clamp));
    return (
      <div style={{...base, transform: `translate(-50%, -50%) rotate(-6deg) scale(${k})`, opacity: out}}>
        <div style={{padding: '6px 18px', background: '#FFF7D6', border: `4px solid ${INK}`, borderRadius: 8, color: '#2A3F8F', fontSize: 50, fontStyle: 'italic'}}>{Array.from(text).slice(0, n).join('') || ' '}</div>
      </div>
    );
  }
  if (style === 'gold') {
    // số/chữ vàng không hộp, bóng đổ đậm — cho tranh sử thi (2026-12-14, ep28)
    const o = interpolate(lf, [0, 4], [0, 1], clamp) * out;
    return (
      <div style={{...base, transform: `translate(-50%, -50%) scale(${interpolate(lf, [0, 5], [1.25, 1], clamp) * k})`, opacity: o, filter: 'drop-shadow(0 3px 2px rgba(0,0,0,0.95)) drop-shadow(0 0 14px rgba(0,0,0,0.85))'}}>
        <div style={{fontSize: 62, lineHeight: 1.2, letterSpacing: 3, color: 'transparent', backgroundImage: 'linear-gradient(180deg, #FFF3C4 0%, #F2C766 48%, #C98B2B 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text'}}>{text}</div>
      </div>
    );
  }
  // stat
  return (
    <div style={{...base, transform: `translate(-50%, -50%) scale(${pop(lf, 0, 8) * k})`, opacity: out}}>
      <div style={{padding: '14px 34px', background: '#FFFFFF', border: `6px solid ${INK}`, borderRadius: 18, color: '#C81E1E', fontSize: 64, boxShadow: `0 8px 0 ${INK}`}}>{text}</div>
    </div>
  );
};

export const Tags: React.FC<{list: Bag[]; sb: Storyboard}> = ({list, sb}) => (
  <>
    {list.map((t, i) => (
      <Tag key={i} t={t} sb={sb} i={i} />
    ))}
  </>
);

// ---------- cuộn hóa đơn ----------
export const Receipt: React.FC<{r: Bag; sb: Storyboard}> = ({r, sb}) => {
  const f = useCurrentFrame();
  const W = sb.width;
  const H = sb.height;
  const [x, y] = pair(r.from, [0.5, 0.5]);
  const w = num(r.w, 0.07) * W;
  const len = Math.max(0, track(keysOf(r.grow), f)) * H;
  if (len < 2) return null;
  const sway = Math.sin(f / 7) * 1.5;
  return (
    <div style={{position: 'absolute', left: x * W - w / 2, top: y * H, width: w, height: len, zIndex: 15, transformOrigin: '50% 0', transform: `rotate(${sway}deg)`}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `repeating-linear-gradient(180deg, #FFFFFF 0px, #FFFFFF 14px, #C9CED6 14px, #C9CED6 17px, #FFFFFF 17px, #FFFFFF 26px)`,
          borderLeft: `3px solid ${INK}`,
          borderRight: `3px solid ${INK}`,
          clipPath: 'polygon(0 0, 100% 0, 100% 97%, 87% 100%, 75% 97%, 62% 100%, 50% 97%, 37% 100%, 25% 97%, 12% 100%, 0 97%)',
          boxShadow: '4px 6px 10px rgba(0,0,0,0.25)',
        }}
      />
    </div>
  );
};

// ---------- trời tối ----------
export const NightShade: React.FC<{v: unknown}> = ({v}) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(1, track(keysOf(v), f)));
  if (n <= 0.001) return null;
  return <div style={{position: 'absolute', inset: -200, zIndex: 90, pointerEvents: 'none', background: `rgba(14, 22, 64, ${(0.62 * n).toFixed(3)})`}} />;
};
