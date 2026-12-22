// Chữ cố định mà khuôn dựng tự vẽ lên hình (không lấy từ storyboard) — theo ngôn ngữ của tập.
// render.mjs đặt sb.render.lang (brief `language` → project.json channel.language → "vi", xem _workflows/lib/lang.mjs).
// Nhãn chỉ có ở bản NHÁP (NHÁP, THIẾU ASSET, khung màn hình kết thúc) giữ tiếng Việt cho chủ kênh đọc.
import type {Storyboard} from './types';

const STRINGS = {
  vi: {
    source: 'Nguồn',
    chapter: 'CHƯƠNG',
    map_note: 'Sơ đồ minh họa, không theo tỉ lệ',
    legend_ta: 'Quân ta',
    legend_dich: 'Quân địch',
  },
  en: {
    source: 'Source',
    chapter: 'CHAPTER',
    map_note: 'Illustrative map, not to scale',
    legend_ta: 'Our side',
    legend_dich: 'Enemy',
  },
} as const;

export type I18nKey = keyof (typeof STRINGS)['vi'];

export const langOf = (sb: Storyboard): keyof typeof STRINGS => (sb.render?.lang === 'en' ? 'en' : 'vi');

/** Chữ cố định của khuôn dựng theo ngôn ngữ tập (ngôn ngữ chưa có bản dịch → tiếng Việt). */
export const tr = (sb: Storyboard, key: I18nKey): string => STRINGS[langOf(sb)][key];

/** Vai người dẫn (phụ đề không gắn nhãn tên người nói) — "Người dẫn" hoặc "Narrator". */
export const isNarrator = (name: string): boolean => /^(người dẫn|narrator)/i.test(name.normalize('NFC').trim());
