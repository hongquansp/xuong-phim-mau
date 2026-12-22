import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {applyTheme, theme} from './lib/theme';

/**
 * Ảnh bìa YouTube — chữ tiếng Việt dựng bằng font thật (không để AI vẽ chữ, tránh sai dấu: STUDIO_RULES.md mục 5).
 * Hai khổ: video dài 1280×720 (Still "Thumbnail") · Shorts 1080×1920 (Still "ThumbnailShort", vertical: true) — kệ Shorts
 * trên kênh cắt ảnh bìa thành ô dọc, ảnh ngang 16:9 chỉ còn một dải giữa (lỗi ep10, ep13 — chủ kênh phát hiện 2026-12-07).
 * Props do scripts/render.mjs --thumbs tạo từ 04_youtube_seo.md (khối yt-thumb-text).
 */
export type ThumbnailProps = {
  /** Ảnh nền: đường dẫn trong thư mục tập, vd assets/broll/T05.png (public-dir = <tập>/assets) */
  bg: string | null;
  /** Chữ trên ảnh bìa (≤ 5 từ) */
  text: string;
  theme?: string | null;
  /** Phía đặt chữ */
  side?: 'left' | 'right';
  /** Dịch ảnh nền theo chiều ngang (−0,25…0,25 bề rộng; âm = sang trái), phóng vừa đủ để không hở mép — đẩy nhân vật ra xa phía có chữ */
  pan?: number;
  /** Khổ dọc Shorts 1080×1920: chữ căn giữa ở phần trên (y ≈ 11–45%, trong vùng kệ Shorts không cắt), nền tối dần từ trên xuống */
  vertical?: boolean;
  /** Hàng 5 ngôi sao ngay dưới chữ, N ngôi sáng (chỉ khổ dọc; thêm 2026-12-11 cho ep21). Không đặt = không có sao, như cũ */
  stars?: number;
  /** Cỡ chữ (px), khổ dọc và khổ ngang — đặt khi cỡ tự tính làm chữ rớt thêm dòng. Không đặt = tự tính như cũ */
  size?: number;
  /** Độ tối dải trên của khổ dọc, 0–1 (mặc định 1 = như cũ; 0,4 giữ được màu trời) */
  shade?: number;
};

// Chia chữ thành 1–3 dòng cân nhau
function lines(text: string): string[] {
  // Khối yt-thumb-text có xuống dòng sẵn → giữ đúng cách ngắt đó (thêm 2026-12-11, ep22)
  const manual = text.trim().split(/\n+/).map((l) => l.trim().toUpperCase()).filter(Boolean);
  if (manual.length > 1) return manual.slice(0, 3);
  const words = text.trim().replace(/\s+/g, ' ').toUpperCase().split(' ').filter(Boolean);
  if (words.length <= 2) return words.length === 2 && words.join(' ').length > 12 ? words : [words.join(' ')];
  const total = words.join(' ').length;
  const rows = total > 22 ? 3 : 2;
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && next.length > total / rows + 3 && out.length < rows - 1) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

