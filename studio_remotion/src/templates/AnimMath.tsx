import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random} from 'remotion';
import {assetSrc, isAvailable} from '../components';
import {theme} from '../lib/theme';
import type {Storyboard} from '../lib/types';

/**
 * anim_scene — phần thêm `math`: hình toán học dựng bằng mã (thêm 2026-12-16 — con số 142857).
 * Số luôn đúng vì máy vẽ, không để AI vẽ chữ số. Cảnh không khai báo `math` thì không đổi.
 * Mọi mốc khung tính TỪ ĐẦU CẢNH; tọa độ 0–1 theo khung; cỡ chữ `size` = phần chiều cao khung.
 *
 * template_props.math = { bg?, items[] }
 *   bg       "paper" (vở ô ly) | "chalk" (bảng phấn) | "night" (đêm, đốm sáng ấm) | "dark" | không có = giữ ảnh nền của cảnh
 *            dim? 0–1 làm tối ảnh nền (khi không có bg)
 *   items[]  mỗi mục có `type` + `from?` (khung hiện) + `until?` (khung ẩn) + `fade?` [khung, số khung] (mờ dần rồi ẩn)
 *            + `z?` (mặc định 10 + thứ tự; lớp nhân vật `layers` cũng 10 + thứ tự → đặt z < 10 để nằm SAU nhân vật, vd chữ khắc trên vách)
 *     phone  điện thoại máy tính (giao diện tự vẽ, không logo):
 *            at [x,y] tâm · h (phần chiều cao khung, mặc định 0,42) · tilt (độ) · path [[khung,x,y]…] · scale [[khung,s]…]
 *            keys "1÷7=" · press [khung…] (mốc bấm từng phím; không có thì type_from + i·type_step) · result "0,142857142857" · result_at
 *            hl {start, len, at, color} tô một khối chữ số của kết quả · lit [[khung, vị trí]…] sáng từng chữ số (đọc tới đâu sáng tới đó)
 *            colorize (mỗi chữ số một màu cố định) · hand (tay chibi giữ máy + ngón trỏ tay kia bấm phím, tay áo xanh) · glow (máy sáng rực)
 *            dim_keys 0–1 (làm mờ bàn phím khi cận màn hình — phụ đề nằm trên phím)
 *            bare + rect [x,y,w,h] → chỉ vẽ màn hình kết quả vào khung chữ nhật (dán lên điện thoại trong tranh)
 *     digits dãy số: text · at · size · style "stone" (khắc đá phát sáng) | "glow" | "chalk" | "ink" | "plain" | "tile"
 *            stagger (khung giữa hai chữ số) · colorize · hl [{start,len,at,color}] · lit [[khung,vị trí]…] · flicker
 *     stream khối số lặp nối dài ra mép khung: text · prefix (vd "0,", trôi cùng) · at [x,y] (đầu dòng) · size · n · every (khung giữa hai khối) · drift (cuộn trái, phần W/giây)
 *     eq     phép tính: parts [{t, at?, c?, colorize?}] · at · size · style "card" | "plain" | "chalk" | "ink" · max_w (mặc định 0,86 — tự co cho vừa)
 *     ring   vòng sáu chữ số / đèn kéo quân: digits · at · r (phần chiều rộng) · rot [[khung, k]…] (chữ số thứ k đứng trước)
 *            spin [từ, đến, số vòng thêm] quay nhanh · lantern (thân đèn giấy + hình nhân, vòng dẹt phối cảnh) · tilt (độ dẹt, mặc định 0,32)
 *            flip9 [khung…] (thẻ thứ i lật thành 9) · unflip_at · front_glow · colorize · card (cỡ thẻ, phần chiều rộng)
 *     cycle  vòng số dư: nodes ["1","3","2","6","4","5"] · at · r · stagger · run [[khung, vị trí liên tục]…] chấm sáng chạy quanh vòng
 *            start {idx, at, label, dir [dx,dy]} mũi tên vào vòng · outs {at, size, prefix, digits, frames[], colorize, hl_at, style "ink"} chữ số thương hiện theo chấm
 *     chat   khung chat trên điện thoại: at · h · title · bubbles [{text, at, side "l"|"r"}] · typing [từ, đến] (ba chấm nhấp nháy)
 *     stamp  con dấu đỏ: text · at · size · rot
 *     check  dấu ✓ xanh: at · size
 *     lines  các dòng chữ hiện lần lượt (vở, bảng): at [x,y] (góc trái trên) · size · gap · style · lines [{t, at, c?}]
 *            font? (phông riêng, vd chữ Hán "SimSun") · lines[].glow? (màu hào quang quanh chữ) — thêm 2026-12-16 (ep34, cột chữ Hán trong trang sử)
 *     label  hộp chữ nhỏ: text · at · size · color · bg
 *   Thêm 2026-12-17 (can chi năm sinh); cảnh cũ không khai báo thì không đổi:
 *     path   [[khung,x,y]…] cho `digits`, `label` và `eq` (thêm cho eq: ep41): bay theo đường (thay `at`)
 *     tiles  lưới thẻ hai tầng (số trên, chữ dưới): cells [{top, bottom, c?}] · at (tâm lưới) · cols · cw (rộng thẻ, phần W) · ch (cao thẻ, phần W)
 *            gap (phần W) · size (cỡ số, phần H; chữ dưới = 0,5 cỡ số) · stagger (khung giữa hai thẻ khi hiện) · lit [[khung, ô]…] ô sáng từ khung đó
 *            (ô sáng mới nhất phóng to + hào quang) · pick [[khung, ô]…] ô được chọn (viền đỏ, phóng to, giữ tới hết) · dim 0–1 (ô chưa sáng mờ đi)
 *     wheel  vòng con giáp: nodes [{label, img?}] (img = assets/cast/*.png; chưa có ảnh thì chỉ hiện chữ) · at · r (phần W) · node (bán kính ô, phần W)
 *            stagger · run [[khung, vị trí liên tục]…] kim chỉ từ tâm tới ô (tiến/lùi) · hl [[khung, ô]…] ô sáng cố định · glow (màu hào quang ô đang chỉ)
 *     calendar  tờ lịch một tháng (T2 → CN): title · at (tâm) · w (phần W) · first (thứ của ngày 1: 0 = T2 … 6 = CN) · days · size (phần H)
 *            marks [{day, at, ring?, fill?, text?, tc?}] khoanh/tô ô ngày từ khung `at`, `text` = nhãn nhỏ trong ô (vd TẾT)
 *            split {day, at, a {text, color}, b {text, color}} tô hai màu: các ngày trước `day` màu a, từ `day` màu b; dải chú thích dưới lịch
 *   Thêm 2026-12-18 (ep42 — cung điện trí nhớ):
 *     trail  đường đi qua các chỗ quen: pts [[x,y]…] · run [[khung, vị trí liên tục 0…n-1]…] nét sáng chạy tới đâu, chỗ đó sáng số thứ tự
 *            (không có run = vẽ cả đường) · color · w (độ dày, phần W) · stops false (bỏ vòng số) · dot false (bỏ chấm đầu) · ghost false (bỏ nét mờ cả chặng)
 *            đặt z < 10 để đồ vật (layers) nằm trên đường
 *   Thêm 2026-12-21 (ep46 — ôn thi tự hỏi mình):
 *     check  wrong: true → dấu ✗ đỏ (bài thi sai một ý)
 *     bars   cột số liệu mọc từ đáy, số đếm theo: at [x tâm nhóm, y đường đáy] · w (bề ngang cả nhóm, phần W) · h (chiều cao khi bằng max, phần H)
 *            max (mặc định 100) · unit (mặc định "%"; "" = không đơn vị) · decimals · size (cỡ số, phần H) · grow (số khung mọc, mặc định 14)
 *            bar_w (phần ô của mỗi cột, mặc định 0,62) · value_color · label_size (hệ số cỡ nhãn, mặc định 0,55)
 *            bars [{v, c (màu cột), at? (khung bắt đầu mọc, mặc định from), text? (chữ hiện khi mọc xong, vd "4,8 / 7"), label? (nhãn dưới đáy), lc? (màu nền nhãn), vc?}]
 */

type Bag = Record<string, unknown>;
type Key = number[];
type V = {W: number; H: number; f: number};

const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
const pt = (v: unknown, d: [number, number]): [number, number] =>
  Array.isArray(v) && v.length >= 2 ? [num(v[0], d[0]), num(v[1], d[1])] : d;
const keys = (v: unknown, width: number): Key[] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= width && k.every((x) => typeof x === 'number')) as Key[]).sort((a, b) => a[0] - b[0]) : [];
const track = (ks: Key[], f: number, i: number): number => {
  if (!ks.length) return 0;
  if (f <= ks[0][0]) return ks[0][i];
  const last = ks[ks.length - 1];
  if (f >= last[0]) return last[i];
  for (let k = 0; k < ks.length - 1; k++) {
    const a = ks[k];
    const b = ks[k + 1];
    if (f >= a[0] && f <= b[0]) return interpolate(f, [a[0], Math.max(a[0] + 1, b[0])], [a[i], b[i]], {...clamp, easing: Easing.inOut(Easing.cubic)});
  }
  return last[i];
};
/** 0→1 nảy nhẹ khi hiện */
const pop = (f: number, at: number, dur = 7) => interpolate(f, [at, at + dur], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.8))});
const ease = (f: number, a: number, b: number) => interpolate(f, [a, Math.max(a + 1, b)], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});

