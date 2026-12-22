import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {KineticText, Media} from '../components';
import {popIn} from '../lib/motion';
import {pArr, pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/** Mọi từ đã hiện đủ từ khung 0 (KineticText tính mốc theo chỉ số từ) */
const SETTLED = Array.from({length: 64}, () => -40);

/**
 * hook_title — props: headline (≤ 7 từ), highlight_words[], kicker? (nhãn tên nhân vật/chủ đề, pill vàng phía trên), sub?,
 *              text_position? (short: bottom mặc định | top — đặt chữ ở 1/3 trên khi 1/3 dưới có mặt nhân vật)
 *
 * Khổ dọc (Shorts): chữ hook ĐỌC ĐƯỢC NGAY KHUNG 0 — người xem quyết định vuốt qua trong ~1 giây đầu
 * (ep02: 40,5% bỏ qua khi chữ còn hiện dần tới ~1 s). Ảnh nền giữ sáng, chỉ phủ dải tối chuyển sắc sau vùng chữ.
 */
export const HookTitle: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const headline = pStr(p, 'headline', scene.on_screen_text);
  const kicker = pStr(p, 'kicker');
  const sub = pStr(p, 'sub');
  const short = sb.format === 'short';
  const top = pStr(p, 'text_position', short ? 'bottom' : 'center') === 'top'; // video dài: center mặc định, top khi giữa khung có mặt người
  // Hiện đủ ngay, chỉ "thu" nhẹ từ 106% → 100% trong 8 khung để có chuyển động mà không mất chữ
  const settle = interpolate(f, [0, 8], [1.06, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill>
      <Media scene={scene} sb={sb} dim={short ? 0 : 0.4} />
      {short && (
        <AbsoluteFill style={{background: `linear-gradient(to ${top ? 'bottom' : 'top'}, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.5) 30%, rgba(0,0,0,0) 56%)`}} />
      )}
      {/* Khổ dọc: chữ ở 1/3 dưới (DNA) để không che chủ thể ở giữa khung — khổ ngang: giữa khung */}
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: top ? 'flex-start' : short ? 'flex-end' : 'center', alignItems: 'center', gap: 24 * u}}>
        {kicker && (
          <div
            style={{
              fontFamily: theme.font,
              fontWeight: 800,
              fontSize: (short ? 54 : 46) * u,
              lineHeight: 1.2,
              letterSpacing: 2 * u,
              textTransform: 'uppercase',
              color: '#1a1206',
              background: theme.accent,
              padding: `${8 * u}px ${28 * u}px`,
              borderRadius: 14 * u,
              boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
              transform: `scale(${settle})`,
            }}
          >
            {kicker}
          </div>
        )}
        {headline && (
          <div style={{transform: `scale(${settle})`}}>
            <KineticText
              text={headline}
              sb={sb}
              size={short ? 104 : 112}
              highlight={pArr<string>(p, 'highlight_words')}
              wordFrames={SETTLED}
              stagger={4}
              uppercase
            />
          </div>
        )}
        {sub && (
          <div style={{fontFamily: theme.font, fontWeight: 600, fontSize: 40 * u, color: theme.fg, opacity: popIn(f, fps, 12), textShadow: theme.textShadow, textAlign: 'center'}}>
            {sub}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