export const Thumbnail: React.FC<ThumbnailProps> = ({bg, text, theme: themeName, side = 'left', pan = 0, vertical = false, stars, size: sizeOverride, shade = 1}) => {
  applyTheme(themeName);
  const ls = lines(text || '');
  const longest = Math.max(1, ...ls.map((l) => l.length));
  // Khổ ngang: --size cũng ghi đè được (thêm 2026-12-17, ep06 — dòng dài nhiều dấu bị cỡ tự tính làm rớt thêm dòng)
  const size = vertical ? Math.max(90, Math.min(170, Math.floor(960 / (longest * 0.62)))) : sizeOverride ?? Math.max(74, Math.min(150, Math.floor(1060 / (longest * 0.62))));
  const left = side === 'left';
  if (vertical) return <VerticalThumb bg={bg} ls={ls} size={sizeOverride ?? size} stars={stars} shade={shade} />;
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, fontFamily: theme.font}}>
      {bg ? <Img src={staticFile(bg.replace(/^assets\//, ''))} style={{width: '100%', height: '100%', objectFit: 'cover', transform: pan ? `translateX(${pan * 100}%) scale(${1 + 2 * Math.abs(pan)})` : undefined}} /> : null}
      <AbsoluteFill
        style={{
          background: `linear-gradient(${left ? '90deg' : '270deg'}, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.55) 38%, rgba(0,0,0,0.12) 66%, rgba(0,0,0,0) 80%)`,
        }}
      />
      <AbsoluteFill style={{justifyContent: 'center', alignItems: left ? 'flex-start' : 'flex-end', padding: '0 64px'}}>
        <div style={{maxWidth: '64%', textAlign: left ? 'left' : 'right'}}>
          {ls.map((l, i) => (
            <div
              key={i}
              style={{
                fontWeight: 800,
                fontSize: size,
                lineHeight: 1.08,
                letterSpacing: '-0.01em',
                color: i === ls.length - 1 ? theme.accent : theme.fg,
                WebkitTextStroke: `${Math.round(size / 18)}px rgba(0,0,0,0.9)`,
                paintOrder: 'stroke fill',
                textShadow: '0 8px 0 rgba(0,0,0,0.55), 0 0 36px rgba(0,0,0,0.65)',
                paddingTop: i === 0 ? size * 0.12 : 0,
              }}
            >
              {l}
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Khổ dọc Shorts: nền phủ kín, dải tối từ trên xuống, chữ căn giữa bắt đầu ở 11% chiều cao
const STAR = 'M50 4 L63.5 36.5 L98 39.5 L71.8 62.4 L79.8 96 L50 78 L20.2 96 L28.2 62.4 L2 39.5 L36.5 36.5 Z';
const VerticalThumb: React.FC<{bg: string | null; ls: string[]; size: number; stars?: number; shade: number}> = ({bg, ls, size, stars, shade}) => (
  <AbsoluteFill style={{backgroundColor: theme.bg, fontFamily: theme.font}}>
    {bg ? <Img src={staticFile(bg.replace(/^assets\//, ''))} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
    <AbsoluteFill style={{opacity: shade, background: 'linear-gradient(180deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.55) 26%, rgba(0,0,0,0.15) 46%, rgba(0,0,0,0) 58%)'}} />
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', padding: '212px 54px 0'}}>
      <div style={{maxWidth: '92%', textAlign: 'center'}}>
        {ls.map((l, i) => (
          <div
            key={i}
            style={{
              fontWeight: 800,
              fontSize: size,
              lineHeight: /[ạặậẹệịọộợụựỵẠẶẬẸỆỊỌỘỢỤỰỴ]/.test(l) && i < ls.length - 1 ? (/[\u0300\u0301\u0302\u0303\u0309]/.test(ls[i + 1].normalize('NFD')) ? 1.48 : 1.22) : 1.08, // dòng dưới có dấu trên thì giãn thêm (ep28 "MỘT / ĐÁNH"); dấu nặng ở dòng trên không chạm dòng dưới (ep25 "HỌC BẠ")
              letterSpacing: '-0.01em',
              color: i === ls.length - 1 ? theme.accent : theme.fg,
              WebkitTextStroke: `${Math.round(size / 18)}px rgba(0,0,0,0.9)`,
              paintOrder: 'stroke fill',
              textShadow: '0 10px 0 rgba(0,0,0,0.55), 0 0 44px rgba(0,0,0,0.7)',
              paddingTop: i === 0 ? size * 0.12 : 0,
            }}
          >
            {l}
          </div>
        ))}
        {stars === undefined ? null : (
          <div style={{display: 'flex', justifyContent: 'center', gap: 16, marginTop: 30}}>
            {[0, 1, 2, 3, 4].map((i) => (
              <svg key={i} width={124} height={124} viewBox="-8 -8 116 116" style={{filter: 'drop-shadow(0 8px 0 rgba(0,0,0,0.5))'}}>
                <path d={STAR} fill={i < stars ? '#FFC928' : 'rgba(40,30,24,0.82)'} stroke={i < stars ? 'rgba(0,0,0,0.9)' : '#fff'} strokeWidth={i < stars ? 8 : 5} strokeLinejoin="round" paintOrder="stroke" />
              </svg>
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);