/** Màu cố định của từng chữ số — cùng một chữ số luôn một màu, nhìn là thấy "vẫn sáu chữ số ấy" */
export const DIGIT: Record<string, string> = {
  '1': '#FF5A5F',
  '4': '#FF9F1C',
  '2': '#FFD23F',
  '8': '#3DDC84',
  '5': '#3FA7FF',
  '7': '#C38BFF',
  '9': '#FFE066',
  '3': '#5FE0D0',
  '6': '#FF8FC8',
  '0': '#FFFFFF',
};
const OUT = '#3A2414'; // viền nâu sẫm của kênh
const SKIN = '#E9B48C';

const visible = (it: Bag, f: number): number => {
  const from = num(it.from, -1e9);
  const until = num(it.until, 1e9);
  if (f < from || f >= until) return 0;
  const fd = Array.isArray(it.fade) ? (it.fade as number[]) : null;
  const fin = it.fade_in === false ? 1 : from > -1e8 ? interpolate(f, [from, from + 5], [0, 1], clamp) : 1;
  if (fd && fd.length >= 2) return fin * interpolate(f, [fd[0], fd[0] + Math.max(1, fd[1])], [1, 0], clamp);
  return fin;
};

/** Một dãy chữ số, có tô khối / sáng từng chữ */
const DigitRow: React.FC<{
  text: string;
  size: number;
  f: number;
  style: string;
  colorize?: boolean;
  hl?: Bag[];
  lit?: Key[];
  stagger?: number;
  from?: number;
  flickerSeed?: string;
  fadeTail?: boolean;
}> = ({text, size, f, style, colorize, hl = [], lit = [], stagger = 0, from = 0, flickerSeed, fadeTail}) => {
  const chars = [...text];
  const litIdx = new Set(lit.filter((k) => f >= k[0]).map((k) => k[1]));
  const lastLit = lit.filter((k) => f >= k[0]).at(-1);
  const base: React.CSSProperties = {fontFamily: theme.font, fontWeight: 800, fontSize: size, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', whiteSpace: 'pre'};
  const color =
    style === 'stone' ? '#FFE3A0' : style === 'chalk' ? '#F3F3EA' : style === 'ink' ? '#1F3A93' : style === 'dark' ? '#1B1F27' : '#FFFFFF';
  const shadow =
    style === 'stone'
      ? `0 0 ${size * 0.25}px #FF9A2E, 0 0 ${size * 0.6}px rgba(255,140,40,0.7), 0 ${size * 0.04}px 0 #5A3410`
      : style === 'glow'
        ? `0 0 ${size * 0.25}px rgba(140,210,255,0.9), 0 0 ${size * 0.6}px rgba(80,170,255,0.6)`
        : style === 'chalk'
          ? `0 0 ${size * 0.05}px rgba(255,255,255,0.6)`
          : style === 'ink' || style === 'dark'
            ? 'none'
            : `0 ${size * 0.05}px ${size * 0.12}px rgba(0,0,0,0.55)`;
  const flick = flickerSeed ? 0.86 + 0.14 * random(`${flickerSeed}-${Math.floor(f / 2)}`) : 1;
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: style === 'tile' ? size * 0.12 : 0, opacity: flick}}>
      {chars.map((c, i) => {
        const p = stagger ? pop(f, from + i * stagger, 6) : 1;
        const inHl = hl.find((h) => f >= num(h.at, 0) && i >= num(h.start, 0) && i < num(h.start, 0) + num(h.len, 0));
        const isLit = litIdx.has(i);
        const isDigit = /\d/.test(c);
        const dc = colorize && isDigit ? DIGIT[c] : color;
        const tail = fadeTail ? interpolate(i, [chars.length - 3, chars.length - 1], [1, 0.15], clamp) : 1;
        const boost = isLit ? (lastLit && lastLit[1] === i ? interpolate(f, [lastLit[0], lastLit[0] + 6], [1.35, 1.12], clamp) : 1.12) : 1;
        if (style === 'tile') {
          return (
            <div
              key={i}
              style={{
                ...base,
                width: size * 0.82,
                height: size * 1.05,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: size * 0.16,
                background: '#FFFDF6',
                border: `${size * 0.05}px solid ${OUT}`,
                color: colorize && isDigit ? DIGIT[c] : '#1B1F27',
                WebkitTextStroke: colorize && isDigit ? `${size * 0.02}px ${OUT}` : undefined,
                boxShadow: `0 ${size * 0.08}px 0 ${OUT}`,
                transform: `scale(${p * boost})`,
                opacity: p > 0 ? 1 : 0,
              }}
            >
              {c}
            </div>
          );
        }
        return (
          <span
            key={i}
            style={{
              ...base,
              display: 'inline-block',
              color: isLit || inHl ? (colorize && isDigit ? DIGIT[c] : style === 'ink' ? '#C62828' : '#FFF6C8') : dc,
              textShadow: isLit ? `0 0 ${size * 0.3}px ${colorize && isDigit ? DIGIT[c] : '#FFD54A'}, ${shadow}` : shadow,
              background: inHl ? str(inHl.color, 'rgba(255,214,74,0.32)') : undefined,
              borderRadius: inHl ? size * 0.12 : undefined,
              padding: inHl ? `0 ${size * 0.02}px` : undefined,
              transform: `scale(${p * boost})`,
              opacity: tail * (p > 0 ? 1 : 0),
            }}
          >
            {c}
          </span>
        );
      })}
    </div>
  );
};

