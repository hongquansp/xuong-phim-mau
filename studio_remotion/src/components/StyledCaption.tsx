import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {displayFont, theme, unit} from '../lib/theme';
import type {Storyboard} from '../lib/types';

/**
 * Kiểu chữ trên màn hình cho Shorts (on_screen_text / caption) — chọn bằng template_props.caption_style:
 *   "box"     hộp chữ tối như cũ (mặc định — tập cũ dựng lại không đổi)
 *   "sticker" chữ "hoa" kiểu gameshow/variety: viền màu + viền trắng + khối nổi + tô chuyển sắc + bóng đổ;
 *             từng chữ cái rơi xuống, xoay nhẹ rồi nảy (lò xo tắt dần), sau đó lắc lư nhẹ — dùng cho từ khóa,
 *             nhãn đề mục ("FIX 1"), tiếng hô ("EUREKA!"). Tông màu: template_props.sticker_tone (pink | blue | green | orange)
 *   "alert"   băng cảnh báo: dải sọc vàng–đen trên/dưới, chữ đỏ nghiêng, trượt vào và rung — dùng cho khoảnh khắc
 *             "toang", cảnh báo ("HISTORY BREAKING", "GOLF: CANCELLED")
 * Ý tưởng học từ bộ mẫu mã nguồn mở mg-styles-15 (MIT, kiểu "Variety Captions" / 花字) — viết lại cho khuôn của xưởng.
 */
export type CaptionStyle = 'box' | 'sticker' | 'alert';
export const CAPTION_STYLES: CaptionStyle[] = ['box', 'sticker', 'alert'];

const TONES = {
  pink: {fill: ['#FFFBD6', '#FFE23A', '#FF9A1F'], outer: '#FF3D7F', ext: '#A3124F'},
  blue: {fill: ['#F2FBFF', '#8FE0FF', '#2E8BFF'], outer: '#1D3FBF', ext: '#0E1F66'},
  green: {fill: ['#F6FFE8', '#C2F56A', '#3CC46B'], outer: '#1C7A45', ext: '#0B3D22'},
  orange: {fill: ['#FFF7E0', '#FFC94A', '#FF7A1F'], outer: '#C2410C', ext: '#6B1F05'},
} as const;
export type StickerTone = keyof typeof TONES;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const justify = (pos: string) => (pos === 'bottom' ? 'flex-end' : pos === 'center' ? 'center' : 'flex-start');
/** Vị trí theo vùng an toàn Shorts: trên ~8–10% khung, dưới chừa ~23% (giao diện YouTube + dải phụ đề) */
const padFor = (pos: string, u: number) => `${(pos === 'top' ? 120 : 70) * u}px ${70 * u}px ${pos === 'bottom' ? 440 * u : 70 * u}px`;

/** Cỡ chữ tự thu theo từ dài nhất và tổng số ký tự để vừa ~86% bề ngang */
const fitSize = (text: string, base: number, width: number, glyph: number) => {
  const words = text.split(/\s+/).filter(Boolean);
  const longest = Math.max(1, ...words.map((w) => Array.from(w).length));
  const total = Array.from(text.replace(/\s+/g, '')).length;
  return Math.min(base, (0.86 * width) / (glyph * longest), total > 14 ? base * 0.82 : base);
};

