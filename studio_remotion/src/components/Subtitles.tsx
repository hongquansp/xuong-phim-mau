import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {isNarrator, langOf} from '../lib/i18n';
import {theme, unit} from '../lib/theme';
import type {Storyboard, TimingWord} from '../lib/types';

/**
 * Phụ đề cứng từng cụm 1–2 âm tiết, khớp mốc `words[]` của audio_timing (elevenlabs_tts.py synth → audio_sync.py).
 * Tự bật khi audio_timing có `words` — tập không có mốc từng từ thì không hiện gì.
 * Chỉ hiện trên cảnh ảnh/video nền (broll_fullscreen, screen_demo, battle_map) để không đè chữ lớn của các template khác.
 * Mặc định ở 70% chiều cao (Shorts) / 80% (video dài); cảnh nào chủ thể nằm đúng dải đó thì đặt template_props.subtitle_y.
 * Phim hoạt hình (kịch bản có cột Vai → render.block_roles): lời nhân vật có nhãn tên người nói phía trên; lời Người dẫn không có nhãn.
 * Kiểu phụ đề: storyboard.subtitle_style (cảnh ghi đè bằng template_props.subtitle_style) — "phrase" (mặc định, như cũ) |
 * "karaoke": cả cụm hiện trắng, TỪ ĐANG ĐỌC sáng vàng và nảy nhẹ (kiểu phụ đề phổ biến của Shorts).
 */
type ChunkWord = {text: string; start: number; end: number};
type Chunk = {text: string; start: number; end: number; words: ChunkWord[]};
const KARAOKE = '#FFE23A'; // vàng sáng — khác màu nhãn tên người nói (theme.accent)

// Tiếng Việt: mỗi token là 1 âm tiết — gộp tối đa 3 âm tiết. Từ ghép (join_next, do audio_sync.py đánh dấu theo
// subtitle_compounds.txt của tập) không bao giờ bị ngắt đôi; cho phép vượt tới HARD_* để giữ trọn một từ ghép.
// Tiếng Anh: mỗi token là 1 từ (từ dài hơn âm tiết Việt) — gộp tối đa 3 từ, nới giới hạn ký tự.
const LIMITS = {
  vi: {MAX_TOKENS: 3, MAX_CHARS: 15, HARD_TOKENS: 4, HARD_CHARS: 19},
  en: {MAX_TOKENS: 3, MAX_CHARS: 18, HARD_TOKENS: 4, HARD_CHARS: 22},
} as const;
const GAP_BREAK = 6; // khung — nghỉ dài hơn thì tách cụm
const HOLD_GAP = 10; // khung — nghỉ ngắn hơn thì giữ cụm cũ tới cụm sau (đỡ nhấp nháy)
const SHOW_ON = new Set(['broll_fullscreen', 'screen_demo', 'battle_map', 'anim_scene', 'rubik_cube']);