/** Lớp đặt tâm tại (x,y) */
const At: React.FC<{x: number; y: number; o?: number; s?: number; r?: number; z?: number; children: React.ReactNode}> = ({x, y, o = 1, s = 1, r = 0, z, children}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${s}) rotate(${r}deg)`, opacity: o, zIndex: z}}>{children}</div>
);

// ───────────────────────────── điện thoại máy tính ─────────────────────────────
const PAD = [
  ['C', '±', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', ',', '='],
];
const keyPos = (k: string): [number, number] | null => {
  for (let r = 0; r < PAD.length; r++) {
    const row = PAD[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === k) return r === 4 ? [c === 0 ? 0.5 : c + 1, r] : [c, r];
    }
  }
  return null;
};

const ResultScreen: React.FC<{it: Bag; f: number; w: number; h: number; expr: string; showRes: boolean; typed: string}> = ({it, f, w, h, expr, showRes, typed}) => {
  const result = str(it.result, '0,142857142857');
  const big = showRes ? result : typed || '0';
  // chữ số đậm 800 rộng ~0,62 em; chừa lề hai bên + phần tô sáng → không bao giờ tràn mép màn hình
  const size = Math.min(h * 0.42, (w * 0.84) / (Math.max(4, [...big].length) * 0.66));
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'flex-end', padding: `${h * 0.08}px ${w * 0.05}px`}}>
      <div style={{fontFamily: theme.font, fontWeight: 600, fontSize: size * 0.45, color: '#8E99AA', height: size * 0.55, whiteSpace: 'pre'}}>{showRes ? expr : ''}</div>
      {showRes ? (
        <DigitRow
          text={result}
          size={size}
          f={f}
          style="plain"
          colorize={it.colorize === true}
          hl={isBag(it.hl) ? [it.hl] : []}
          lit={keys(it.lit, 2)}
          fadeTail
        />
      ) : (
        <div style={{fontFamily: theme.font, fontWeight: 600, fontSize: size, color: '#FFFFFF', lineHeight: 1.1, whiteSpace: 'pre'}}>{big}</div>
      )}
    </div>
  );
};

const Phone: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const path = keys(it.path, 3);
  const [x0, y0] = pt(it.at, [0.5, 0.45]);
  const cx = (path.length ? track(path, f, 1) : x0) * W;
  const cy = (path.length ? track(path, f, 2) : y0) * H;
  const sc = keys(it.scale, 2);
  const s = sc.length ? track(sc, f, 1) : 1;
  const h = num(it.h, 0.42) * H;
  const w = h * 0.5;
  const ks = [...str(it.keys, '1÷7=')];
  const typeFrom = num(it.type_from, 0);
  const step = num(it.type_step, 6);
  const press = Array.isArray(it.press) && it.press.length === ks.length ? (it.press as number[]) : ks.map((_, i) => typeFrom + i * step);
  const typed = ks
    .filter((k, i) => f >= press[i] && k !== '=')
    .join('')
    .replace(/([÷×−+])/g, ' $1 ');
  const expr = ks.filter((k) => k !== '=').join('').replace(/([÷×−+])/g, ' $1 ');
  const resAt = num(it.result_at, press[press.length - 1] + 2);
  const showRes = f >= resAt;
  const sw = w * 0.9;
  const sh = h * 0.93;
  const dispH = sh * 0.34;
  const padTop = sh * 0.4;
  const kw = sw / 4;
  const kh = (sh - padTop - sh * 0.04) / 5;
  const glow = it.glow === true;

  // ngón cái: chạy tới phím sắp bấm (hoặc phím vừa bấm), nhấn xuống đúng mốc
  let next = press.findIndex((p) => p > f);
  if (next < 0) next = press.length - 1;
  const prev = Math.max(0, next - 1);
  const kp = (i: number): [number, number] => {
    const q = keyPos(ks[i] === '/' ? '÷' : ks[i]) ?? [3, 4];
    return [(q[0] + 0.5) * kw - sw / 2, padTop + (q[1] + 0.5) * kh - sh / 2];
  };
  const a = kp(prev);
  const b = kp(next);
  const tMove = press.length > 1 && next > 0 ? ease(f, press[prev] + 1, press[next] - 1) : 1;
  const tip = [a[0] + (b[0] - a[0]) * tMove, a[1] + (b[1] - a[1]) * tMove];
  const pressing = press.some((p) => f >= p - 1 && f <= p + 2);

  if (it.bare === true) {
    const rc = Array.isArray(it.rect) ? (it.rect as number[]) : [0.4, 0.4, 0.2, 0.1];
    return (
      <div style={{position: 'absolute', left: rc[0] * W, top: rc[1] * H, width: rc[2] * W, height: rc[3] * H, background: '#0F141B', borderRadius: rc[2] * W * 0.08, overflow: 'hidden'}}>
        <ResultScreen it={it} f={f} w={rc[2] * W} h={rc[3] * H} expr={expr} showRes={showRes} typed={typed} />
      </div>
    );
  }

  return (
    <At x={cx} y={cy} s={s} r={num(it.tilt, 0)}>
      <div style={{position: 'relative', width: w, height: h}}>
        {it.hand === true && (
          // bàn tay giữ máy: lòng bàn tay sau lưng máy (lộ ra hai bên mép dưới)
          <svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <ellipse cx={w * 0.5} cy={h * 0.8} rx={w * 0.6} ry={h * 0.17} fill={SKIN} stroke={OUT} strokeWidth={w * 0.022} />
          </svg>
        )}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: w * 0.13,
            background: 'linear-gradient(160deg,#3A4352,#1A1F29)',
            border: `${w * 0.022}px solid ${OUT}`,
            boxShadow: glow ? `0 0 ${w * 0.5}px rgba(150,210,255,0.55), 0 ${w * 0.04}px ${w * 0.1}px rgba(0,0,0,0.5)` : `0 ${w * 0.04}px ${w * 0.1}px rgba(0,0,0,0.5)`,
          }}
        />
        <div style={{position: 'absolute', left: (w - sw) / 2, top: (h - sh) / 2, width: sw, height: sh, borderRadius: w * 0.09, background: '#0E1218', overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, top: sh * 0.04, width: sw, height: dispH}}>
            <ResultScreen it={it} f={f} w={sw} h={dispH} expr={expr} showRes={showRes} typed={typed} />
          </div>
          {PAD.map((row, r) =>
            row.map((k, c) => {
              const wide = r === 4 && c === 0;
              const col = r === 4 ? (c === 0 ? 0 : c + 1) : c;
              const idx = ks.findIndex((q, i) => q === k && f >= press[i] - 1 && f <= press[i] + 4);
              const lit = idx >= 0;
              const op = c === 3 || k === '=';
              const top = r === 0 && c < 3;
              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    position: 'absolute',
                    left: col * kw + kw * 0.07,
                    top: padTop + r * kh + kh * 0.07,
                    width: (wide ? 2 : 1) * kw - kw * 0.14,
                    height: kh - kh * 0.14,
                    borderRadius: kh,
                    background: lit ? (op ? '#FFD08A' : '#8A94A6') : op ? '#FF9F0A' : top ? '#A5A5A5' : '#333A45',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: wide ? 'flex-start' : 'center',
                    paddingLeft: wide ? kw * 0.36 : 0,
                    fontFamily: theme.font,
                    fontWeight: 600,
                    fontSize: kh * 0.42,
                    color: top ? '#111' : '#FFF',
                    transform: `scale(${lit ? 0.92 : 1})`,
                    opacity: num(it.dim_keys, 1),
                  }}
                >
                  {k}
                </div>
              );
            }),
          )}
        </div>
        {it.hand === true && (
          <svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            {(() => {
              // ngón tay chibi giữ máy ở mép trái (trước thân máy)
              const ow = w * 0.022;
              const fingers = [0.62, 0.7, 0.78].map((yy) => (
                <rect key={yy} x={-w * 0.07} y={h * yy} width={w * 0.15} height={h * 0.07} rx={h * 0.035} fill={SKIN} stroke={OUT} strokeWidth={ow} />
              ));
              // bàn tay kia: ngón trỏ chỉ vào phím, cổ tay + tay áo xanh (không lẫn với phụ đề chữ trắng) đi ra góc dưới phải
              const tx = w / 2 + tip[0];
              const ty = h / 2 + tip[1] + (pressing ? kh * 0.05 : -kh * 0.04);
              const d = [0.42, 0.91];
              const at = (k: number): [number, number] => [tx + d[0] * k * w, ty + d[1] * k * w];
              const F = at(0.3);
              const P = at(0.42);
              const C0 = at(0.6);
              const C1 = at(3);
              const seg = (a: [number, number], b: [number, number], wd: number, fill: string, key: string) => [
                <line key={`${key}o`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={OUT} strokeWidth={wd + ow * 2} strokeLinecap="round" />,
                <line key={`${key}f`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={fill} strokeWidth={wd} strokeLinecap="round" />,
              ];
              return (
                <g>
                  {fingers}
                  {seg(C0, C1, w * 0.34, '#3F6FC4', 'sl')}
                  {seg(P, C0, w * 0.22, SKIN, 'wr')}
                  <circle cx={P[0]} cy={P[1]} r={w * 0.17 + ow} fill={OUT} />
                  <circle cx={P[0]} cy={P[1]} r={w * 0.17} fill={SKIN} />
                  <circle cx={P[0] - w * 0.16} cy={P[1] + w * 0.02} r={w * 0.065} fill={SKIN} stroke={OUT} strokeWidth={ow} />
                  {seg([tx, ty], F, w * 0.12, SKIN, 'fi')}
                  <path d={`M ${P[0] + w * 0.02} ${P[1] - w * 0.06} q ${w * 0.08} ${w * 0.02} ${w * 0.1} ${w * 0.1}`} fill="none" stroke={OUT} strokeWidth={ow * 0.8} strokeLinecap="round" />
                  <ellipse cx={tx + w * 0.01} cy={ty + w * 0.025} rx={w * 0.03} ry={w * 0.022} fill="#F6D3B8" />
                  {pressing && <circle cx={tx} cy={ty} r={w * 0.13} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={w * 0.012} />}
                </g>
              );
            })()}
          </svg>
        )}
      </div>
    </At>
  );
};

// ───────────────────────────── đèn kéo quân / vòng số ─────────────────────────────
const Figure: React.FC<{size: number; digit: string; colorize: boolean; flip: number; nine: boolean; lit: boolean}> = ({size, digit, colorize, flip, nine, lit}) => {
  const d = nine ? '9' : digit;
  const c = colorize ? DIGIT[d] ?? '#1B1F27' : '#1B1F27';
  return (
    <div style={{position: 'relative', width: size, height: size * 1.55, transform: `scaleX(${flip})`}}>
      {/* hình nhân giấy (bóng đen) giơ tấm thẻ số */}
      <svg width={size} height={size * 1.55} style={{position: 'absolute', left: 0, top: 0}}>
        <circle cx={size * 0.5} cy={size * 0.95} r={size * 0.16} fill="#2B160B" />
        <path d={`M ${size * 0.28} ${size * 1.55} L ${size * 0.38} ${size * 1.1} L ${size * 0.62} ${size * 1.1} L ${size * 0.72} ${size * 1.55} Z`} fill="#2B160B" />
        <line x1={size * 0.36} y1={size * 1.15} x2={size * 0.22} y2={size * 0.78} stroke="#2B160B" strokeWidth={size * 0.07} strokeLinecap="round" />
        <line x1={size * 0.64} y1={size * 1.15} x2={size * 0.78} y2={size * 0.78} stroke="#2B160B" strokeWidth={size * 0.07} strokeLinecap="round" />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: size * 0.08,
          top: 0,
          width: size * 0.84,
          height: size * 0.8,
          borderRadius: size * 0.1,
          background: nine ? '#FFF4C2' : '#FFFDF6',
          border: `${size * 0.05}px solid ${OUT}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: theme.font,
          fontWeight: 800,
          fontSize: size * 0.66,
          color: c,
          WebkitTextStroke: colorize ? `${size * 0.025}px ${OUT}` : undefined,
          boxShadow: lit || nine ? `0 0 ${size * 0.35}px ${nine ? '#FFE066' : '#FFF3B0'}` : 'none',
        }}
      >
        {d}
      </div>
    </div>
  );
};

