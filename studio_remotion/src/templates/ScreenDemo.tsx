import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Media} from '../components';
import {pArr} from '../lib/props';
import type {TemplateProps} from '../lib/types';

type Focus = {at_frame: number; x: number; y: number; w: number; h: number};
const FULL: Focus = {at_frame: 0, x: 0, y: 0, w: 1, h: 1};

const zoomFor = (r: Focus) => {
  const scale = Math.min(2.5, 1 / Math.max(r.w, r.h, 0.01));
  return {scale, cx: r.x + r.w / 2, cy: r.y + r.h / 2};
};

/** screen_demo — props: focus[{at_frame, x, y, w, h}] (tỉ lệ 0–1, at_frame tính từ đầu cảnh), cursor? */
export const ScreenDemo: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const focus = pArr<Focus>(scene.template_props, 'focus').filter((r) => typeof r?.at_frame === 'number').sort((a, b) => a.at_frame - b.at_frame);
  const idx = focus.reduce((acc, r, i) => (r.at_frame <= f ? i : acc), -1);
  const prev = idx > 0 ? focus[idx - 1] : FULL;
  const cur = idx >= 0 ? focus[idx] : FULL;
  const s = idx >= 0 ? spring({frame: f - cur.at_frame, fps, config: {damping: 200}}) : 1;
  const a = zoomFor(prev);
  const b = zoomFor(cur);
  const scale = interpolate(s, [0, 1], [a.scale, b.scale]);
  const cx = interpolate(s, [0, 1], [a.cx, b.cx]);
  const cy = interpolate(s, [0, 1], [a.cy, b.cy]);
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <AbsoluteFill style={{transformOrigin: `${cx * 100}% ${cy * 100}%`, transform: `scale(${scale})`}}>
        <Media scene={{...scene, camera_motion: 'static'}} sb={sb} />
      </AbsoluteFill>
      {idx >= 0 && <AbsoluteFill style={{boxShadow: `inset 0 0 ${Math.min(sb.width, sb.height) * 0.25}px rgba(0,0,0,${0.55 * s})`}} />}
    </AbsoluteFill>
  );
};
