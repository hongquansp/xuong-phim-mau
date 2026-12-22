import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {Media} from '../components';
import {styledCaption} from '../components/StyledCaption';
import {pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/**
 * broll_fullscreen — props: caption?, caption_position? (bottom | top | center),
 *                    badge? (nhãn cố định, vd "TRUYỀN THUYẾT" / "SỰ THẬT" — luôn ở đỉnh khung, hiện đủ ngay khung 0),
 *                    badge_tone? (legend = vàng · fact = chàm; mặc định legend)
 *                    caption_style? (box | sticker | alert) + sticker_tone? — components/StyledCaption.tsx
 */
const BADGE_TONES: Record<string, {bg: string; fg: string}> = {
  legend: {get bg() { return theme.accent; }, fg: '#1a1206'}, // đọc lúc dựng để theo theme đang dùng
  fact: {bg: '#1F4E5F', fg: '#F4EBD9'},
};

export const BrollFullscreen: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const u = unit(sb);
  const p = scene.template_props;
  const badge = pStr(p, 'badge');
  // on_screen_text trùng nhãn thì không lặp thành hộp chữ thứ hai trong dải phụ đề
  const caption = pStr(p, 'caption', badge && scene.on_screen_text?.trim().toUpperCase() === badge.trim().toUpperCase() ? null : scene.on_screen_text);
  const pos = pStr(p, 'caption_position', 'bottom');
  const tone = BADGE_TONES[pStr(p, 'badge_tone', 'legend') ?? 'legend'] ?? BADGE_TONES.legend;
  const t = interpolate(f, [4, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const short = sb.format === 'short';

  const captionBox = caption && (
    <div
      style={{
        fontFamily: theme.font,
        fontWeight: 800,
        fontSize: (short ? 62 : 58) * u,
        lineHeight: theme.lineHeight,
        color: theme.fg,
        background: theme.panel,
        padding: `${14 * u}px ${30 * u}px`,
        borderRadius: 12 * u,
        textAlign: 'center',
        maxWidth: '85%',
        whiteSpace: 'pre-line',
        opacity: t,
        transform: `translateY(${(1 - t) * 40 * u}px)`,
      }}
    >
      {caption}
    </div>
  );

  return (
    <AbsoluteFill>
      <Media scene={scene} sb={sb} />
      {badge && (
        <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'flex-start', alignItems: 'center', gap: 22 * u}}>
          {/* Nhãn hiện đủ ngay khung đầu cảnh — người xem nhận ra "luật chơi" trước khi nghe hết câu */}
          <div
            style={{
              fontFamily: theme.font,
              fontWeight: 800,
              fontSize: (short ? 50 : 42) * u,
              lineHeight: 1.35,
              letterSpacing: 3 * u,
              textTransform: 'uppercase',
              color: tone.fg,
              background: tone.bg,
              // đệm trên dày hơn để dấu chồng (Ề, Ế) không chạm mép
              padding: `${14 * u}px ${30 * u}px ${8 * u}px`,
              borderRadius: 14 * u,
              boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
            }}
          >
            {badge}
          </div>
          {pos === 'top' && !styledCaption(pStr(p, 'caption_style'), {text: caption ?? '', sb}) && captionBox}
        </AbsoluteFill>
      )}
      {caption && styledCaption(pStr(p, 'caption_style'), {text: caption, sb, pos: pos ?? 'bottom', tone: pStr(p, 'sticker_tone')})}
      {caption && !styledCaption(pStr(p, 'caption_style'), {text: caption, sb}) && !(badge && pos === 'top') && (
        <AbsoluteFill
          style={{
            padding: safePadding(sb),
            justifyContent: pos === 'top' ? 'flex-start' : pos === 'center' ? 'center' : 'flex-end',
            alignItems: 'center',
          }}
        >
          {captionBox}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