const Ring: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const digits = [...str(it.digits, '142857')];
  const n = digits.length;
  const [cx, cy] = pt(it.at, [0.5, 0.42]);
  const r = num(it.r, 0.28) * W;
  const lantern = it.lantern === true;
  const tilt = num(it.tilt, lantern ? 0.32 : 1);
  const rot = keys(it.rot, 2);
  let k = rot.length ? track(rot, f, 1) : 0;
  const spin = Array.isArray(it.spin) ? (it.spin as number[]) : null;
  if (spin && spin.length >= 3) {
    const p = interpolate(f, [spin[0], Math.max(spin[0] + 1, spin[1])], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
    k += p * spin[2] * n;
  }
  const flip9 = Array.isArray(it.flip9) ? (it.flip9 as number[]) : [];
  const unflip = num(it.unflip_at, 1e9);
  const card = num(it.card, lantern ? 0.13 : 0.15) * W;
  const colorize = it.colorize !== false;
  const items = digits.map((d, i) => {
    const phi = ((i - k) / n) * Math.PI * 2;
    const depth = Math.cos(phi);
    const x = cx * W + r * Math.sin(phi);
    const y = lantern ? cy * H + r * tilt * Math.cos(phi) : cy * H - r * Math.cos(phi);
    const s = lantern ? 0.62 + 0.38 * ((depth + 1) / 2) : 1;
    const fl = flip9[i];
    let flip = 1;
    let nine = false;
    if (fl !== undefined && f < unflip) {
      flip = f < fl ? 1 : f < fl + 4 ? interpolate(f, [fl, fl + 4], [1, 0.05], clamp) : interpolate(f, [fl + 4, fl + 8], [0.05, 1], clamp);
      nine = f >= fl + 4;
    } else if (fl !== undefined && f >= unflip) {
      flip = f < unflip + 4 ? interpolate(f, [unflip, unflip + 4], [1, 0.05], clamp) : interpolate(f, [unflip + 4, unflip + 8], [0.05, 1], clamp);
      nine = f < unflip + 4;
    }
    return {d, i, x, y, s, depth, flip, nine};
  });
  const front = items.reduce((a, b) => (b.depth > a.depth ? b : a), items[0]);
  const spinning = spin ? f > spin[0] && f < spin[1] : false;
  const blur = spinning ? interpolate(f, [spin![0], spin![1]], [0, 4], clamp) : 0;
  const renderCard = (q: (typeof items)[number]) => (
    <At key={q.i} x={q.x} y={q.y} s={q.s} z={Math.round(q.depth * 100) + 200} o={lantern ? 0.45 + 0.55 * ((q.depth + 1) / 2) : 1}>
      <div style={{filter: blur ? `blur(${blur}px)` : undefined}}>
        {lantern ? (
          <Figure size={card} digit={q.d} colorize={colorize} flip={q.flip} nine={q.nine} lit={it.front_glow === true && q === front} />
        ) : (
          <div
            style={{
              width: card,
              height: card * 1.2,
              borderRadius: card * 0.18,
              background: q.nine ? '#FFF4C2' : '#FFFDF6',
              border: `${card * 0.05}px solid ${OUT}`,
              boxShadow: `0 ${card * 0.08}px 0 ${OUT}${it.front_glow === true && q === front ? `, 0 0 ${card * 0.5}px #FFE066` : ''}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: theme.font,
              fontWeight: 800,
              fontSize: card * 0.78,
              color: colorize ? DIGIT[q.nine ? '9' : q.d] : '#1B1F27',
              WebkitTextStroke: colorize ? `${card * 0.025}px ${OUT}` : undefined,
              transform: `scaleX(${q.flip})`,
            }}
          >
            {q.nine ? '9' : q.d}
          </div>
        )}
      </div>
    </At>
  );
  const lw = r * 2.5;
  const lh = r * 2.2;
  const lx = cx * W;
  const ly = cy * H - r * 0.25;
  const candle = 0.85 + 0.15 * random(`ring-${Math.floor(f / 3)}`);
  return (
    <AbsoluteFill>
      {lantern && (
        <>
          {/* nửa sau vòng hình nhân (sau tấm giấy) */}
          {items.filter((q) => q.depth < 0).map(renderCard)}
          <div
            style={{
              position: 'absolute',
              left: lx - lw / 2,
              top: ly - lh / 2,
              width: lw,
              height: lh,
              borderRadius: `${lw * 0.12}px / ${lh * 0.08}px`,
              background: `radial-gradient(ellipse at 50% 55%, rgba(255,226,140,${0.55 * candle}) 0%, rgba(255,150,60,0.35) 45%, rgba(200,40,30,0.32) 100%)`,
              border: `${W * 0.006}px solid rgba(120,30,20,0.9)`,
              boxShadow: `0 0 ${W * 0.12}px rgba(255,170,70,${0.55 * candle})`,
              zIndex: 150,
            }}
          >
            {[0.17, 0.34, 0.5, 0.66, 0.83].map((p) => (
              <div key={p} style={{position: 'absolute', left: `${p * 100}%`, top: 0, bottom: 0, width: W * 0.004, background: 'rgba(120,30,20,0.35)'}} />
            ))}
          </div>
          {/* nắp trên, nắp dưới, tua */}
          <div style={{position: 'absolute', left: lx - lw * 0.56, top: ly - lh / 2 - W * 0.05, width: lw * 1.12, height: W * 0.07, borderRadius: W * 0.02, background: 'linear-gradient(#D63A2C,#8E1C14)', border: `${W * 0.005}px solid ${OUT}`, zIndex: 400}} />
          <div style={{position: 'absolute', left: lx - lw * 0.56, top: ly + lh / 2 - W * 0.02, width: lw * 1.12, height: W * 0.07, borderRadius: W * 0.02, background: 'linear-gradient(#D63A2C,#8E1C14)', border: `${W * 0.005}px solid ${OUT}`, zIndex: 400}} />
          <div style={{position: 'absolute', left: lx - W * 0.004, top: ly - lh / 2 - W * 0.2, width: W * 0.008, height: W * 0.15, background: OUT, zIndex: 400}} />
          {[-0.3, 0, 0.3].map((p) => (
            <div key={p} style={{position: 'absolute', left: lx + p * lw - W * 0.012, top: ly + lh / 2 + W * 0.05, width: W * 0.024, height: W * 0.11, borderRadius: W * 0.012, background: 'linear-gradient(#FFD23F,#E07B00)', zIndex: 400}} />
          ))}
          {items.filter((q) => q.depth >= 0).map(renderCard)}
        </>
      )}
      {!lantern && items.map(renderCard)}
    </AbsoluteFill>
  );
};

