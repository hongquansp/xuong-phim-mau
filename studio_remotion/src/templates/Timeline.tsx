import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop} from '../components';
import {popIn} from '../lib/motion';
import {pArr, pNum, pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

type Ev = {date?: string; label?: string};

/** Lề hai đầu trục (%) để nhãn mốc đầu/cuối không tràn khỏi vùng an toàn */
const INSET = 9;

/** timeline — props: events[{date, label}], highlight_index? */
export const Timeline: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const events = pArr<Ev>(p, 'events');
  const hi = pNum(p, 'highlight_index', -1);
  const drawEnd = Math.max(20, Math.round(scene.duration_frames * 0.7));
  const prog = interpolate(f, [4, drawEnd], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
  const n = Math.max(1, events.length);
  const title = pStr(p, 'title', scene.on_screen_text);
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', gap: 80 * u}}>
        {title && <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 56 * u, color: theme.fg, textAlign: 'center'}}>{title}</div>}
        <div style={{position: 'relative', height: 260 * u, margin: `0 ${40 * u}px`}}>
          <div style={{position: 'absolute', top: 120 * u, left: `${INSET}%`, height: 6 * u, width: `${prog * (100 - 2 * INSET)}%`, background: theme.muted, borderRadius: 3 * u}} />
          {events.map((e, i) => {
            const x = n === 1 ? 0.5 : i / (n - 1);
            const reached = prog >= x - 0.001;
            const at = 4 + Math.round(x * (drawEnd - 4));
            const s = reached ? popIn(f, fps, at) : 0;
            const color = i === hi ? theme.accent : theme.accent2;
            return (
              <div key={i} style={{position: 'absolute', left: `${INSET + x * (100 - 2 * INSET)}%`, top: 0, transform: 'translateX(-50%)', width: 260 * u, textAlign: 'center', opacity: s}}>
                <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 40 * u, color, height: 90 * u}}>{e.date ?? ''}</div>
                <div style={{width: 34 * u, height: 34 * u, borderRadius: 17 * u, background: color, margin: '0 auto', transform: `scale(${s})`}} />
                <div style={{fontFamily: theme.font, fontSize: 30 * u, lineHeight: theme.lineHeight, color: theme.fg, marginTop: 18 * u}}>{e.label ?? ''}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
