import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop, assetSrc, isAvailable} from '../components';
import {popIn} from '../lib/motion';
import {pArr, pObj, pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {Storyboard, TemplateProps} from '../lib/types';

const Panel: React.FC<{side: Record<string, unknown>; from: -1 | 1; sb: Storyboard; color: string}> = ({side, from, sb, color}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const t = interpolate(f, [0, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const asset = pStr(side, 'asset');
  return (
    <div
      style={{
        flex: 1,
        background: theme.panel,
        borderTop: `${8 * u}px solid ${color}`,
        borderRadius: 16 * u,
        padding: 36 * u,
        display: 'flex',
        flexDirection: 'column',
        gap: 18 * u,
        transform: `translateX(${(1 - t) * from * 120}%)`,
      }}
    >
      {asset && isAvailable(sb, asset) && (
        <Img src={assetSrc(asset)} style={{width: '100%', height: 220 * u, objectFit: 'cover', borderRadius: 10 * u}} />
      )}
      <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: 54 * u, color}}>{pStr(side, 'title', '')}</div>
      {pArr<string>(side, 'items').map((it, i) => {
        const s = popIn(f, fps, 10 + i * 6);
        return (
          <div key={i} style={{fontFamily: theme.font, fontSize: 38 * u, lineHeight: theme.lineHeight, color: theme.fg, opacity: s, transform: `translateY(${(1 - s) * 16 * u}px)`}}>
            • {it}
          </div>
        );
      })}
    </div>
  );
};

/** split_compare — props: left{title, items[], asset?}, right{…}, verdict? */
export const SplitCompare: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const verdict = pStr(p, 'verdict');
  const vAt = Math.round(scene.duration_frames * 0.65);
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', gap: 30 * u}}>
        <div style={{display: 'flex', flexDirection: sb.format === 'short' ? 'column' : 'row', gap: 40 * u}}>
          <Panel side={pObj(p, 'left')} from={-1} sb={sb} color={theme.accent2} />
          <Panel side={pObj(p, 'right')} from={1} sb={sb} color={theme.accent} />
        </div>
        {verdict && (
          <div
            style={{
              alignSelf: 'center',
              fontFamily: theme.font,
              fontWeight: 800,
              fontSize: 52 * u,
              color: '#000',
              background: theme.accent,
              padding: `${10 * u}px ${28 * u}px`,
              borderRadius: 10 * u,
              transform: `scale(${popIn(f, fps, vAt)})`,
            }}
          >
            {verdict}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