// ───────────────────────────── vòng số dư ─────────────────────────────
const Cycle: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const nodes = Array.isArray(it.nodes) ? (it.nodes as unknown[]).map(String) : ['1', '3', '2', '6', '4', '5'];
  const n = nodes.length;
  const [cx, cy] = pt(it.at, [0.5, 0.4]);
  const r = num(it.r, 0.27) * W;
  const from = num(it.from, 0);
  const stagger = num(it.stagger, 4);
  const run = keys(it.run, 2);
  const pos = run.length && f >= run[0][0] ? track(run, f, 1) : null;
  const nr = W * 0.07;
  const P = (q: number): [number, number] => {
    const a = (q / n) * Math.PI * 2;
    return [cx * W + r * Math.sin(a), cy * H - r * Math.cos(a)];
  };
  const cur = pos === null ? -1 : ((Math.round(pos) % n) + n) % n;
  const st = isBag(it.start) ? it.start : null;
  const outs = isBag(it.outs) ? it.outs : null;
  return (
    <AbsoluteFill>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        <defs>
          <marker id="cyc-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="#FFD54A" />
          </marker>
        </defs>
        {nodes.map((_, i) => {
          const t = ease(f, from + i * stagger + 3, from + i * stagger + 10);
          if (t <= 0) return null;
          const a0 = ((i + 0.22) / n) * Math.PI * 2;
          const a1 = ((i + 0.22 + 0.56 * t) / n) * Math.PI * 2;
          const p0 = [cx * W + r * Math.sin(a0), cy * H - r * Math.cos(a0)];
          const p1 = [cx * W + r * Math.sin(a1), cy * H - r * Math.cos(a1)];
          return <path key={i} d={`M ${p0[0]} ${p0[1]} A ${r} ${r} 0 0 1 ${p1[0]} ${p1[1]}`} fill="none" stroke="rgba(255,213,74,0.85)" strokeWidth={W * 0.008} markerEnd={t > 0.95 ? 'url(#cyc-arrow)' : undefined} />;
        })}
        {pos !== null &&
          (() => {
            const trail = Array.from({length: 10}, (_, j) => pos - j * 0.04);
            return trail.map((q, j) => {
              const [x, y] = P(q);
              return <circle key={j} cx={x} cy={y} r={W * 0.022 * (1 - j / 12)} fill="#FFFFFF" opacity={(1 - j / 10) * 0.9} />;
            });
          })()}
      </svg>
      {nodes.map((d, i) => {
        const p = pop(f, from + i * stagger, 7);
        const [x, y] = P(i);
        const on = i === cur;
        return (
          <At key={i} x={x} y={y} s={p * (on ? 1.18 : 1)} o={p > 0 ? 1 : 0}>
            <div
              style={{
                width: nr * 2,
                height: nr * 2,
                borderRadius: nr,
                background: on ? '#FFF4C2' : '#FFFDF6',
                border: `${W * 0.007}px solid ${OUT}`,
                boxShadow: on ? `0 0 ${W * 0.05}px #FFE066` : `0 ${W * 0.008}px 0 ${OUT}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: theme.font,
                fontWeight: 800,
                fontSize: nr * 1.2,
                color: DIGIT[d] ?? '#1B1F27',
                WebkitTextStroke: `${W * 0.002}px ${OUT}`,
              }}
            >
              {d}
            </div>
          </At>
        );
      })}
      {st &&
        f >= num(st.at, 0) &&
        (() => {
          const i = num(st.idx, 0);
          const [x, y] = P(i);
          const a = (i / n) * Math.PI * 2;
          // dir [dx, dy] (phần chiều rộng khung): hướng mũi tên đi vào số dư — mặc định hướng ra ngoài theo bán kính
          const dir = Array.isArray(st.dir) ? (st.dir as number[]) : null;
          const ox = dir ? num(dir[0], 0) * W : Math.sin(a) * W * 0.2;
          const oy = dir ? num(dir[1], 0.18) * W : -Math.cos(a) * W * 0.2;
          const lx = x + ox * 1.35;
          const ly = y + oy * 1.35;
          const t = ease(f, num(st.at, 0), num(st.at, 0) + 8);
          const k = 0.62;
          return (
            <>
              <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
                <line x1={x + ox} y1={y + oy} x2={x + ox + (-ox * k) * t} y2={y + oy + (-oy * k) * t} stroke="#FF5A5F" strokeWidth={W * 0.012} strokeLinecap="round" markerEnd="url(#cyc-arrow)" />
              </svg>
              <At x={lx} y={ly} s={pop(f, num(st.at, 0), 7)}>
                <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: W * 0.06, color: '#FFFFFF', background: '#D8392C', border: `${W * 0.005}px solid ${OUT}`, borderRadius: W * 0.02, padding: `${W * 0.004}px ${W * 0.025}px`, whiteSpace: 'pre'}}>
                  {str(st.label, '')}
                </div>
              </At>
            </>
          );
        })()}
      {outs &&
        (() => {
          const [ox, oy] = pt(outs.at, [0.5, 0.68]);
          const size = num(outs.size, 0.06) * H;
          const ds = [...str(outs.digits, '')];
          const frames = Array.isArray(outs.frames) ? (outs.frames as number[]) : [];
          const shown = ds.filter((_, i) => f >= (frames[i] ?? 0)).join('');
          const hlAt = num(outs.hl_at, 1e9);
          const ink = outs.style === 'ink'; // mực xanh trên nền vở (chữ trắng không đọc được trên giấy)
          return (
            <At x={ox * W} y={oy * H}>
              <div style={{display: 'flex', alignItems: 'center', fontFamily: theme.font, fontWeight: 800, fontSize: size, color: ink ? '#1F3A93' : '#FFFFFF', textShadow: ink ? undefined : `0 ${size * 0.05}px ${size * 0.1}px rgba(0,0,0,0.6)`, whiteSpace: 'pre'}}>
                <span>{str(outs.prefix, '0,')}</span>
                <span style={{background: f >= hlAt ? 'rgba(255,214,74,0.3)' : undefined, borderRadius: size * 0.14, padding: `0 ${size * 0.04}px`, outline: f >= hlAt ? `${size * 0.05}px solid ${ink ? '#E0A800' : '#FFD54A'}` : undefined}}>
                  <DigitRow text={shown || ' '} size={size} f={f} style={ink ? 'dark' : 'plain'} colorize={outs.colorize !== false} />
                </span>
                {f >= hlAt && <span style={{color: ink ? '#C62828' : '#FFD54A'}}>{str(outs.tail, '…')}</span>}
              </div>
            </At>
          );
        })()}
    </AbsoluteFill>
  );
};

// ───────────────────────────── khung chat ─────────────────────────────
const Chat: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [cx, cy] = pt(it.at, [0.5, 0.4]);
  const h = num(it.h, 0.56) * H;
  const w = h * 0.52;
  const bubbles = (Array.isArray(it.bubbles) ? (it.bubbles as unknown[]) : []).filter(isBag);
  const shown = bubbles.filter((b) => f >= num(b.at, 0));
  const typing = Array.isArray(it.typing) ? (it.typing as number[]) : null;
  const isTyping = typing ? f >= typing[0] && f < typing[1] : false;
  const fs = w * 0.07;
  const items = [...shown.map((b) => ({b, typing: false})), ...(isTyping ? [{b: {side: 'l'} as Bag, typing: true}] : [])];
  const maxShow = 5;
  const vis = items.slice(-maxShow);
  return (
    <At x={cx * W} y={cy * H}>
      <div style={{position: 'relative', width: w, height: h, borderRadius: w * 0.13, background: 'linear-gradient(160deg,#3A4352,#1A1F29)', border: `${w * 0.022}px solid ${OUT}`, boxShadow: `0 ${w * 0.04}px ${w * 0.1}px rgba(0,0,0,0.5)`}}>
        <div style={{position: 'absolute', inset: w * 0.045, borderRadius: w * 0.09, background: '#EEF1F6', overflow: 'hidden'}}>
          <div style={{height: h * 0.1, background: '#FFFFFF', borderBottom: '2px solid #D9DEE6', display: 'flex', alignItems: 'center', gap: w * 0.04, padding: `0 ${w * 0.05}px`}}>
            <div style={{width: h * 0.06, height: h * 0.06, borderRadius: h * 0.03, background: '#9BB4D6'}} />
            <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: fs * 0.95, color: '#1B1F27'}}>{str(it.title, 'Nhóm chat')}</div>
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, bottom: h * 0.04, display: 'flex', flexDirection: 'column', gap: h * 0.02, padding: `0 ${w * 0.05}px`}}>
            {vis.map(({b, typing: ty}, i) => {
              const left = str(b.side, 'l') !== 'r';
              const p = ty ? 1 : pop(f, num(b.at, 0), 7);
              return (
                <div key={i} style={{alignSelf: left ? 'flex-start' : 'flex-end', transform: `scale(${p})`, transformOrigin: left ? 'left bottom' : 'right bottom'}}>
                  <div
                    style={{
                      maxWidth: w * 0.74,
                      background: left ? '#FFFFFF' : '#3B82F6',
                      color: left ? '#1B1F27' : '#FFFFFF',
                      fontFamily: theme.font,
                      fontWeight: 600,
                      fontSize: fs,
                      lineHeight: 1.3,
                      padding: `${fs * 0.45}px ${fs * 0.7}px`,
                      borderRadius: fs * 0.9,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                    }}
                  >
                    {ty ? (
                      <div style={{display: 'flex', gap: fs * 0.3, padding: `${fs * 0.2}px 0`}}>
                        {[0, 1, 2].map((d) => (
                          <div key={d} style={{width: fs * 0.4, height: fs * 0.4, borderRadius: fs, background: '#8E99AA', opacity: 0.35 + 0.65 * Math.abs(Math.sin(((f + d * 5) / 9) * Math.PI))}} />
                        ))}
                      </div>
                    ) : (
                      str(b.text, '')
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </At>
  );
};

// ───────────────────────────── phép tính, dòng chữ, con dấu ─────────────────────────────
const Eq: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const ep = keys(it.path, 3);
  const [cx, cy] = ep.length ? [track(ep, f, 1), track(ep, f, 2)] : pt(it.at, [0.5, 0.3]);
  const style = str(it.style, 'card');
  const parts = (Array.isArray(it.parts) ? (it.parts as unknown[]) : []).filter(isBag);
  const card = style === 'card';
  // tự co cho vừa max_w (phần khung): chữ đậm ~0,58 em/ký tự (đo trên ảnh kiểm), thẻ thêm ~0,85 em lề + viền
  const chars = parts.reduce((n, p) => n + [...str(p.t, '')].length, 0);
  const size0 = num(it.size, 0.055) * H;
  const est = size0 * (chars * 0.58 + (card ? 0.85 : 0));
  const size = Math.min(size0, (size0 * num(it.max_w, 0.86) * W) / Math.max(1, est));
  const fg = style === 'ink' ? '#1F3A93' : style === 'chalk' ? '#F3F3EA' : card ? '#1B1F27' : '#FFFFFF';
  return (
    <At x={cx * W} y={cy * H}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          whiteSpace: 'pre',
          fontFamily: theme.font,
          fontWeight: 800,
          fontSize: size,
          lineHeight: 1.15,
          color: fg,
          background: card ? '#FFFDF6' : undefined,
          border: card ? `${size * 0.07}px solid ${OUT}` : undefined,
          boxShadow: card ? `0 ${size * 0.1}px 0 ${OUT}` : style === 'plain' ? undefined : undefined,
          textShadow: style === 'plain' ? `0 ${size * 0.05}px ${size * 0.12}px rgba(0,0,0,0.6)` : style === 'chalk' ? `0 0 ${size * 0.05}px rgba(255,255,255,0.5)` : undefined,
          borderRadius: card ? size * 0.25 : undefined,
          padding: card ? `${size * 0.12}px ${size * 0.35}px` : undefined,
        }}
      >
        {parts.map((p, i) => {
          const at = num(p.at, -1e9);
          if (f < at) return <span key={i} style={{opacity: 0}}>{str(p.t, '')}</span>;
          const s = at > -1e8 ? pop(f, at, 7) : 1;
          const t = str(p.t, '');
          const c = str(p.c, '');
          return (
            <span key={i} style={{display: 'inline-block', transform: `scale(${s})`, color: c || undefined}}>
              {p.colorize === true ? (
                <DigitRow text={t} size={size} f={f} style={card || style === 'ink' ? 'dark' : style === 'chalk' ? 'chalk' : 'plain'} colorize />
              ) : (
                t
              )}
            </span>
          );
        })}
      </div>
    </At>
  );
};

const Lines: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [x, y] = pt(it.at, [0.1, 0.2]);
  const size = num(it.size, 0.04) * H;
  const gap = num(it.gap, 1.35) * size;
  const style = str(it.style, 'ink');
  const lines = (Array.isArray(it.lines) ? (it.lines as unknown[]) : []).filter(isBag);
  const fg = style === 'ink' ? '#1F3A93' : style === 'chalk' ? '#F3F3EA' : '#FFFFFF';
  return (
    <div style={{position: 'absolute', left: x * W, top: y * H}}>
      {lines.map((l, i) => {
        const at = num(l.at, 0);
        const p = interpolate(f, [at, at + 6], [0, 1], clamp);
        return (
          <div key={i} style={{position: 'absolute', top: i * gap, left: 0, whiteSpace: 'pre', fontFamily: str(it.font, theme.font), fontWeight: 800, fontSize: size, color: str(l.c, fg), textShadow: typeof l.glow === 'string' ? `0 0 ${size * 0.25}px ${l.glow}, 0 0 ${size * 0.6}px ${l.glow}` : undefined, opacity: p, transform: `translateX(${(1 - p) * -size}px)`, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`}}>
            {str(l.t, '')}
          </div>
        );
      })}
    </div>
  );
};

