import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop, KineticText, SourceLine} from '../components';
import {popIn} from '../lib/motion';
import {pStr} from '../lib/props';
import {safePadding, theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/** quote_card — props: quote, author, role?, source */
export const QuoteCard: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const p = scene.template_props;
  const quote = pStr(p, 'quote', scene.on_screen_text) ?? '';
  const author = pStr(p, 'author');
  const role = pStr(p, 'role');
  const mark = spring({frame: f, fps, config: {damping: 12}});
  const tail = Math.max(10, Math.round(quote.split(/\s+/).length * 2) + 6);
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{padding: safePadding(sb), justifyContent: 'center', alignItems: 'center'}}>
        <div style={{maxWidth: sb.format === 'short' ? '90%' : '72%', display: 'flex', flexDirection: 'column', gap: 30 * u}}>
          <div style={{fontFamily: 'Georgia, serif', fontSize: 220 * u, lineHeight: 0.6, color: theme.accent, transform: `scale(${mark})`, transformOrigin: 'left top'}}>“</div>
          <KineticText text={quote} sb={sb} size={sb.format === 'short' ? 58 : 60} weight={600} stagger={2} align="left" />
          {author && (
            <div style={{fontFamily: theme.font, fontSize: 34 * u, color: theme.muted, opacity: popIn(f, fps, tail)}}>
              — <span style={{color: theme.fg, fontWeight: 800}}>{author}</span>
              {role ? `, ${role}` : ''}
            </div>
          )}
        </div>
      </AbsoluteFill>
      <SourceLine text={pStr(p, 'source')} sb={sb} />
    </AbsoluteFill>
  );
};
