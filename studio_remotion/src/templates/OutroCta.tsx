import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop, Media, isAvailable} from '../components';
import {popIn} from '../lib/motion';
import {pStr} from '../lib/props';
import {theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

type Box = {x: number; y: number; w: number; h: number; label: string; round?: boolean};

// Vùng để TRỐNG cho phần tử màn hình kết thúc của YouTube (chỉ vẽ khung gợi ý ở bản nháp)
const LAYOUTS: Record<string, Box[]> = {
  video_left_subscribe_right: [
    {x: 0.07, y: 0.36, w: 0.4, h: 0.4, label: 'Video đề xuất'},
    {x: 0.64, y: 0.42, w: 0.16, h: 0.284, label: 'Đăng ký', round: true},
  ],
  two_videos: [
    {x: 0.06, y: 0.36, w: 0.4, h: 0.4, label: 'Video 1'},
    {x: 0.54, y: 0.36, w: 0.4, h: 0.4, label: 'Video 2'},
  ],
  video_center: [{x: 0.3, y: 0.34, w: 0.4, h: 0.4, label: 'Video đề xuất'}],
};

/** outro_cta — props: cta_text, next_video_hint, end_screen_layout */
export const OutroCta: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const cta = pStr(p, 'cta_text', scene.on_screen_text);
  const hint = pStr(p, 'next_video_hint');
  const boxes = sb.format === 'short' ? [] : LAYOUTS[pStr(p, 'end_screen_layout', 'video_left_subscribe_right') ?? ''] ?? [];
  const draft = sb.render?.draft ?? true;
  return (
    <AbsoluteFill>
      {isAvailable(sb, scene.asset.file) ? <Media scene={scene} sb={sb} dim={0.65} /> : <Backdrop />}
      <AbsoluteFill style={{alignItems: 'center', paddingTop: sb.height * 0.1, gap: 14 * u}}>
        {cta && (
          <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 72 * u, color: theme.fg, textAlign: 'center', maxWidth: '86%', textShadow: theme.textShadow, transform: `scale(${popIn(f, fps)})`}}>
            {cta}
          </div>
        )}
        {hint && <div style={{fontFamily: theme.font, fontSize: 36 * u, color: theme.accent, opacity: popIn(f, fps, 10)}}>{hint}</div>}
      </AbsoluteFill>
      {draft &&
        boxes.map((b, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: b.x * sb.width,
              top: b.y * sb.height,
              width: b.w * sb.width,
              height: b.h * sb.height,
              border: `${3 * u}px dashed ${theme.muted}`,
              borderRadius: b.round ? '50%' : 12 * u,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: theme.font,
              fontSize: 26 * u,
              color: theme.muted,
            }}
          >
            {b.label} (YouTube)
          </div>
        ))}
    </AbsoluteFill>
  );
};
