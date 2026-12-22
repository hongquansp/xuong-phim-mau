import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {tr} from '../lib/i18n';
import {cameraTransform} from '../lib/motion';
import {theme, unit} from '../lib/theme';
import type {Scene, Storyboard} from '../lib/types';

const cover: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover'};

export const isAvailable = (sb: Storyboard, file: string | null): file is string =>
  !!file && (sb.render?.available_files ?? []).includes(file);

/** Đường dẫn trong storyboard ("assets/broll/S001.png") → URL trong public-dir (= thư mục assets của tập) */
export const assetSrc = (file: string) => staticFile(file.replace(/^assets\//, ''));

/** Nền gradient dùng cho cảnh chữ thuần */
export const Backdrop: React.FC<{tone?: 'dark' | 'accent'}> = ({tone = 'dark'}) => (
  <AbsoluteFill
    style={{
      background:
        tone === 'accent'
          ? `radial-gradient(circle at 30% 30%, #2b3a1a 0%, ${theme.bg} 70%)`
          : `radial-gradient(circle at 50% 35%, ${theme.bg2} 0%, ${theme.bg} 75%)`,
    }}
  />
);

/** Thay thế asset chưa có: bản nháp hiện mã cảnh + prompt để dễ soát */
export const Placeholder: React.FC<{scene: Scene; sb: Storyboard}> = ({scene, sb}) => {
  const u = unit(sb);
  const draft = sb.render?.draft ?? true;
  return (
    <AbsoluteFill style={{background: `repeating-linear-gradient(45deg, #121821 0 ${40 * u}px, #0e131a ${40 * u}px ${80 * u}px)`}}>
      {draft && (
        <AbsoluteFill style={{padding: `${110 * u}px ${90 * u}px`, justifyContent: 'flex-start', color: theme.muted, fontFamily: theme.font, fontSize: 22 * u}}>
          <div style={{color: theme.accent, fontWeight: 800, fontSize: 28 * u}}>
            {scene.scene_id} · THIẾU ASSET ({scene.asset.kind}) · {scene.asset.file ?? 'chưa đặt file'}
          </div>
          <div style={{marginTop: 8 * u, maxWidth: '80%', lineHeight: 1.35}}>{(scene.visual_asset_prompt ?? '').slice(0, 220)}</div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/** Ảnh/video nền của cảnh + chuyển động camera; thiếu file → Placeholder (hoặc nền gradient nếu cảnh chữ thuần) */
export const Media: React.FC<{scene: Scene; sb: Storyboard; dim?: number; file?: string | null}> = ({scene, sb, dim = 0, file}) => {
  const f = useCurrentFrame();
  // template_props.still_file: ảnh khung đầu của clip Veo — dùng thay khi clip (asset.file) chưa có; ảnh tĩnh thì luôn có chuyển động
  const still = typeof scene.template_props?.still_file === 'string' ? (scene.template_props.still_file as string) : null;
  const useStill = file === undefined && !isAvailable(sb, scene.asset.file) && isAvailable(sb, still);
  const path = useStill ? still : file === undefined ? scene.asset.file : file;
  const motion = useStill && scene.camera_motion === 'static' ? 'slow_zoom_in' : scene.camera_motion;
  const transform = cameraTransform(motion, f, scene.duration_frames, scene.scene_id);
  let inner: React.ReactNode;
  if (isAvailable(sb, path)) {
    inner = /\.(mp4|mov|webm|mkv|m4v)$/i.test(path) ? (
      <OffthreadVideo src={assetSrc(path)} muted style={cover} />
    ) : (
      <Img src={assetSrc(path)} style={cover} />
    );
  } else if (scene.asset.kind === 'text_only' || !path) {
    inner = <Backdrop />;
  } else {
    inner = <Placeholder scene={scene} sb={sb} />;
  }
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: theme.bg}}>
      <AbsoluteFill style={{transform}}>{inner}</AbsoluteFill>
      {dim > 0 && <AbsoluteFill style={{backgroundColor: `rgba(0,0,0,${dim})`}} />}
    </AbsoluteFill>
  );
};

/** Chữ lớn, từ được nhấn tô màu accent, hiện từng từ (theo mốc khung nếu có) */
export const KineticText: React.FC<{
  text: string;
  sb: Storyboard;
  size: number;
  highlight?: string[];
  wordFrames?: number[];
  stagger?: number;
  align?: 'center' | 'left';
  weight?: number;
  uppercase?: boolean;
}> = ({text, sb, size, highlight = [], wordFrames, stagger = 3, align = 'center', weight = 800, uppercase = false}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  // So khớp từ nhấn sau khi bỏ dấu câu ở CẢ hai phía ("ĐÁNH?" trong highlight_words vẫn khớp từ "ĐÁNH?")
  const cleanWord = (w: string) => w.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}%]/gu, '');
  const hl = highlight.map((h) => h.split(/\s+/).map(cleanWord));
  // "\n" trong text = xuống dòng chủ động (tránh ngắt dòng xấu ở khổ dọc)
  const words = text.replace(/\n/g, '   ').split(/[ \t]+/).filter(Boolean);
  return (
    <div
      style={{
        fontFamily: theme.font,
        fontWeight: weight,
        fontSize: size * u,
        lineHeight: theme.lineHeight,
        color: theme.fg,
        textAlign: align,
        textShadow: theme.textShadow,
        textTransform: uppercase ? 'uppercase' : undefined,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
        gap: `0 ${size * u * 0.28}px`,
      }}
    >
      {words.map((w, i) => {
        if (w === ' ') return <span key={i} style={{flexBasis: '100%', height: 0}} />;
        // thứ tự từ không tính dấu xuống dòng — để mốc từng từ của giọng không lệch sau chỗ ngắt dòng
        const wi = words.slice(0, i).filter((x) => x !== ' ').length;
        const start = wordFrames?.[wi] ?? wi * stagger;
        const s = spring({frame: f - start, fps, config: {damping: 14, stiffness: 180, mass: 0.6}});
        const clean = cleanWord(w);
        const isHl = clean !== '' && hl.some((h) => h.includes(clean));
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              opacity: interpolate(s, [0, 1], [0, 1]),
              transform: `translateY(${(1 - s) * 0.4 * size * u}px) scale(${0.9 + 0.1 * s})`,
              color: isHl ? theme.accent : undefined,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Dòng nguồn nhỏ ở đáy khung (bắt buộc cho số liệu) */
export const SourceLine: React.FC<{text: string | null; sb: Storyboard}> = ({text, sb}) => {
  const u = unit(sb);
  if (!text) return null;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'flex-start', padding: `0 ${60 * u}px ${sb.format === 'short' ? 420 * u : 48 * u}px`}}>
      <div style={{fontFamily: theme.font, fontSize: (sb.format === 'short' ? 20 : 26) * u, color: theme.muted, background: 'rgba(0,0,0,0.45)', padding: `${4 * u}px ${12 * u}px`, borderRadius: 6 * u}}>
        {tr(sb, 'source')}: {text}
      </div>
    </AbsoluteFill>
  );
};

/** Nhãn NHÁP ở góc trên trái */
export const DraftBadge: React.FC<{sb: Storyboard}> = ({sb}) => {
  const u = unit(sb);
  const reasons = [
    sb.timing_source !== 'measured' ? 'TIMING ƯỚC LƯỢNG' : null,
    sb.render?.missing_assets ? `THIẾU ${sb.render.missing_assets} ASSET` : null,
  ].filter(Boolean);
  return (
    <AbsoluteFill style={{padding: 24 * u, pointerEvents: 'none'}}>
      <div
        style={{
          alignSelf: 'flex-start',
          fontFamily: theme.font,
          fontWeight: 800,
          fontSize: 22 * u,
          color: '#000',
          background: theme.danger,
          padding: `${6 * u}px ${14 * u}px`,
          borderRadius: 6 * u,
        }}
      >
        NHÁP{reasons.length ? ` · ${reasons.join(' · ')}` : ''}
      </div>
    </AbsoluteFill>
  );
};