const Stamp: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [x, y] = pt(it.at, [0.75, 0.2]);
  const size = num(it.size, 0.035) * H;
  const from = num(it.from, 0);
  const s = interpolate(f, [from, from + 5], [1.7, 1], {...clamp, easing: Easing.out(Easing.quad)});
  const color = str(it.color, '#D8392C');
  return (
    <At x={x * W} y={y * H} s={s} r={num(it.rot, -10)}>
      <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: size, letterSpacing: size * 0.06, color, border: `${size * 0.12}px solid ${color}`, outline: `${size * 0.05}px solid ${color}`, outlineOffset: size * 0.1, borderRadius: size * 0.2, padding: `${size * 0.05}px ${size * 0.35}px`, background: 'rgba(255,250,240,0.82)', whiteSpace: 'pre'}}>
        {str(it.text, 'LỜI ĐỒN')}
      </div>
    </At>
  );
};

const Check: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [x, y] = pt(it.at, [0.5, 0.5]);
  const size = num(it.size, 0.12) * W;
  const from = num(it.from, 0);
  const t = ease(f, from + 2, from + 10);
  const wrong = it.wrong === true;
  const line = {fill: 'none', stroke: '#FFFFFF', strokeWidth: size * 0.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1, strokeDasharray: 1};
  return (
    <At x={x * W} y={y * H} s={pop(f, from, 7)}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={size * 0.46} fill={wrong ? '#D8392C' : '#2FB86B'} stroke={OUT} strokeWidth={size * 0.05} />
        {wrong ? (
          <>
            <path d={`M ${size * 0.32} ${size * 0.32} L ${size * 0.68} ${size * 0.68}`} {...line} strokeDashoffset={1 - t} />
            <path d={`M ${size * 0.68} ${size * 0.32} L ${size * 0.32} ${size * 0.68}`} {...line} strokeDashoffset={1 - t} />
          </>
        ) : (
          <path d={`M ${size * 0.27} ${size * 0.52} L ${size * 0.44} ${size * 0.68} L ${size * 0.74} ${size * 0.34}`} {...line} strokeDashoffset={1 - t} />
        )}
      </svg>
    </At>
  );
};

/** Đường đi qua các chỗ quen (cung điện trí nhớ — ep42): nét sáng chạy tới đâu, chỗ đó sáng số thứ tự tới đó */
const Trail: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const pts = (Array.isArray(it.pts) ? (it.pts as unknown[]) : []).map((p) => pt(p, [0.5, 0.5]));
  if (pts.length < 2) return null;
  const run = keys(it.run, 2);
  const last = pts.length - 1;
  const pos = run.length ? Math.max(0, Math.min(last, track(run, f, 1))) : last;
  const k = Math.min(last, Math.floor(pos));
  const fr = pos - k;
  const head: [number, number] = k >= last ? pts[last] : [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * fr, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * fr];
  const done = [...pts.slice(0, k + 1), head];
  const color = str(it.color, '#FFD54A');
  const sw = num(it.w, 0.012) * W;
  const P = (p: [number, number]) => `${p[0] * W},${p[1] * H}`;
  const line = {fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round'} as const;
  const r = sw * 2.3;
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
      {it.ghost !== false && <polyline points={pts.map(P).join(' ')} {...line} stroke="rgba(255,255,255,0.7)" strokeWidth={sw * 0.55} strokeDasharray={`${sw * 0.1} ${sw * 1.5}`} />}
      <polyline points={done.map(P).join(' ')} {...line} stroke={OUT} strokeWidth={sw * 1.7} />
      <polyline points={done.map(P).join(' ')} {...line} stroke={color} strokeWidth={sw} />
      {it.stops !== false &&
        pts.map((p, i) => {
          const lit = pos >= i - 0.02;
          const s = lit ? 1 + 0.35 * Math.max(0, 1 - Math.abs(pos - i) * 2.5) : 0.85;
          return (
            <g key={i} transform={`translate(${p[0] * W},${p[1] * H}) scale(${s})`}>
              <circle r={r} fill={lit ? color : 'rgba(255,255,255,0.9)'} stroke={OUT} strokeWidth={sw * 0.35} />
              <text y={r * 0.36} textAnchor="middle" fontFamily={theme.font} fontWeight={800} fontSize={r * 1.05} fill={OUT}>
                {i + 1}
              </text>
            </g>
          );
        })}
      {it.dot !== false && pos < last + 0.01 && run.length > 0 && f >= run[0][0] && (
        <circle cx={head[0] * W} cy={head[1] * H} r={sw * 1.25} fill="#FFFFFF" stroke={color} strokeWidth={sw * 0.4} style={{filter: `drop-shadow(0 0 ${sw}px ${color})`}} />
      )}
    </svg>
  );
};

/** Cột số liệu mọc từ đáy, số đếm theo (ep46 — 61% / 40%, thước đo tự tin 4,8 / 7) */
const Bars: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [cx, base] = pt(it.at, [0.5, 0.7]);
  const bars = (Array.isArray(it.bars) ? (it.bars as unknown[]) : []).filter(isBag);
  if (!bars.length) return null;
  const gw = num(it.w, 0.6) * W;
  const hMax = num(it.h, 0.3) * H;
  const max = num(it.max, 100);
  const size = num(it.size, 0.04) * H;
  const grow = num(it.grow, 14);
  const unit = str(it.unit, '%');
  const dec = num(it.decimals, 0);
  const slot = gw / bars.length;
  const bw = slot * num(it.bar_w, 0.62);
  const vc = str(it.value_color, '#1B1F27');
  const halo = vc === '#FFFFFF' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.9)';
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H}}>
      <div style={{position: 'absolute', left: cx * W - gw / 2, top: base * H, width: gw, height: size * 0.12, background: OUT, borderRadius: size * 0.06}} />
      {bars.map((b, i) => {
        const at = num(b.at, num(it.from, 0));
        const val = num(b.v, 0);
        const p = ease(f, at, at + grow);
        const hh = (Math.min(val, max) / max) * hMax * p;
        const x = cx * W - gw / 2 + slot * (i + 0.5);
        const shown = typeof b.text === 'string' && p >= 1 ? b.text : `${(val * p).toFixed(dec).replace('.', ',')}${unit}`;
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: x - bw / 2, top: base * H - hh, width: bw, height: hh, background: str(b.c, '#2FB86B'), border: hh > 2 ? `${size * 0.1}px solid ${OUT}` : undefined, borderBottom: 'none', borderRadius: `${size * 0.22}px ${size * 0.22}px 0 0`, boxSizing: 'border-box'}} />
            {f >= at && (
              <div style={{position: 'absolute', left: x, top: base * H - hh - size * 0.12, transform: `translate(-50%,-100%) scale(${p >= 1 ? 1 + 0.18 * Math.exp(-(f - at - grow) / 3) : 1})`, fontFamily: theme.font, fontWeight: 800, fontSize: size, color: str(b.vc, vc), whiteSpace: 'pre', textShadow: `0 0 ${size * 0.12}px ${halo}, 0 0 ${size * 0.25}px ${halo}`}}>
                {shown}
              </div>
            )}
            {typeof b.label === 'string' && (
              <div style={{position: 'absolute', left: x, top: base * H + size * 0.3, transform: 'translateX(-50%)', fontFamily: theme.font, fontWeight: 800, fontSize: size * num(it.label_size, 0.55), color: '#FFFFFF', background: str(b.lc, OUT), borderRadius: size * 0.2, padding: `${size * 0.1}px ${size * 0.3}px`, whiteSpace: 'pre', textAlign: 'center', lineHeight: 1.2}}>
                {b.label}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const Label: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const lp = keys(it.path, 3);
  const [x, y] = lp.length ? [track(lp, f, 1), track(lp, f, 2)] : pt(it.at, [0.5, 0.15]);
  const size = num(it.size, 0.03) * H;
  return (
    <At x={x * W} y={y * H} s={pop(f, num(it.from, -1e9) > -1e8 ? num(it.from, 0) : -100, 7)}>
      <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: size, color: str(it.color, '#FFFFFF'), background: str(it.bg, 'rgba(10,14,20,0.8)'), borderRadius: size * 0.3, padding: `${size * 0.2}px ${size * 0.5}px`, whiteSpace: 'pre'}}>
        {str(it.text, '')}
      </div>
    </At>
  );
};