// Độ dài hiển thị — không tính dấu câu (dấu cuối cụm bị bỏ khi hiện)
const textLen = (ws: TimingWord[]) => ws.map((w) => w.text.replace(/[.,;:!?…"“”]/gu, '')).join(' ').length;

/** Các âm tiết của "đơn vị" bắt đầu ở i: cả từ ghép (theo join_next) hoặc 1 âm tiết */
const unitAt = (words: TimingWord[], i: number): TimingWord[] => {
  const u = [words[i]];
  while (u[u.length - 1].join_next && i + u.length < words.length) u.push(words[i + u.length]);
  return u;
};

export const buildChunks = (words: TimingWord[], lang: keyof typeof LIMITS = 'vi'): Chunk[] => {
  const {MAX_TOKENS, MAX_CHARS, HARD_TOKENS, HARD_CHARS} = LIMITS[lang];
  const out: Chunk[] = [];
  let cur: TimingWord[] = [];
  const flush = () => {
    if (!cur.length) return;
    const text = cur.map((w) => w.text).join(' ').replace(/[.,;:…"“”]+$/u, '');
    const words = cur.map((w, k) => ({text: k === cur.length - 1 ? w.text.replace(/[.,;:…"“”]+$/u, '') : w.text, start: w.start_frame, end: w.end_frame}));
    out.push({text, start: cur[0].start_frame, end: cur[cur.length - 1].end_frame, words});
    cur = [];
  };
  let i = 0;
  while (i < words.length) {
    const unit = unitAt(words, i);
    const merged = [...cur, ...unit];
    const prev = cur[cur.length - 1];
    const fits = merged.length <= MAX_TOKENS && textLen(merged) <= MAX_CHARS;
    // dấu câu cuối từ (kể cả khi sau đó là ngoặc kép đóng: plant." / does.") → tách cụm, không gộp sang câu sau
    const brokenBefore = prev && (/[.,;:!?…]["”’')]*$/u.test(prev.text) || unit[0].start_frame - prev.end_frame > GAP_BREAK);
    if (cur.length && (brokenBefore || !fits)) flush();
    cur.push(...unit);
    // Một từ ghép đứng riêng mà vẫn quá dài → chấp nhận (tối đa HARD_*), còn dài hơn nữa thì cắt theo âm tiết
    if (cur.length > HARD_TOKENS || textLen(cur) > HARD_CHARS) {
      const keep = cur;
      cur = [];
      for (const w of keep) {
        if (cur.length && (cur.length >= MAX_TOKENS || textLen([...cur, w]) > MAX_CHARS)) flush();
        cur.push(w);
      }
    }
    i += unit.length;
    const last = cur[cur.length - 1];
    if (/[.,;:!?…]$/u.test(last.text)) flush();
  }
  flush();
  // Giữ cụm trên màn tới cụm sau nếu khoảng nghỉ ngắn
  return out.map((c, i) => {
    const n = out[i + 1];
    return {...c, end: n && n.start - c.end <= HOLD_GAP ? n.start : c.end + 4};
  });
};

export const Subtitles: React.FC<{sb: Storyboard}> = ({sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lang = langOf(sb);
  const chunks = React.useMemo(() => buildChunks((sb.render?.timing_blocks ?? []).flatMap((b) => b.words ?? []), lang), [sb.render?.timing_blocks, lang]);
  if (!chunks.length) return null;
  const scene = sb.scenes.find((s) => f >= s.start_frame && f < s.start_frame + s.duration_frames);
  if (!scene || !SHOW_ON.has(scene.template_type)) return null;
  // template_props.subtitles === false: tắt phụ đề riêng cảnh đó (vd cảnh hiện nguyên câu thơ bằng chú thích lớn — tránh lặp chữ)
  if ((scene.template_props as Record<string, unknown>)?.subtitles === false) return null;
  const c = chunks.find((x) => f >= x.start && f < x.end);
  if (!c) return null;
  // Chữ chỉ còn giữ rốn từ cảnh trước (đã đọc xong) mà cảnh trước tắt phụ đề → không để lóe lên ở đầu cảnh này
  if (c.words[c.words.length - 1].end <= scene.start_frame) {
    const prev = sb.scenes.find((s) => c.start >= s.start_frame && c.start < s.start_frame + s.duration_frames);
    if (prev && (prev.template_props as Record<string, unknown>)?.subtitles === false) return null;
  }
  const u = unit(sb);
  const size = (sb.format === 'short' ? 74 : 64) * u;
  // template_props.subtitle_y (0–1): đặt riêng độ cao phụ đề cho cảnh có chủ thể nằm ở dải mặc định
  const yOverride = Number((scene.template_props as Record<string, unknown>)?.subtitle_y);
  const y = Number.isFinite(yOverride) && yOverride > 0 && yOverride < 1 ? yOverride : sb.format === 'short' ? 0.7 : 0.8;
  const s = spring({frame: f - c.start, fps, config: {damping: 12, stiffness: 220, mass: 0.5}});
  const tp = scene.template_props as Record<string, unknown>;
  const karaoke = (tp?.subtitle_style ?? sb.subtitle_style) === 'karaoke';
  // karaoke: từ đang đọc = từ cuối cùng đã bắt đầu (giữ sáng cả lúc nghỉ ngắn giữa hai từ)
  const active = karaoke ? c.words.reduce((k, w, i) => (f >= w.start ? i : k), -1) : -1;
  const roles = sb.render?.block_roles ?? {};
  const blk = (sb.render?.timing_blocks ?? []).find((b) => c.start >= b.start_frame && c.start <= b.end_frame);
  const speaker = blk ? roles[blk.block_id] : undefined;
  const showSpeaker = !!speaker && !isNarrator(speaker);
  const o = Math.max(3, 5 * u); // độ dày viền
  const outline = [
    [o, 0], [-o, 0], [0, o], [0, -o], [o, o], [-o, -o], [o, -o], [-o, o],
  ].map(([x, y]) => `${x}px ${y}px 0 #000`).join(', ');
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          top: `${y * sb.height}px`,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          transform: `translateY(-50%) scale(${0.82 + 0.18 * s})`,
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {showSpeaker && (
          <span
            style={{
              fontFamily: theme.font,
              fontWeight: 800,
              fontSize: size * 0.48,
              lineHeight: 1.3,
              color: '#1a1206',
              background: theme.accent,
              padding: `${4 * u}px ${16 * u}px ${2 * u}px`,
              borderRadius: 10 * u,
              marginBottom: 6 * u,
              boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
            }}
          >
            {speaker}
          </span>
        )}
        <span
          style={{
            fontFamily: theme.font,
            fontWeight: 800,
            fontSize: size,
            lineHeight: theme.lineHeight,
            color: '#fff',
            textShadow: `${outline}, 0 ${6 * u}px ${14 * u}px rgba(0,0,0,0.55)`,
            whiteSpace: 'nowrap',
          }}
        >
          {karaoke
            ? c.words.map((w, i) => {
                const on = i === active;
                // từ đang đọc phóng 1→1,1 (lò xo nhanh), giữ tới khi sang từ sau rồi thu lại êm.
                // Lề hai bên nới đúng phần chữ phình ra (ước bề ngang theo số ký tự) để không dính viền từ bên cạnh;
                // từ cũ thu lề cùng lúc từ mới nới → cả dòng trượt êm, không giật.
                const sp = (from: number) => (f >= from ? spring({frame: f - from, fps, config: {damping: 10, stiffness: 260, mass: 0.4}}) : 0);
                const next = c.words[i + 1]?.start;
                const pop = 1 + 0.1 * (sp(w.start) - (next !== undefined ? sp(next) : 0));
                const grow = Math.max(0, pop - 1) * w.text.length * 0.56 * size / 2;
                return (
                  <span key={i} style={{display: 'inline-block', margin: `0 ${0.17 * size + grow}px`, color: on ? KARAOKE : '#fff', opacity: i > active ? 0.82 : 1, transform: `scale(${Math.max(1, pop)})`}}>
                    {w.text}
                  </span>
                );
              })
            : c.text}
        </span>
      </div>
    </AbsoluteFill>
  );
};
