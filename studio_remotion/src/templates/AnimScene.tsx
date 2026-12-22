import React from 'react';
import {AbsoluteFill, Easing, Img, OffthreadVideo, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {Media, assetSrc, isAvailable} from '../components';
import {styledCaption} from '../components/StyledCaption';
import {cameraTransform} from '../lib/motion';
import {pArr, pNum, pStr} from '../lib/props';
import {theme, unit} from '../lib/theme';
import type {Storyboard, TemplateProps, TimingWord} from '../lib/types';
import {ChalkLabels, DocFrame, HocBa, Pointers} from './AnimCards';
import {NightShade, Receipt, Screen, Tags, Tv} from './AnimDesk';
import {Multi, Rewind, Rope, Scent, SourceNote, Straw, Swarm, Taps, rewindOf} from './AnimExtras';
import {Burst, Fleet, Heat, Labels, LayerLabel, Mist, OrderBar, PaintStrokes, Phieu, Places, Ripple, Scribble, ShadowWipe, Smoke, Snow, Tracers, camOf, darkOf} from './AnimSigns';
import {WaterStage} from './WaterStage';
import {MathStage} from './AnimMath';

/**
 * anim_scene — cảnh hoạt hình tách lớp (kiểu phim phim_hoat_hinh, rules.md mục 3).
 * Nền: scene.asset.file (ảnh/clip KHÔNG nhân vật) · camera_motion áp cho cả sân khấu (nền + nhân vật).
 * props:
 *   layers[] — nhân vật/đồ vật tách nền (PNG trong suốt ở assets/cast/, đã cắt sát viền):
 *     file              "assets/cast/giong_be.png"
 *     at [x,y]          vị trí ĐIỂM CHÂN (giữa cạnh dưới ảnh), 0–1 theo khung
 *     h                 chiều cao = h × chiều cao khung (mặc định 0.5)
 *     path?             [[khung, x, y], …] — đi tới các điểm (khung tính từ đầu cảnh), chuyển mượt
 *     ease?             "inout" (mặc định) | "linear" — cho path/scale/rotate
 *     scale?            [[khung, s], …] — lớn dần (vươn vai) / nhỏ dần
 *     rotate?           số độ, hoặc [[khung, độ], …] · pivot? [px,py] trong ảnh (mặc định [0.5,1] = chân)
 *     flip?             lật ngang · turn_at? [khung…] — mỗi mốc lật mặt một lần
 *     bob?              "idle" (thở) | "walk" | "run" | "gallop" | "float" | "none" (mặc định idle)
 *     role?             tên vai trong kịch bản ("Gióng bé") — nhún nhẹ theo từng tiếng khi vai đó nói
 *     talk_blocks?      ["B03", …] — như role nhưng chỉ định khối thoại (dùng khi không có cột Vai)
 *     file_talk?        ảnh cùng nhân vật há miệng — đổi qua lại theo tiếng khi đang nói
 *     alt_at?           [khung…] — hiện file_talk 4 khung ở mỗi mốc dù không có lời (vd nhát cuốc trong khoảng lặng — ep27)
 *     enter? exit?      "fade" | "pop" | "left" | "right" | "up" | "down" | "none" · enter_at? exit_at? (khung)
 *                       "none" = hiện/ẩn TỨC THÌ đúng khung đó — đổi tư thế: lớp cũ exit "none" + lớp mới enter "none" cùng một khung
 *     card?             true: ảnh khung tranh (viền giấy + bóng, không bóng chân) — vd ba khung cảnh ở câu hỏi cuối phim
 *     z?                thứ tự lớp (lớn = trước) · shadow? (mặc định true: bóng bầu dục dưới chân)
 *     drop?             true: bóng đổ theo hình dáng (đồ vật đặt trên mặt bàn — ep28), dùng cùng shadow: false
 *     glow?             màu hào quang (vd "#FFD54A") · opacity?
 *   bg_scroll?          tốc độ cuộn nền ngang (phần chiều rộng khung / giây; âm = cuộn sang phải) — cảnh chạy/phi ngựa
 *   bg_blur?            xóa phông nền (px, vd 6–14) — cận cảnh nhân vật kiểu kênh mẫu; nền phóng nhẹ cho khỏi lộ mép mờ
 *   bg_zoom?, bg_focus? phóng nền (vd 1.6) quanh điểm [x,y] (0–1) — một ảnh nền cho nhiều góc máy khác nhau
 *   fx[]                {kind: "speed_lines" | "dust" | "flash" | "shake" | "rays" | "straw" | "burst" (chớp sao nhỏ tại at, size?) | "rewind" (tua băng, icon_y?), from?, dur?, at?, color?}
 *   screen, tv, tags[], receipt, night, layers[].hue — màn hình giao diện tự vẽ, tivi, chữ máy dựng, hóa đơn, trời tối, đổi màu lớp: xem AnimDesk.tsx
 *   swarm[], rope, scent, multi, source_note, taps[] — đàn ong, sợi dây, làn hương, nhiều bản một ảnh, dòng nguồn nhỏ, vòng tiếng gõ: xem AnimExtras.tsx
 *   labels[], order, phieu, fleet, mist, cam… — nhãn dán theo phối cảnh, thanh đơn hàng, phiếu, bảng ảnh lặp, sương, máy quay theo điểm: xem AnimSigns.tsx
 *   hocba, pointers[], labels[] style "chalk", doc_frame — quyển học bạ, mũi tên sơ đồ, chữ phấn, khung hồ sơ: xem AnimCards.tsx
 *   math                hình toán học dựng bằng mã (điện thoại máy tính, dãy số, đèn kéo quân, vòng số dư, chat, vở/bảng phấn): xem AnimMath.tsx
 *   depth, air, smoke_close — tranh tĩnh có chiều sâu: clip assets/motion/<cảnh>.mp4 do pipelines/depth_motion.py xuất
 *                       thay ảnh nền; clip đã gồm bg_zoom, bg_focus và camera_motion (2026-12-14, ep28). Thiếu clip → dùng ảnh như thường
 *   on_screen_text      hộp chữ (mặc định ở đỉnh khung, tránh dải phụ đề) · caption_position? "top" | "center" | "bottom"
 *                       caption_instant? true = hộp chữ có ngay từ khung 0 (mở đầu Shorts — ep27)
 *                       caption_hidden? true = không vẽ hộp chữ (chữ chính đã nằm trong hình dựng bằng mã — ep33)
 *                       caption_style? "box" (mặc định) | "sticker" | "alert" · sticker_tone? pink | blue | green | orange (components/StyledCaption.tsx)
 * Phụ đề hiện như cảnh ảnh (đặt subtitle_y nếu chân nhân vật nằm ở dải 0,8).
 */

type Bag = Record<string, unknown>;
type Key = number[];
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const pt = (v: unknown, d: [number, number]): [number, number] =>
  Array.isArray(v) && v.length >= 2 ? [num(v[0], d[0]), num(v[1], d[1])] : d;
const keys = (v: unknown, width: number): Key[] =>
  Array.isArray(v) ? (v.filter((k) => Array.isArray(k) && k.length >= width && k.every((x) => typeof x === 'number')) as Key[]).sort((a, b) => a[0] - b[0]) : [];

/** Nội suy từng khúc giữa các mốc [khung, v1, v2…] */
const track = (ks: Key[], f: number, i: number, linear: boolean): number => {
  if (f <= ks[0][0]) return ks[0][i];
  const last = ks[ks.length - 1];
  if (f >= last[0]) return last[i];
  for (let k = 0; k < ks.length - 1; k++) {
    const a = ks[k];
    const b = ks[k + 1];
    if (f >= a[0] && f <= b[0]) {
      return interpolate(f, [a[0], Math.max(a[0] + 1, b[0])], [a[i], b[i]], {...clamp, easing: linear ? Easing.linear : Easing.inOut(Easing.quad)});
    }
  }
  return last[i];
};

/** Mức "đang nói" 0–1 tại khung f: mỗi tiếng một nhịp nảy */
const talkLevel = (words: TimingWord[], f: number): number => {
  for (const w of words) {
    if (f < w.start_frame - 1) break;
    if (f <= w.end_frame + 1) {
      const len = Math.max(2, w.end_frame - w.start_frame + 2);
      return Math.abs(Math.sin(((f - w.start_frame + 1) / len) * Math.PI));
    }
  }
  return 0;
};

const enterExit = (kind: string, p: number, W: number, H: number): {o: number; dx: number; dy: number; s: number} => {
  // p: 0 = ẩn hẳn, 1 = hiện đủ
  switch (kind) {
    case 'none':
      return {o: p, dx: 0, dy: 0, s: 1}; // p chỉ là 0 hoặc 1 (Layer tính tức thì)
    case 'pop':
      return {o: Math.min(1, p * 2), dx: 0, dy: 0, s: 0.4 + 0.6 * p};
    case 'left':
      return {o: 1, dx: -(1 - p) * W * 0.6, dy: 0, s: 1};
    case 'right':
      return {o: 1, dx: (1 - p) * W * 0.6, dy: 0, s: 1};
    case 'up':
      return {o: p, dx: 0, dy: (1 - p) * H * 0.25, s: 1};
    case 'down':
      return {o: p, dx: 0, dy: -(1 - p) * H * 0.25, s: 1};
    default:
      return {o: p, dx: 0, dy: 0, s: 1};
  }
};

const bobOf = (kind: string, f: number, seed: number): {dy: number; rot: number; sy: number} => {
  const t = f + seed * 13;
  switch (kind) {
    case 'none':
      return {dy: 0, rot: 0, sy: 1};
    case 'walk':
      return {dy: -Math.abs(Math.sin((t / 9) * Math.PI)) * 0.018, rot: Math.sin((t / 18) * Math.PI * 2) * 1.5, sy: 1};
    case 'run':
      return {dy: -Math.abs(Math.sin((t / 6) * Math.PI)) * 0.035, rot: 4 + Math.sin((t / 12) * Math.PI * 2) * 2, sy: 1};
    case 'gallop':
      return {dy: -Math.abs(Math.sin((t / 7) * Math.PI)) * 0.04, rot: Math.sin((t / 14) * Math.PI * 2) * 3, sy: 1};
    case 'float':
      return {dy: Math.sin((t / 45) * Math.PI * 2) * 0.015, rot: Math.sin((t / 90) * Math.PI * 2) * 1, sy: 1};
    default: // idle: thở nhẹ
      return {dy: 0, rot: 0, sy: 1 + Math.sin((t / 75) * Math.PI * 2) * 0.008};
  }
};

const Layer: React.FC<{l: Bag; idx: number; sb: Storyboard; dur: number; words: TimingWord[]; sceneStart: number}> = ({l, idx, sb, dur, words, sceneStart}) => {
  const f = useCurrentFrame();
  const W = sb.width;
  const H = sb.height;
  const file = pStr(l, 'file');
  if (!file) return null;
  const linear = pStr(l, 'ease') === 'linear';
  const path = keys(l.path, 3);
  const [x, y] = path.length ? [track(path, f, 1, linear), track(path, f, 2, linear)] : pt(l.at, [0.5, 0.95]);
  const sk = keys(l.scale, 2);
  const scale = sk.length ? track(sk, f, 1, linear) : 1;
  const rk = keys(l.rotate, 2);
  const rotate = rk.length ? track(rk, f, 1, linear) : num(l.rotate, 0);
  const [px, py] = pt(l.pivot, [0.5, 1]);
  const turns = pArr<number>(l, 'turn_at').filter((n) => typeof n === 'number' && f >= n).length;
  const flip = (l.flip === true) !== (turns % 2 === 1);
  const h = num(l.h, 0.5) * H;

  // hiện / ẩn
  const enterAt = num(l.enter_at, 0);
  const exitAt = num(l.exit_at, dur + 999);
  const enterKind = pStr(l, 'enter', 'fade') ?? 'fade';
  const exitKind = pStr(l, 'exit', 'fade') ?? 'fade';
  const pin =
    enterKind === 'none' ? (f >= enterAt ? 1 : 0)
    : enterAt <= 0 && pStr(l, 'enter') === null ? 1
    : interpolate(f, [enterAt, enterAt + 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const pout = exitKind === 'none' ? (f >= exitAt ? 0 : 1) : interpolate(f, [exitAt, exitAt + 10], [1, 0], {...clamp, easing: Easing.in(Easing.cubic)});
  const ein = enterExit(enterKind, pin, W, H);
  const eout = enterExit(exitKind, pout, W, H);
  const o = ein.o * eout.o * num(l.opacity, 1);
  if (o <= 0.001) return null;

  // nhịp cơ thể + nói
  const bob = bobOf(pStr(l, 'bob', 'idle') ?? 'idle', f, idx);
  const tl = words.length ? talkLevel(words, f + sceneStart) : 0;
  const talking = tl > 0;
  const talkFile = pStr(l, 'file_talk');
  const alt = pArr<number>(l, 'alt_at').some((a) => typeof a === 'number' && f >= a && f < a + 4);
  const showFile = talkFile && ((talking && tl > 0.35) || alt) && isAvailable(sb, talkFile) ? talkFile : file;
  const talkDy = -tl * 0.012;
  const talkSy = 1 + tl * 0.02;

  const glow = pStr(l, 'glow');
  const dark = l.dark === undefined ? 0 : darkOf(l.dark, f);
  const card = l.card === true;
  const shadow = !card && l.shadow !== false && !['float'].includes(pStr(l, 'bob', 'idle') ?? '');
  const tx = x * W + ein.dx + eout.dx;
  const ty = y * H + ein.dy + eout.dy + (bob.dy + talkDy) * h * scale;
  const s = scale * ein.s * eout.s;

  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, zIndex: 10 + Math.round(num(l.z, idx)), opacity: o, pointerEvents: 'none'}}>
      {shadow && (
        <div
          style={{
            position: 'absolute',
            left: x * W + ein.dx + eout.dx - h * 0.22 * s,
            top: y * H + ein.dy + eout.dy - h * 0.025 * s,
            width: h * 0.44 * s,
            height: h * 0.05 * s,
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 70%)',
            transform: `scaleX(${1 + bob.dy * 4})`,
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: tx,
          top: ty,
          height: h,
          transform: `translate(-50%, -100%) scale(${s}) scaleY(${bob.sy * talkSy}) rotate(${rotate + bob.rot}deg) scaleX(${flip ? -1 : 1})`,
          transformOrigin: `${px * 100}% ${py * 100}%`,
        }}
      >
        {isAvailable(sb, showFile) ? (
          <Img
            src={assetSrc(showFile)}
            style={{
              height: h,
              width: 'auto',
              display: 'block',
              boxSizing: 'border-box',
              ...(card ? {border: `${Math.round(h * 0.03)}px solid #F4EBD9`, borderRadius: h * 0.02, boxShadow: '0 10px 28px rgba(0,0,0,0.5)'} : {}),
              filter:
                [
                  glow ? `drop-shadow(0 0 ${h * 0.03}px ${glow}) drop-shadow(0 0 ${h * 0.06}px ${glow})` : dark > 0 ? `brightness(${(1 - dark).toFixed(3)})` : '',
                  l.drop === true ? 'drop-shadow(10px 14px 10px rgba(0,0,0,0.7)) drop-shadow(3px 4px 3px rgba(0,0,0,0.6))' : '', // vật nằm trên mặt bàn nhìn từ trên xuống (ep28)
                  num(l.hue, 0) ? `hue-rotate(${num(l.hue, 0)}deg)` : '', // đổi màu lớp (AnimDesk.tsx, ep26)
                ]
                  .filter(Boolean)
                  .join(' ') || undefined,
            }}
          />
        ) : (
          // bản nháp thiếu ảnh nhân vật: khung chữ nhật mờ có tên file
          <div
            style={{
              height: h,
              width: h * 0.45,
              border: `3px dashed ${theme.accent}`,
              background: 'rgba(0,0,0,0.25)',
              color: theme.accent,
              fontFamily: theme.font,
              fontSize: 22,
              padding: 8,
              boxSizing: 'border-box',
              wordBreak: 'break-all',
            }}
          >
            {file.replace(/^assets\/cast\//, '')}
          </div>
        )}
        {isBag(l.label) && <LayerLabel label={l.label} h={h} seed={`lop-${idx}`} dur={dur} />}
      </div>
    </div>
  );
};

const Fx: React.FC<{fx: Bag; sb: Storyboard; seed: string}> = ({fx, sb, seed}) => {
  const f = useCurrentFrame();
  const u = unit(sb);
  const from = num(fx.from, 0);
  const dur = num(fx.dur, 12);
  const t = f - from;
  if (t < 0 || t > dur) return null;
  const p = t / Math.max(1, dur);
  const [ax, ay] = pt(fx.at, [0.5, 0.9]);
  const color = pStr(fx, 'color', '#ffffff') ?? '#ffffff';
  switch (pStr(fx, 'kind')) {
    case 'flash':
      return <AbsoluteFill style={{background: color, opacity: interpolate(t, [0, 2, dur], [0, 0.85, 0], clamp), zIndex: 900}} />;
    case 'speed_lines':
      return (
        <AbsoluteFill style={{zIndex: 800, overflow: 'hidden', opacity: interpolate(t, [0, 4, dur - 4, dur], [0, 0.7, 0.7, 0], clamp)}}>
          {Array.from({length: 18}, (_, i) => {
            const yy = random(`${seed}-sl-y-${i}`) * sb.height;
            const len = (0.15 + random(`${seed}-sl-l-${i}`) * 0.25) * sb.width;
            const speed = 0.06 + random(`${seed}-sl-s-${i}`) * 0.05;
            const xx = sb.width - (((t * speed * sb.width + random(`${seed}-sl-x-${i}`) * sb.width) % (sb.width + len)) + 0);
            return <div key={i} style={{position: 'absolute', left: xx, top: yy, width: len, height: Math.max(2, 3 * u), background: `linear-gradient(90deg, rgba(255,255,255,0), ${color})`, borderRadius: 4}} />;
          })}
        </AbsoluteFill>
      );
    case 'dust':
      return (
        <AbsoluteFill style={{zIndex: 700}}>
          {Array.from({length: 9}, (_, i) => {
            const ang = (random(`${seed}-d-a-${i}`) - 0.5) * Math.PI;
            const dist = (60 + random(`${seed}-d-r-${i}`) * 120) * u * p;
            const r = (30 + random(`${seed}-d-s-${i}`) * 50) * u * (0.5 + p);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: ax * sb.width + Math.sin(ang) * dist * 1.6 - r,
                  top: ay * sb.height - Math.abs(Math.cos(ang)) * dist * 0.5 - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: '50%',
                  background: typeof fx.color === 'string' ? `radial-gradient(circle, ${color}A6 0%, ${color}00 70%)` : 'radial-gradient(circle, rgba(196,170,130,0.55) 0%, rgba(196,170,130,0) 70%)',
                  opacity: 1 - p,
                }}
              />
            );
          })}
        </AbsoluteFill>
      );
    case 'burst':
      return <Burst fx={fx} sb={sb} seed={seed} />;
    case 'rewind':
      return <Rewind fx={fx} sb={sb} seed={seed} />;
    case 'straw':
      return <Straw fx={fx} sb={sb} seed={seed} />;
    case 'rays':
      return (
        <AbsoluteFill
          style={{
            zIndex: 1,
            opacity: interpolate(t, [0, 10, dur - 10, dur], [0, 0.55, 0.55, 0], clamp),
            background: `repeating-conic-gradient(from ${t * 0.6}deg at ${ax * 100}% ${ay * 100}%, ${color}55 0deg 6deg, rgba(0,0,0,0) 6deg 18deg)`,
            maskImage: `radial-gradient(circle at ${ax * 100}% ${ay * 100}%, black 0%, transparent 70%)`,
            WebkitMaskImage: `radial-gradient(circle at ${ax * 100}% ${ay * 100}%, black 0%, transparent 70%)`,
          }}
        />
      );
    default:
      return null;
  }
};

