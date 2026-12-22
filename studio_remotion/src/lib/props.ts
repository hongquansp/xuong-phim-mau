// Đọc template_props an toàn: thiếu/sai kiểu → giá trị dự phòng, không làm hỏng cả video
type Bag = Record<string, unknown>;

export const pStr = (o: Bag, k: string, fallback: string | null = null): string | null =>
  typeof o[k] === 'string' && (o[k] as string).trim() ? (o[k] as string) : fallback;

export const pNum = (o: Bag, k: string, fallback: number | null = null): number | null =>
  typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : fallback;

export const pBool = (o: Bag, k: string, fallback = false): boolean => (typeof o[k] === 'boolean' ? (o[k] as boolean) : fallback);

export const pArr = <T = unknown>(o: Bag, k: string): T[] => (Array.isArray(o[k]) ? (o[k] as T[]) : []);

export const pObj = (o: Bag, k: string): Bag => (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? (o[k] as Bag) : {});

/** Số trong chuỗi chữ trên màn hình, vd "73%" → 73 (dự phòng cho stat_callout thiếu props) */
export const firstNumber = (s: string | null): number | null => {
  const m = s?.replace(/\./g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