const Stream: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [x, y] = pt(it.at, [0.1, 0.5]);
  const size = num(it.size, 0.05) * H;
  const text = str(it.text, '142857');
  const n = num(it.n, 6);
  const every = num(it.every, 6);
  const from = num(it.from, 0);
  const bw = size * 0.62 * text.length + size * 0.35;
  const drift = num(it.drift, 0.12) * W * (Math.max(0, f - from - n * every * 0.6) / 30);
  return (
    <div style={{position: 'absolute', left: x * W - drift, top: y * H - size * 0.6, display: 'flex', alignItems: 'center'}}>
      {/* prefix ("0,") trôi cùng các khối — không bị khối đè lên */}
      {str(it.prefix, '') !== '' && <DigitRow text={str(it.prefix, '')} size={size} f={f} style="plain" />}
      {Array.from({length: n}, (_, k) => {
        const at = from + k * every;
        const p = interpolate(f, [at, at + 6], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
        return (
          <div key={k} style={{width: bw, opacity: p, transform: `translateX(${(1 - p) * -bw * 0.6}px)`, display: 'flex', alignItems: 'center'}}>
            <div style={{border: `${size * 0.05}px solid rgba(255,214,74,${k === 0 ? 0.9 : 0.5})`, borderRadius: size * 0.16, padding: `0 ${size * 0.08}px`}}>
              <DigitRow text={text} size={size} f={f} style="plain" colorize={it.colorize !== false} />
            </div>
          </div>
        );
      })}
    </div>
  );
};


