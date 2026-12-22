/**
 * Bộ mô phỏng khối Rubik 3x3 cho khuôn `rubik_cube` (thêm 2026-12-15).
 * Chép đúng quy ước của file hướng dẫn chủ kênh gửi (assets/_nguon/huong_dan_rubik_3x3.html của ep32):
 *   tọa độ x = R, y = U, z = F · MOVES = [trục, lớp, số phần tư theo hàm rot] · màu = chữ cái mặt gốc.
 * Xoay cả khối: y theo chiều U, x theo chiều R, z theo chiều F (mặt phải ra trước khi y).
 */
export type V3 = [number, number, number];
export type Face = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export type Sticker = {f: Face; n: V3};
export type Cubie = {home: V3; pos: V3; st: Sticker[]};
export type Move = {token: string; axis: number; layers: number[]; q: number};

const MOVES: Record<Face, [number, number, number]> = {R: [0, 1, -1], L: [0, -1, 1], U: [1, 1, -1], D: [1, -1, 1], F: [2, 1, -1], B: [2, -1, 1]};
const WHOLE: Record<string, [number, number]> = {x: [0, -1], y: [1, -1], z: [2, -1]};

export const NORM: Record<Face, V3> = {U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0]};

export function solved(): Cubie[] {
  const out: Cubie[] = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        if (!x && !y && !z) continue;
        const st: Sticker[] = [];
        if (x === 1) st.push({f: 'R', n: [1, 0, 0]});
        if (x === -1) st.push({f: 'L', n: [-1, 0, 0]});
        if (y === 1) st.push({f: 'U', n: [0, 1, 0]});
        if (y === -1) st.push({f: 'D', n: [0, -1, 0]});
        if (z === 1) st.push({f: 'F', n: [0, 0, 1]});
        if (z === -1) st.push({f: 'B', n: [0, 0, -1]});
        out.push({home: [x, y, z], pos: [x, y, z], st});
      }
  return out;
}

export const clone = (s: Cubie[]): Cubie[] => s.map((c) => ({home: c.home, pos: [...c.pos] as V3, st: c.st.map((t) => ({f: t.f, n: [...t.n] as V3}))}));

/** Xoay nguyên lần một phần tư (đúng hàm rot của file hướng dẫn) */
export function rot(v: V3, axis: number, q: number): V3 {
  let [x, y, z] = v;
  q = ((q % 4) + 4) % 4;
  for (let i = 0; i < q; i++) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [z, x] = [-x, z];
    else [x, y] = [-y, x];
  }
  return [x, y, z];
}

/** Xoay góc bất kỳ (độ), cùng chiều với rot khi góc = 90 · q */
export function rotA(v: V3, axis: number, deg: number): V3 {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const [x, y, z] = v;
  if (axis === 0) return [x, y * c - z * s, y * s + z * c];
  if (axis === 1) return [z * s + x * c, y, z * c - x * s];
  return [x * c - y * s, x * s + y * c, z];
}

/** Tách chuỗi công thức thành từng nước; hỗ trợ nhóm lặp "(R U R' U')x3" */
export function tokens(alg: string): string[] {
  const out: string[] = [];
  const re = /\(([^)]*)\)\s*[x×]\s*(\d+)|([RLUDFBxyz])(2'|'2|'|2)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(alg))) {
    if (m[1] !== undefined) for (let i = 0; i < Number(m[2]); i++) out.push(...tokens(m[1]));
    else out.push(m[3] + (m[4] ? (m[4].includes('2') ? '2' : "'") : ''));
  }
  return out;
}

export function parseMove(tok: string): Move {
  const f = tok[0];
  const amt = tok.includes('2') ? 2 : tok.includes("'") ? -1 : 1;
  if (f in WHOLE) {
    const [axis, q] = WHOLE[f];
    return {token: tok, axis, layers: [-1, 0, 1], q: q * amt};
  }
  const [axis, layer, q] = MOVES[f as Face];
  return {token: tok, axis, layers: [layer], q: q * amt};
}

export function applyMove(s: Cubie[], m: Move): Cubie[] {
  for (const c of s) {
    if (!m.layers.includes(c.pos[m.axis])) continue;
    c.pos = rot(c.pos, m.axis, m.q);
    for (const t of c.st) t.n = rot(t.n, m.axis, m.q);
  }
  return s;
}

export function applyAlg(s: Cubie[], alg: string): Cubie[] {
  for (const t of tokens(alg)) applyMove(s, parseMove(t));
  return s;
}

export const key = (c: Cubie) => c.st.map((t) => t.f).sort().join('');

/** Lật cạnh / vặn góc tại chỗ (mô phỏng khối lắp sai — không làm được bằng nước xoay): đổi vòng màu các ô của viên theo by */
export function twistCubie(s: Cubie[], k: string, by: number): Cubie[] {
  const want = k.toUpperCase().split('').sort().join('');
  const c = s.find((x) => key(x) === want);
  if (!c || c.st.length < 2) return s;
  const n = c.st.length, fs = c.st.map((t) => t.f);
  c.st.forEach((t, i) => (t.f = fs[(((i - by) % n) + n) % n]));
  return s;
}

/** Chọn viên theo chữ cái mặt gốc (không kể thứ tự): "DF" = cạnh trắng–đỏ, "DFR" = góc trắng–đỏ–xanh lá, "U" = tâm vàng.
 *  Từ khóa: centers · edges · corners · all · layer:<U|D|…> (viên đang nằm ở lớp đó, theo vị trí hiện tại)
 *  · at:x,y,z (viên đang nằm ở vị trí đó, x = phải, y = trên, z = trước, mỗi trục -1|0|1) */
export function select(s: Cubie[], sel: string[]): Set<Cubie> {
  const out = new Set<Cubie>();
  for (const raw of sel) {
    const w = raw.trim();
    if (w === 'all') s.forEach((c) => out.add(c));
    else if (w === 'centers') s.filter((c) => c.st.length === 1).forEach((c) => out.add(c));
    else if (w === 'edges') s.filter((c) => c.st.length === 2).forEach((c) => out.add(c));
    else if (w === 'corners') s.filter((c) => c.st.length === 3).forEach((c) => out.add(c));
    else if (w.startsWith('at:')) {
      const p = w.slice(3).split(',').map(Number);
      s.filter((c) => c.pos[0] === p[0] && c.pos[1] === p[1] && c.pos[2] === p[2]).forEach((c) => out.add(c));
    } else if (w.startsWith('layer:')) {
      const n = NORM[w.slice(6) as Face];
      const ax = n.findIndex((v) => v !== 0);
      s.filter((c) => c.pos[ax] === n[ax]).forEach((c) => out.add(c));
    } else {
      const k = w.toUpperCase().split('').sort().join('');
      s.filter((c) => key(c) === k).forEach((c) => out.add(c));
    }
  }
  return out;
}
