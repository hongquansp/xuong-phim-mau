import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {Backdrop} from '../components';
import {tr} from '../lib/i18n';
import {pNum, pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/** chapter_card — props: number, title (dấu `\n` trong chuỗi = xuống dòng chủ động; cảnh 30–60 khung),
 *  wipe_out (mặc định true; false = không quét ra ở cuối — dùng khi cảnh sau vào bằng crossfade, để không lộ nền trống) */
export const ChapterCard: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const u = unit(sb);
  const d = scene.duration_frames;
  const p = scene.template_props;
  const num = pNum(p, 'number');
  const title = pStr(p, 'title', scene.on_screen_text ?? scene.chapter);
  const ease = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)} as const;
  const wipeIn = interpolate(f, [0, 10], [100, 0], ease);
  const wipeOut = p.wipe_out === false ? 0 : interpolate(f, [d - 8, d], [0, 100], ease);
  return (
    <AbsoluteFill style={{clipPath: `inset(0 ${wipeIn}% 0 ${wipeOut}%)`}}>
      <Backdrop tone="accent" />
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', alignItems: 'flex-start', paddingLeft: '12%'}}>
        {num !== null && (
          <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 64 * u, color: theme.accent, letterSpacing: 4 * u}}>
            {tr(sb, 'chapter')} {String(num).padStart(2, '0')}
          </div>
        )}
        <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 104 * u, lineHeight: 1.25, color: theme.fg, maxWidth: '80%', textShadow: theme.textShadow, whiteSpace: 'pre-line'}}>{title}</div>
        <div style={{marginTop: 24 * u, height: 10 * u, width: `${interpolate(f, [6, 22], [0, 30], ease)}%`, background: theme.accent, borderRadius: 5 * u}} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
