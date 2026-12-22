import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Backdrop, KineticText, Media, isAvailable} from '../components';
import {pArr, pStr} from '../lib/props';
import {safePadding} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/** talking_point — props: text (≤ 12 từ), emphasis[], background? (asset | solid | blur) */
export const TalkingPoint: React.FC<TemplateProps> = ({scene, sb}) => {
  const p = scene.template_props;
  const text = pStr(p, 'text', scene.on_screen_text) ?? scene.voice_text;
  const bg = pStr(p, 'background', isAvailable(sb, scene.asset.file) ? 'asset' : 'solid');

  // Khớp chữ với mốc từng từ của giọng đọc (khi audio_timing có words[] và số từ trùng khớp)
  const block = (sb.render?.timing_blocks ?? []).find((b) => b.block_id === scene.script_ref);
  const inScene = (block?.words ?? []).filter((w) => w.start_frame >= scene.start_frame && w.start_frame < scene.start_frame + scene.duration_frames);
  const nWords = text.split(/\s+/).filter(Boolean).length;
  const wordFrames = inScene.length === nWords ? inScene.map((w) => w.start_frame - scene.start_frame) : undefined;

  return (
    <AbsoluteFill>
      {bg === 'solid' ? (
        <Backdrop />
      ) : (
        <AbsoluteFill style={bg === 'blur' ? {filter: 'blur(18px)', transform: 'scale(1.08)'} : undefined}>
          <Media scene={scene} sb={sb} dim={0.6} />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', alignItems: 'center'}}>
        <div style={{maxWidth: sb.format === 'short' ? '92%' : '78%'}}>
          <KineticText text={text} sb={sb} size={sb.format === 'short' ? 76 : 80} highlight={pArr<string>(p, 'emphasis')} wordFrames={wordFrames} stagger={3} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
