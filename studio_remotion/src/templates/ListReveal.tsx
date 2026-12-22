import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop, Media, isAvailable} from '../components';
import {popIn} from '../lib/motion';
import {pArr, pBool, pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/** list_reveal — props: title?, items[] (3–5), numbered, reveal_frames?[] (khung tính từ đầu cảnh), max_width? (mặc định "85%") */
export const ListReveal: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const items = pArr<string>(p, 'items');
  const numbered = pBool(p, 'numbered', true);
  const given = pArr<number>(p, 'reveal_frames');
  const step = Math.max(6, Math.floor((scene.duration_frames * 0.6) / Math.max(1, items.length)));
  const at = (i: number) => (typeof given[i] === 'number' ? given[i] : 6 + i * step);
  const title = pStr(p, 'title', scene.on_screen_text);
  return (
    <AbsoluteFill>
      {isAvailable(sb, scene.asset.file) ? <Media scene={scene} sb={sb} dim={0.7} /> : <Backdrop />}
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', alignItems: 'center'}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 26 * u, minWidth: '55%', maxWidth: pStr(p, 'max_width') ?? '85%'}}>
          {title && <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 60 * u, color: theme.accent, opacity: popIn(f, fps)}}>{title}</div>}
          {items.map((it, i) => {
            const s = popIn(f, fps, at(i));
            return (
              <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24 * u, opacity: s, transform: `translateX(${(1 - s) * -40 * u}px)`}}>
                <div
                  style={{
                    minWidth: 64 * u,
                    height: 64 * u,
                    borderRadius: 32 * u,
                    background: theme.accent,
                    color: '#000',
                    fontFamily: theme.font,
                    fontWeight: 800,
                    fontSize: 34 * u,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {numbered ? i + 1 : '✓'}
                </div>
                <div style={{fontFamily: theme.font, fontWeight: 600, fontSize: 46 * u, lineHeight: theme.lineHeight, color: theme.fg, textShadow: theme.textShadow}}>{it}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