// ───────────────────────────── thẻ, vòng con giáp, tờ lịch (ep40) ─────────────────────────────
const Tiles: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const cells = (Array.isArray(it.cells) ? (it.cells as unknown[]) : []).filter(isBag);
  const cols = Math.max(1, num(it.cols, 5));
  const rows = Math.ceil(cells.length / cols);
  const cw = num(it.cw, 0.16) * W;
  const ch = num(it.ch, 0.2) * W;
  const gap = num(it.gap, 0.02) * W;
  const [cx, cy] = pt(it.at, [0.5, 0.35]);
  const size = num(it.size, 0.045) * H;
  const from = num(it.from, -1e9);
  const stagger = num(it.stagger, 0);
  const lit = keys(it.lit, 2).filter((k) => f >= k[0]);
  const litSet = new Set(lit.map((k) => k[1]));
  const last = lit.at(-1);
  const pick = keys(it.pick, 2).filter((k) => f >= k[0]);
  const pickSet = new Map(pick.map((k) => [k[1], k[0]]));
  const dim = num(it.dim, 0);
  const anyLit = keys(it.lit, 2).length > 0;
  const gw = cols * cw + (cols - 1) * gap;
  const gh = rows * ch + (rows - 1) * gap;
  return (
    <>
      {cells.map((c, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = cx * W - gw / 2 + col * (cw + gap) + cw / 2;
        const y = cy * H - gh / 2 + row * (ch + gap) + ch / 2;
        const p = from > -1e8 ? pop(f, from + i * stagger, 7) : 1;
        const on = litSet.has(i);
        const cur = last && last[1] === i;
        const pk = pickSet.has(i);
        const big = cur ? interpolate(f, [last![0], last![0] + 4, last![0] + 10], [1, 1.16, 1.08], clamp) : 1;
        const s = p * (pk ? Math.max(big, interpolate(f, [pickSet.get(i)!, pickSet.get(i)! + 6], [1, 1.14], clamp)) : big);
        const top = str(c.top, '');
        const o = anyLit && !on && !pk ? 1 - dim : 1;
        return (
          <At key={i} x={x} y={y} s={s} o={p > 0 ? o : 0} z={cur || pk ? 5 : 1}>
            <div
              style={{
                width: cw,
                height: ch,
                borderRadius: cw * 0.14,
                background: on || pk ? '#FFF4C2' : '#FFFDF6',
                border: `${W * 0.006}px solid ${pk ? '#D8392C' : OUT}`,
                boxShadow: cur || pk ? `0 0 ${W * 0.04}px ${pk ? 'rgba(216,57,44,0.8)' : '#FFE066'}, 0 ${W * 0.007}px 0 ${OUT}` : `0 ${W * 0.007}px 0 ${OUT}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: theme.font,
                fontWeight: 800,
              }}
            >
              <div style={{fontSize: size, lineHeight: 1, color: str(c.c, DIGIT[top] ?? '#1B1F27'), WebkitTextStroke: `${W * 0.0025}px ${OUT}`}}>{top}</div>
              <div style={{fontSize: size * 0.5, lineHeight: 1.15, marginTop: size * 0.12, color: '#1B1F27', whiteSpace: 'pre', opacity: on || pk || !anyLit ? 1 : 0.35}}>{str(c.bottom, '')}</div>
            </div>
          </At>
        );
      })}
    </>
  );
};

const Wheel: React.FC<{it: Bag; v: V; sb: Storyboard}> = ({it, v, sb}) => {
  const {W, H, f} = v;
  const nodes = (Array.isArray(it.nodes) ? (it.nodes as unknown[]) : []).filter(isBag);
  const n = Math.max(1, nodes.length);
  const [cx, cy] = pt(it.at, [0.5, 0.45]);
  const r = num(it.r, 0.33) * W;
  const nr = num(it.node, 0.075) * W;
  const from = num(it.from, -1e9);
  const stagger = num(it.stagger, 0);
  const run = keys(it.run, 2);
  const pos = run.length && f >= run[0][0] ? track(run, f, 1) : null;
  const cur = pos === null ? -1 : ((Math.round(pos) % n) + n) % n;
  const hl = new Set(keys(it.hl, 2).filter((k) => f >= k[0]).map((k) => k[1]));
  const glow = str(it.glow, '#FFE066');
  const P = (q: number): [number, number] => {
    const a = (q / n) * Math.PI * 2;
    return [cx * W + r * Math.sin(a), cy * H - r * Math.cos(a)];
  };
  return (
    <AbsoluteFill>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        <circle cx={cx * W} cy={cy * H} r={r} fill="none" stroke="rgba(58,36,20,0.25)" strokeWidth={W * 0.006} strokeDasharray={`${W * 0.012} ${W * 0.012}`} />
        {pos !== null &&
          (() => {
            const [x, y] = P(pos);
            const k = (r - nr * 1.05) / r;
            return (
              <>
                <line x1={cx * W} y1={cy * H} x2={cx * W + (x - cx * W) * k} y2={cy * H + (y - cy * H) * k} stroke="#D8392C" strokeWidth={W * 0.012} strokeLinecap="round" />
                <circle cx={cx * W} cy={cy * H} r={W * 0.022} fill="#D8392C" stroke={OUT} strokeWidth={W * 0.005} />
              </>
            );
          })()}
      </svg>
      {nodes.map((nd, i) => {
        const p = from > -1e8 ? pop(f, from + i * stagger, 7) : 1;
        const [x, y] = P(i);
        const on = i === cur || hl.has(i);
        const img = str(nd.img, '');
        const has = img !== '' && isAvailable(sb, img);
        return (
          <At key={i} x={x} y={y} s={p * (i === cur ? 1.2 : 1)} o={p > 0 ? (pos !== null && !on ? 0.75 : 1) : 0} z={on ? 5 : 1}>
            <div
              style={{
                width: nr * 2,
                height: nr * 2,
                borderRadius: nr,
                background: on ? '#FFF4C2' : '#FFFDF6',
                border: `${W * 0.006}px solid ${on ? '#D8392C' : OUT}`,
                boxShadow: on ? `0 0 ${W * 0.045}px ${glow}` : `0 ${W * 0.006}px 0 ${OUT}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {has && <Img src={assetSrc(img)} style={{width: nr * 1.4, height: nr * 1.08, objectFit: 'contain', marginTop: nr * 0.06}} />}
              <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: has ? nr * 0.42 : nr * 0.62, lineHeight: 1, color: on ? '#D8392C' : '#1B1F27', marginTop: has ? nr * 0.04 : 0, textShadow: has ? '0 0 4px #FFFDF6, 0 0 2px #FFFDF6' : undefined}}>{str(nd.label, '')}</div>
            </div>
          </At>
        );
      })}
    </AbsoluteFill>
  );
};

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const Calendar: React.FC<{it: Bag; v: V}> = ({it, v}) => {
  const {W, H, f} = v;
  const [cx, cy] = pt(it.at, [0.5, 0.4]);
  const w = num(it.w, 0.86) * W;
  const first = num(it.first, 0);
  const days = num(it.days, 30);
  const size = num(it.size, 0.026) * H;
  const cell = w / 7;
  const rows = Math.ceil((first + days) / 7);
  const titleH = size * 2.1;
  const headH = size * 1.5;
  const h = titleH + headH + rows * cell;
  const x0 = cx * W - w / 2;
  const y0 = cy * H - h / 2;
  const marks = (Array.isArray(it.marks) ? (it.marks as unknown[]) : []).filter(isBag);
  const sp = isBag(it.split) ? it.split : null;
  const spOn = sp ? ease(f, num(sp.at, 0), num(sp.at, 0) + 8) : 0;
  const spA = sp && isBag(sp.a) ? sp.a : {};
  const spB = sp && isBag(sp.b) ? sp.b : {};
  const spDay = sp ? num(sp.day, 1) : 0;
  return (
    <>
      <div style={{position: 'absolute', left: x0, top: y0, width: w, height: h, background: '#FFFDF6', border: `${W * 0.006}px solid ${OUT}`, borderRadius: W * 0.025, boxShadow: `0 ${W * 0.01}px 0 ${OUT}`, overflow: 'hidden'}}>
        <div style={{height: titleH, background: '#D8392C', color: '#FFFFFF', fontFamily: theme.font, fontWeight: 800, fontSize: size * 1.05, display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'pre'}}>{str(it.title, '')}</div>
        <div style={{height: headH, display: 'flex'}}>
          {WEEK.map((d, i) => (
            <div key={d} style={{width: cell, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.font, fontWeight: 800, fontSize: size * 0.75, color: i === 6 ? '#D8392C' : '#5A4A3A'}}>{d}</div>
          ))}
        </div>
        {Array.from({length: days}, (_, k) => {
          const d = k + 1;
          const idx = first + k;
          const col = idx % 7;
          const row = Math.floor(idx / 7);
          const tint = sp && spOn > 0 ? (d < spDay ? str(spA.color, '#9EC9FF') : str(spB.color, '#FFC48A')) : null;
          return (
            <div key={d} style={{position: 'absolute', left: col * cell, top: titleH + headH + row * cell, width: cell, height: cell, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.font, fontWeight: 800, fontSize: size, color: col === 6 ? '#D8392C' : '#1B1F27', borderTop: '1px solid rgba(58,36,20,0.12)'}}>
              {tint && <div style={{position: 'absolute', inset: cell * 0.06, borderRadius: cell * 0.12, background: tint, opacity: 0.75 * spOn}} />}
              <span style={{position: 'relative'}}>{d}</span>
            </div>
          );
        })}
      </div>
      {marks.map((m, i) => {
        const d = num(m.day, 1);
        const at = num(m.at, 0);
        if (f < at) return null;
        const idx = first + d - 1;
        const x = x0 + (idx % 7) * cell + cell / 2;
        const y = y0 + titleH + headH + Math.floor(idx / 7) * cell + cell / 2;
        const t = ease(f, at, at + 8);
        const ring = str(m.ring, '');
        const fill = str(m.fill, '');
        const text = str(m.text, '');
        return (
          <React.Fragment key={i}>
            {fill !== '' && (
              <At x={x} y={y} s={pop(f, at, 7)}>
                <div style={{width: cell * 0.9, height: cell * 0.9, borderRadius: cell * 0.14, background: fill, border: `${W * 0.005}px solid ${OUT}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: theme.font, fontWeight: 800, color: '#FFFFFF'}}>
                  <div style={{fontSize: size, lineHeight: 1}}>{d}</div>
                  {text !== '' && <div style={{fontSize: size * 0.6, lineHeight: 1.1, color: str(m.tc, '#FFFFFF')}}>{text}</div>}
                </div>
              </At>
            )}
            {ring !== '' && (
              <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
                <circle cx={x} cy={y} r={cell * 0.48} fill="none" stroke={ring} strokeWidth={W * 0.009} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - t} transform={`rotate(-90 ${x} ${y})`} />
              </svg>
            )}
            {fill === '' && text !== '' && (
              <At x={x} y={y - cell * 0.72} s={pop(f, at, 7)}>
                <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: size * 0.8, color: '#FFFFFF', background: str(m.tc, '#D8392C'), borderRadius: size * 0.25, padding: `${size * 0.08}px ${size * 0.35}px`, whiteSpace: 'pre'}}>{text}</div>
              </At>
            )}
          </React.Fragment>
        );
      })}
      {sp && spOn > 0 && (
        <div style={{position: 'absolute', left: x0, top: y0 + h + W * 0.025, width: w, display: 'flex', gap: W * 0.02, opacity: spOn}}>
          {[spA, spB].map((s, i) => (
            <div key={i} style={{flex: 1, background: str(s.color, i ? '#FFC48A' : '#9EC9FF'), border: `${W * 0.005}px solid ${OUT}`, borderRadius: W * 0.02, padding: `${size * 0.25}px 0`, textAlign: 'center', fontFamily: theme.font, fontWeight: 800, fontSize: size * 0.95, color: '#1B1F27', whiteSpace: 'pre'}}>
              {str(s.text, '')}
            </div>
          ))}
        </div>
      )}
    </>
  );
};

// ───────────────────────────── nền ─────────────────────────────
const Paper: React.FC<{W: number; H: number}> = ({W, H}) => {
  const cell = W / 26;
  return (
    <AbsoluteFill style={{background: '#FBF8F0'}}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(rgba(140,110,200,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(140,110,200,0.22) 1px, transparent 1px), linear-gradient(rgba(110,80,190,0.45) 2px, transparent 2px)`,
          backgroundSize: `${cell}px ${cell}px, ${cell}px ${cell}px, ${cell * 4}px ${cell * 4}px`,
        }}
      />
      <div style={{position: 'absolute', left: W * 0.09, top: 0, bottom: 0, width: 3, background: 'rgba(220,60,60,0.55)'}} />
    </AbsoluteFill>
  );
};
const Chalk: React.FC<{W: number; H: number}> = ({W}) => (
  <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 40%, #2F5A46 0%, #1F3D30 70%, #182F25 100%)', border: `${W * 0.03}px solid #8B5A2B`, boxShadow: 'inset 0 0 120px rgba(0,0,0,0.45)'}}>
    <AbsoluteFill style={{background: 'repeating-linear-gradient(115deg, rgba(255,255,255,0.025) 0 6px, transparent 6px 14px)'}} />
  </AbsoluteFill>
);
const Night: React.FC<{W: number; H: number; f: number}> = ({W, H, f}) => (
  <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 38%, #2A2450 0%, #15122B 60%, #0B0A18 100%)'}}>
    {Array.from({length: 16}, (_, i) => {
      const x = random(`nb-x-${i}`) * W;
      const y = random(`nb-y-${i}`) * H * 0.9;
      const r = (0.02 + random(`nb-r-${i}`) * 0.05) * W;
      const o = 0.12 + 0.12 * Math.sin((f + i * 13) / 20);
      return <div key={i} style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, background: i % 3 ? '#FFB347' : '#FF6B5A', opacity: o, filter: `blur(${r * 0.35}px)`}} />;
    })}
  </AbsoluteFill>
);

export const MathStage: React.FC<{m: Bag; sb: Storyboard; f: number; layer: 'bg' | 'items'}> = ({m, sb, f, layer}) => {
  const W = sb.width;
  const H = sb.height;
  const v: V = {W, H, f};
  if (layer === 'bg') {
    const bg = str(m.bg, '');
    if (bg === 'paper') return <Paper W={W} H={H} />;
    if (bg === 'chalk') return <Chalk W={W} H={H} />;
    if (bg === 'night') return <Night W={W} H={H} f={f} />;
    if (bg === 'dark') return <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 40%, #1E2633 0%, #0B0F14 100%)'}} />;
    const dim = num(m.dim, 0);
    return dim > 0 ? <AbsoluteFill style={{background: `rgba(0,0,0,${dim})`}} /> : null;
  }
  const items = (Array.isArray(m.items) ? (m.items as unknown[]) : []).filter(isBag);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {items.map((it, i) => {
        const o = visible(it, f);
        if (o <= 0) return null;
        const t = str(it.type, '');
        const dp = keys(it.path, 3);
        const [ax, ay] = dp.length ? [track(dp, f, 1), track(dp, f, 2)] : pt(it.at, [0.5, 0.5]);
        let el: React.ReactNode = null;
        if (t === 'phone') el = <Phone it={it} v={v} />;
        else if (t === 'ring') el = <Ring it={it} v={v} />;
        else if (t === 'cycle') el = <Cycle it={it} v={v} />;
        else if (t === 'chat') el = <Chat it={it} v={v} />;
        else if (t === 'eq') el = <Eq it={it} v={v} />;
        else if (t === 'lines') el = <Lines it={it} v={v} />;
        else if (t === 'stamp') el = <Stamp it={it} v={v} />;
        else if (t === 'check') el = <Check it={it} v={v} />;
        else if (t === 'label') el = <Label it={it} v={v} />;
        else if (t === 'stream') el = <Stream it={it} v={v} />;
        else if (t === 'tiles') el = <Tiles it={it} v={v} />;
        else if (t === 'wheel') el = <Wheel it={it} v={v} sb={sb} />;
        else if (t === 'calendar') el = <Calendar it={it} v={v} />;
        else if (t === 'trail') el = <Trail it={it} v={v} />;
        else if (t === 'bars') el = <Bars it={it} v={v} />;
        else if (t === 'digits') {
          const size = num(it.size, 0.07) * H;
          el = (
            <At x={ax * W} y={ay * H} s={num(it.scale, 1)}>
              <DigitRow
                text={str(it.text, '')}
                size={size}
                f={f}
                style={str(it.style, 'plain')}
                colorize={it.colorize === true}
                hl={(Array.isArray(it.hl) ? (it.hl as unknown[]) : []).filter(isBag)}
                lit={keys(it.lit, 2)}
                stagger={num(it.stagger, 0)}
                from={num(it.from, 0)}
                flickerSeed={it.flicker === true ? `dg-${i}` : undefined}
              />
            </At>
          );
        }
        return (
          <AbsoluteFill key={i} style={{opacity: o, zIndex: num(it.z, 10 + i)}}>
            {el}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
