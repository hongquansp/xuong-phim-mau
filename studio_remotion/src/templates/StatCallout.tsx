import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop, Media, SourceLine, isAvailable} from '../components';
import {popIn} from '../lib/motion';
import {firstNumber, pNum, pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/** stat_callout — props: value, prefix?, suffix?, decimals?, label, source (bắt buộc), fact_id
 *  value_text? — hiện NGUYÊN chuỗi (vd khoảng "300–500"), không đếm; cỡ chữ tự thu cho vừa một dòng */
export const StatCallout: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const value = pNum(p, 'value', firstNumber(scene.on_screen_text));
  const decimals = pNum(p, 'decimals', 0) ?? 0;
  const prefix = pStr(p, 'prefix', '');
  const suffix = pStr(p, 'suffix', '');
  const label = pStr(p, 'label', value === null ? scene.on_screen_text : null);
  const prog = interpolate(f, [4, 34], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const shown =
    value === null
      ? null
      : (value * prog).toLocaleString('vi-VN', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});
  const big = sb.format === 'short' ? 200 : 230;
  const valueText = pStr(p, 'value_text', null);
  return (
    <AbsoluteFill>
      {isAvailable(sb, scene.asset.file) ? <Media scene={scene} sb={sb} dim={0.72} /> : <Backdrop tone="accent" />}
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', alignItems: 'center', gap: 10 * u}}>
        {valueText ? (
          <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: big * u * Math.min(1, 4.5 / Math.max(1, valueText.length)), lineHeight: 1.05, color: theme.accent, textShadow: theme.textShadow, whiteSpace: 'nowrap', opacity: popIn(f, fps, 2), transform: `scale(${0.85 + 0.15 * popIn(f, fps, 2)})`}}>
            {valueText}
          </div>
        ) : shown !== null && (
          <div style={{fontFamily: theme.font, fontWeight: 800, fontSize: big * u, lineHeight: 1.05, color: theme.accent, textShadow: theme.textShadow, fontVariantNumeric: 'tabular-nums'}}>
            {prefix}
            {shown}
            {suffix}
          </div>
        )}
        {label && (
          <div
            style={{
              fontFamily: theme.font,
              fontWeight: 600,
              fontSize: 50 * u,
              lineHeight: theme.lineHeight,
              color: theme.fg,
              textAlign: 'center',
              maxWidth: '80%',
              opacity: popIn(f, fps, 10),
              transform: `translateY(${(1 - popIn(f, fps, 10)) * 20 * u}px)`,
            }}
          >
            {label}
          </div>
        )}
      </AbsoluteFill>
      <SourceLine text={pStr(p, 'source')} sb={sb} />
    </AbsoluteFill>
  );
};
