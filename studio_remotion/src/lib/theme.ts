import {loadFont} from '@remotion/google-fonts/BeVietnamPro';
import {loadFont as loadDisplayFont} from '@remotion/google-fonts/Baloo2';
import THEMES_FILE from './themes.json';
import type {Storyboard} from './types';

// Be Vietnam Pro: đủ dấu tiếng Việt
const {fontFamily} = loadFont('normal', {weights: ['400', '600', '800'], subsets: ['vietnamese', 'latin']});

/** Font chữ trang trí tròn, đậm (Baloo 2, có dấu tiếng Việt) — chỉ dùng cho kiểu chữ "sticker" (components/StyledCaption.tsx) */
export const displayFont = loadDisplayFont('normal', {weights: ['800'], subsets: ['vietnamese', 'latin']}).fontFamily;

/** Font đã nạp sẵn — themes.json chỉ được chọn font trong bảng này */
const FONTS: Record<string, string> = {BeVietnamPro: fontFamily};

/** Theme gốc ("default") — không sửa: các tập cũ dựng lại phải ra đúng như cũ */
const DEFAULT_THEME = {
  font: fontFamily,
  bg: '#0b0f14',
  bg2: '#16202b',
  panel: 'rgba(10,14,20,0.82)',
  fg: '#f5f7fa',
  muted: '#a7b0bd',
  accent: '#ffcc00',
  accent2: '#3ddc97',
  danger: '#ff5a5f',
  textShadow: '0 4px 18px rgba(0,0,0,0.65)',
  lineHeight: 1.28, // đủ chỗ cho dấu tiếng Việt
};
export type Theme = typeof DEFAULT_THEME;
type ThemeDef = {description: string; font: string; colors: Partial<Omit<Theme, 'font'>>};
const THEMES = (THEMES_FILE as {themes: Record<string, ThemeDef>}).themes;

/** Theme đang dùng — các template đọc `theme.x` lúc dựng; Episode gọi applyTheme(sb.theme) trước khi dựng cảnh */
export const theme: Theme = {...DEFAULT_THEME};

/** Đặt theme theo tên (project.json → style.theme, storyboard.theme ghi đè). Tên lạ → báo lỗi, không lặng lẽ dùng default. */
export const applyTheme = (name?: string | null) => {
  const key = name || 'default';
  const def = THEMES[key];
  if (!def) throw new Error(`Không có theme "${key}" — các theme hiện có: ${Object.keys(THEMES).join(', ')} (studio_remotion/src/lib/themes.json)`);
  const font = FONTS[def.font];
  if (!font) throw new Error(`Theme "${key}" dùng font "${def.font}" chưa nạp — thêm vào FONTS trong src/lib/theme.ts`);
  Object.assign(theme, DEFAULT_THEME, def.colors, {font});
};

/** Đơn vị cỡ chữ: 1 = 1px ở cạnh ngắn 1080px */
export const unit = (sb: Pick<Storyboard, 'width' | 'height'>) => Math.min(sb.width, sb.height) / 1080;

/** Vùng an toàn (tỉ lệ khung): Shorts tránh giao diện YouTube ở dưới/phải/trên */
export const safeArea = (sb: Pick<Storyboard, 'format'>) =>
  sb.format === 'short' ? {top: 0.08, bottom: 0.2, left: 0.06, right: 0.12} : {top: 0.06, bottom: 0.06, left: 0.06, right: 0.06};

/** padding CSS theo vùng an toàn */
export const safePadding = (sb: Pick<Storyboard, 'format' | 'width' | 'height'>): string => {
  const s = safeArea(sb);
  return `${s.top * sb.height}px ${s.right * sb.width}px ${s.bottom * sb.height}px ${s.left * sb.width}px`;
};

/** Số khung cảnh trước được kéo dài nằm dưới cảnh sau khi có chuyển cảnh chồng hình */
export const TRANSITION_FRAMES = 8;
export const OVERLAP_TRANSITIONS = new Set(['crossfade', 'whip', 'zoom_through', 'slide_left', 'slide_up', 'glitch']);