/** Chữ "hoa" kiểu sticker — mỗi chữ cái 4 lớp: khối nổi, viền màu, viền trắng, ruột tô chuyển sắc */
export const StickerText: React.FC<{text: string; sb: Storyboard; pos?: string; tone?: string | null; start?: number}> = ({text, sb, pos = 'top', tone, start = 3}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const c = TONES[(tone ?? 'pink') as StickerTone] ?? TONES.pink;
  const size = fitSize(text, 150 * u, sb.width, 0.64);
  const white = 0.075 * size;
  const outer = 0.07 * size;
  const extrude = 0.09 * size;
  const glyphStyle: React.CSSProperties = {fontFamily: displayFont, fontWeight: 800, fontSize: size, lineHeight: 1.05, whiteSpace: 'pre'};
  let ci = 0;
  return (
    <AbsoluteFill style={{zIndex: 950, alignItems: 'center', justifyContent: justify(pos), padding: padFor(pos, u), pointerEvents: 'none'}}>
      <div style={{textAlign: 'center', maxWidth: '92%', filter: `drop-shadow(0 ${12 * u}px ${11 * u}px rgba(0,0,0,0.36))`}}>
        {text.split(/\s+/).filter(Boolean).map((word, wi) => (
          <span key={wi} style={{display: 'inline-block', whiteSpace: 'nowrap', margin: `0 ${0.14 * size}px`}}>
            {Array.from(word).map((ch, k) => {
              const i = ci++;
              // vào: rơi từ trên xuống + xoay ±16° rồi nảy (lò xo tắt dần ζ≈0,5), mỗi chữ trễ 2 khung
              const s = spring({frame: f - (start + i * 1.5), fps, config: {damping: 11, stiffness: 240, mass: 0.5}}); // rơi gọn ~0,4 s — cảnh FIX chỉ dài 1,3–1,7 s
              const enter = interpolate(f - (start + i * 1.5), [0, 3], [0, 1], clamp);
              const hold = Math.min(1, Math.max(0, (f - (start + i * 1.5) - 10) / 10)); // lắc lư nhẹ sau khi vào
              const rot = (1 - s) * (i % 2 ? 16 : -16) + hold * 1.8 * Math.sin((f + i * 7) / 9);
              const dy = (1 - s) * -0.55 * size + hold * 3 * u * Math.sin((f + i * 5) / 11);
              const layer = (extra: React.CSSProperties): React.CSSProperties => ({...glyphStyle, position: 'absolute', left: 0, top: 0, ...extra});
              return (
                <span key={k} style={{display: 'inline-block', position: 'relative', opacity: enter, transform: `translateY(${dy}px) rotate(${rot}deg)`}}>
                  <span style={layer({top: extrude, color: c.ext, WebkitTextStroke: `${2 * (white + outer)}px ${c.ext}`})}>{ch}</span>
                  <span style={layer({color: c.outer, WebkitTextStroke: `${2 * (white + outer)}px ${c.outer}`})}>{ch}</span>
                  <span style={layer({color: '#fff', WebkitTextStroke: `${2 * white}px #fff`})}>{ch}</span>
                  <span
                    style={{
                      ...glyphStyle,
                      position: 'relative',
                      color: 'transparent',
                      backgroundImage: `linear-gradient(180deg, ${c.fill[0]} 8%, ${c.fill[1]} 52%, ${c.fill[2]} 100%)`,
                      WebkitBackgroundClip: 'text',
                      backgroundClip: 'text',
                    }}
                  >
                    {ch}
                  </span>
                </span>
              );
            })}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Băng cảnh báo — sọc vàng–đen trên/dưới, chữ đỏ nghiêng viền trắng; trượt vào từ trái, rung 10 khung đầu, nhấp nháy nhẹ */
export const AlertText: React.FC<{text: string; sb: Storyboard; pos?: string; start?: number}> = ({text, sb, pos = 'top', start = 2}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const t = f - start;
  const s = spring({frame: t, fps, config: {damping: 14, stiffness: 220, mass: 0.7}});
  // ưu tiên một dòng: thu theo tổng số ký tự (băng thấp, không lấn dải phụ đề), không nhỏ hơn 60% cỡ gốc
  const chars = Array.from(text).length;
  const size = Math.max(0.6 * 96 * u, Math.min(96 * u, (0.84 * sb.width) / (0.72 * chars), fitSize(text, 96 * u, sb.width, 0.66)));
  const shake = t >= 0 && t < 10 ? Math.sin(t * 2.6) * 7 * u * (1 - t / 10) : 0;
  const pulse = 1 + 0.025 * Math.max(0, Math.sin(t / 3.2)) * (t < 30 ? 1 : 0.4);
  const stripe = (flip: boolean): React.CSSProperties => ({
    height: 0.2 * size,
    background: `repeating-linear-gradient(${flip ? 45 : -45}deg, #FFD21F 0 ${26 * u}px, #141414 ${26 * u}px ${52 * u}px)`,
    backgroundPositionX: `${(flip ? -1 : 1) * t * 3 * u}px`,
  });
  const txt: React.CSSProperties = {fontFamily: theme.font, fontWeight: 800, fontSize: size, lineHeight: 1.12, letterSpacing: 0.01 * size, whiteSpace: 'pre-wrap', textAlign: 'center'};
  return (
    <AbsoluteFill style={{zIndex: 950, justifyContent: justify(pos), padding: padFor(pos, u), pointerEvents: 'none'}}>
      <div
        style={{
          width: '118%',
          marginLeft: '-9%',
          transform: `translateX(${(1 - s) * -120}%) translate(${shake}px, ${shake * 0.4}px) rotate(-4deg) scale(${pulse})`,
          boxShadow: `0 ${14 * u}px ${30 * u}px rgba(0,0,0,0.45)`,
        }}
      >
        <div style={stripe(false)} />
        <div style={{background: '#1a0d0d', padding: `${0.14 * size}px ${0.6 * size}px`, display: 'flex', justifyContent: 'center'}}>
          <div style={{position: 'relative', transform: 'skewX(-8deg)'}}>
            <div style={{...txt, position: 'absolute', inset: 0, color: '#fff', WebkitTextStroke: `${0.13 * size}px #fff`}}>{text}</div>
            <div
              style={{
                ...txt,
                position: 'relative',
                color: 'transparent',
                backgroundImage: 'linear-gradient(180deg, #FF8A8A 0%, #FF3030 45%, #C8001E 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              {text}
            </div>
          </div>
        </div>
        <div style={stripe(true)} />
      </div>
    </AbsoluteFill>
  );
};

/** Chọn kiểu chữ theo template_props.caption_style — trả null với "box" để template dùng hộp chữ sẵn có */
export const styledCaption = (style: string | null | undefined, props: {text: string; sb: Storyboard; pos?: string; tone?: string | null}) =>
  style === 'sticker' ? <StickerText {...props} /> : style === 'alert' ? <AlertText {...props} /> : null;