/** Hộp chữ trên màn hình (on_screen_text) — mặc định ở đỉnh khung để không đè dải phụ đề */
const Caption: React.FC<{text: string; pos: string; sb: Storyboard; instant?: boolean}> = ({text, pos, sb, instant}) => {
  const f = useCurrentFrame();
  const u = unit(sb);
  const t = instant ? 1 : interpolate(f, [4, 12], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{zIndex: 950, alignItems: 'center', justifyContent: pos === 'bottom' ? 'flex-end' : pos === 'center' ? 'center' : 'flex-start', padding: `${sb.format === 'short' ? sb.height * 0.09 : 70 * u}px ${90 * u}px ${pos === 'bottom' ? 230 * u : 70 * u}px`, pointerEvents: 'none'}}>
      <div
        style={{
          fontFamily: theme.font,
          fontWeight: 800,
          fontSize: 58 * u,
          lineHeight: theme.lineHeight,
          color: theme.fg,
          background: theme.panel,
          padding: `${14 * u}px ${30 * u}px`,
          borderRadius: 12 * u,
          textAlign: 'center',
          opacity: t,
          transform: `translateY(${(1 - t) * 24 * u}px)`,
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

/** template_props.water → sân khấu rối nước (WaterStage.tsx); không có thì cảnh tách lớp như cũ */
export const AnimScene: React.FC<TemplateProps> = (props) =>
  props.scene.template_props.water ? <WaterStage {...props} /> : <LayeredScene {...props} />;

const LayeredScene: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = scene.template_props;
  const W = sb.width;
  const roles = sb.render?.block_roles ?? {};
  const blocks = sb.render?.timing_blocks ?? [];
  const layers = pArr<Bag>(p, 'layers').filter((l) => l && typeof l === 'object');
  const fxs = pArr<Bag>(p, 'fx').filter((x) => x && typeof x === 'object');
  const swarms = pArr<Bag>(p, 'swarm').filter((x) => x && typeof x === 'object');

  // Lời của từng lớp: theo vai (cột Vai của kịch bản) hoặc theo mã khối chỉ định
  const wordsOf = (l: Bag): TimingWord[] => {
    const role = pStr(l, 'role');
    const ids = new Set(pArr<string>(l, 'talk_blocks'));
    if (!role && !ids.size) return [];
    const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();
    return blocks
      .filter((b) => ids.has(b.block_id) || (role && roles[b.block_id] && norm(roles[b.block_id]) === norm(role)))
      .flatMap((b) => (b.words?.length ? b.words : [{text: '', start_frame: b.start_frame, end_frame: b.end_frame}]))
      .sort((a, b) => a.start_frame - b.start_frame);
  };

  // rung máy: fx kind "shake"
  let shake = '';
  for (const fx of fxs) {
    if (pStr(fx, 'kind') !== 'shake') continue;
    const from = num(fx.from, 0);
    const dur = num(fx.dur, 10);
    if (f >= from && f <= from + dur) {
      const k = interpolate(f, [from, from + dur], [1, 0], clamp) * 14;
      shake = ` translate(${(random(`${scene.scene_id}-sx-${f}`) - 0.5) * k}px, ${(random(`${scene.scene_id}-sy-${f}`) - 0.5) * k}px)`;
    }
  }
  const rewind = rewindOf(fxs, f, scene.scene_id);
  if (rewind) shake += ` translateX(${rewind.dx}px)`;
  const follow = camOf(p.cam, f, W, sb.height);
  // clip chuyển động có chiều sâu (pipelines/depth_motion.py): máy quay đã nằm trong clip, chỉ chừa 2% cho rung máy
  const motionFile = `assets/motion/${scene.scene_id}.mp4`;
  const deep = isBag(p.depth) && isAvailable(sb, motionFile);
  const cam = follow ? follow.transform : deep ? 'scale(1.02)' : cameraTransform(scene.camera_motion, f, scene.duration_frames, scene.scene_id);
  const scroll = pNum(p, 'bg_scroll', 0) ?? 0;
  const staticScene = {...scene, camera_motion: 'static' as const};

  let bg: React.ReactNode;
  if (deep) {
    bg = (
      <AbsoluteFill>
        <OffthreadVideo src={assetSrc(motionFile)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
    );
  } else if (scroll && isAvailable(sb, scene.asset.file)) {
    // nền cuộn: các ô lặp lật gương xen kẽ để mép nối liền
    const off = (((f / fps) * scroll * W) % (2 * W) + 2 * W) % (2 * W);
    bg = (
      <AbsoluteFill style={{overflow: 'hidden'}}>
        {[-1, 0, 1, 2].map((i) => (
          <Img
            key={i}
            src={assetSrc(scene.asset.file as string)}
            style={{position: 'absolute', top: 0, left: i * W - off, width: W, height: sb.height, objectFit: 'cover', transform: ((i % 2) + 2) % 2 === 1 ? 'scaleX(-1)' : undefined}}
          />
        ))}
      </AbsoluteFill>
    );
  } else {
    bg = <Media scene={staticScene} sb={sb} />;
  }
  // bg_zoom + bg_focus: cắt cận một vùng của ảnh nền (góc máy khác trên cùng một nền, không giật khung khi cắt cảnh)
  const zoom = pNum(p, 'bg_zoom', 0) ?? 0;
  if (zoom > 1 && !deep) {
    const [zx, zy] = pt(p.bg_focus, [0.5, 0.5]);
    bg = <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: `${zx * 100}% ${zy * 100}%`}}>{bg}</AbsoluteFill>;
  }
  const blur = pNum(p, 'bg_blur', 0) ?? 0;
  if (blur > 0) {
    bg = <AbsoluteFill style={{filter: `blur(${blur}px)`, transform: `scale(${1 + Math.min(0.12, blur / 120)})`}}>{bg}</AbsoluteFill>;
  }

  const allLabels = pArr<Bag>(p, 'labels').filter(isBag);
  const labels = allLabels.filter((l) => l.style !== 'chalk');
  const chalk = allLabels.filter((l) => l.style === 'chalk');
  const [zx, zy] = pt(p.bg_focus, [0.5, 0.5]);
  const seed = scene.scene_id;

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: theme.bg}}>
      {/* isolate: cảnh máy đứng yên không có transform → lớp nhân vật từng đè lên phụ đề (2026-12-12) */}
      <AbsoluteFill style={{isolation: 'isolate', transform: (cam === 'none' ? '' : cam) + shake || undefined, filter: rewind?.filter}}>
        {bg}
        {isBag(p.math) && <MathStage m={p.math} sb={sb} f={f} layer="bg" />}
        {fxs.filter((x) => pStr(x, 'kind') === 'rays').map((fx, i) => (
          <Fx key={`r${i}`} fx={fx} sb={sb} seed={`${scene.scene_id}-${i}`} />
        ))}
        {swarms.map((s, i) => (
          <Swarm key={`s${i}`} s={s} sb={sb} dur={scene.duration_frames} seed={`${scene.scene_id}-sw${i}`} />
        ))}
        {isBag(p.multi) && <Multi m={p.multi} sb={sb} seed={scene.scene_id} />}
        {isBag(p.rope) && <Rope r={p.rope} sb={sb} />}
        {p.scribble === true && <Scribble sb={sb} area={p.scribble_area} />}
        {isBag(p.paint) && <PaintStrokes p={p.paint} sb={sb} />}
        {isBag(p.fleet) && <Fleet m={p.fleet} sb={sb} seed={seed} />}
        {(Array.isArray(p.places) || Array.isArray(p.route)) && <Places places={p.places} route={p.route} sb={sb} scale={follow?.z ?? 1} z={pNum(p, 'places_z', 8) ?? 8} />}
        {isBag(p.screen) && <Screen s={p.screen} sb={sb} />}
        {isBag(p.tv) && <Tv t={p.tv} sb={sb} />}
        {labels.length > 0 && <Labels list={labels} sb={sb} zoom={{z: zoom > 1 ? zoom : 1, x: zx, y: zy}} seed={seed} dur={scene.duration_frames} />}
        {chalk.length > 0 && <ChalkLabels list={chalk} sb={sb} zoom={{z: zoom > 1 ? zoom : 1, x: zx, y: zy}} />}
        {isBag(p.hocba) && <HocBa h={p.hocba} sb={sb} />}
        {Array.isArray(p.pointers) && <Pointers list={(p.pointers as unknown[]).filter(isBag)} sb={sb} />}
        {isBag(p.mist) && <Mist m={p.mist} sb={sb} seed={seed} />}
        {isBag(p.smoke) && <Smoke s={p.smoke} sb={sb} seed={seed} />}
        {isBag(p.ripple) && <Ripple r={p.ripple} sb={sb} />}
        {Array.isArray(p.taps) && <Taps list={(p.taps as unknown[]).filter(isBag)} sb={sb} />}
        {isBag(p.snow) && <Snow s={p.snow} sb={sb} seed={seed} />}
        {isBag(p.phieu) && <Phieu p={p.phieu} sb={sb} />}
        {layers.map((l, i) => (
          <Layer key={i} l={l} idx={i} sb={sb} dur={scene.duration_frames} words={wordsOf(l)} sceneStart={scene.start_frame} />
        ))}
        {isBag(p.math) && <MathStage m={p.math} sb={sb} f={f} layer="items" />}
        {isBag(p.receipt) && <Receipt r={p.receipt} sb={sb} />}
        {Array.isArray(p.tags) && <Tags list={(p.tags as unknown[]).filter(isBag)} sb={sb} />}
        {p.night !== undefined && <NightShade v={p.night} />}
      </AbsoluteFill>
      {fxs.filter((x) => !['rays', 'shake'].includes(pStr(x, 'kind') ?? '')).map((fx, i) => (
        <Fx key={`f${i}`} fx={fx} sb={sb} seed={`${scene.scene_id}-f${i}`} />
      ))}
      {isBag(p.shadow_wipe) && <ShadowWipe s={p.shadow_wipe} sb={sb} />}
      {isBag(p.tracers) && <Tracers t={p.tracers} sb={sb} seed={seed} />}
      {p.heat === true && <Heat sb={sb} seed={seed} />}
      {isBag(p.order) && <OrderBar o={p.order} sb={sb} dur={scene.duration_frames} />}
      {isBag(p.doc_frame) && <DocFrame d={p.doc_frame} sb={sb} />}
      {isBag(p.scent) && <Scent s={p.scent} sb={sb} seed={scene.scene_id} />}
      {pStr(p, 'source_note') && <SourceNote text={pStr(p, 'source_note') as string} sb={sb} dur={scene.duration_frames} y={pNum(p, 'source_note_y', null)} size={pNum(p, 'source_note_size', null)} />}
      {scene.on_screen_text &&
        p.caption_hidden !== true &&
        (styledCaption(pStr(p, 'caption_style'), {text: scene.on_screen_text, sb, pos: pStr(p, 'caption_position', 'top') ?? 'top', tone: pStr(p, 'sticker_tone')}) ?? (
          <Caption text={scene.on_screen_text} pos={pStr(p, 'caption_position', 'top') ?? 'top'} sb={sb} instant={p.caption_instant === true} />
        ))}
    </AbsoluteFill>
  );
};
