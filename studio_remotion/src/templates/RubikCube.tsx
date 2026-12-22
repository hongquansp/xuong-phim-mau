import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame} from 'remotion';
import {Media} from '../components';
import {cameraTransform} from '../lib/motion';
import {pArr, pBool, pNum, pObj, pStr} from '../lib/props';
import {type Cubie, type Face, type V3, applyAlg, applyMove, key, parseMove, rotA, select, solved, tokens, twistCubie} from '../lib/rubik';
import {theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/**
 * rubik_cube — khối Rubik 3x3 dựng bằng mã (thêm 2026-12-15). Bộ mô phỏng: lib/rubik.ts
 * (đúng quy ước file hướng dẫn: x = R, y = U, z = F; y = xoay cả khối theo chiều U, mặt phải ra trước).
 * MỌI MỐC KHUNG TÍNH TỪ ĐẦU CẢNH.
 * Khối:
 *   setup        chuỗi nước áp từ khối nguyên màu trước khi cảnh bắt đầu (vd chuỗi xáo + phần lời giải đã làm)
 *   twist[]      {c: "UF" | "UFR", by} lật cạnh / vặn góc tại chỗ sau setup (khối lắp sai — không làm được bằng nước xoay)
 *   moves[]      {m: "R" | "U'" | "y" …, at, dur?} (dur mặc định 9; nửa vòng 13; xoay cả khối 14)
 *   play         {alg, from, to} — chạy nhanh cả chuỗi nước, chia đều từ khung from tới to (cảnh tua nhanh)
 *   pop          {c, at, dur? (36), fix? (1)} — cạy một viên ra, lật/vặn lại `fix` nấc ở giữa chừng, lắp vào
 *   cube?        false = ẩn khối chính (cảnh chỉ có thẻ công thức, bánh mì kẹp, bảng ô)
 * Tô sáng (đổi theo `phases`):
 *   hl[]         viên làm nổi viền trắng (chữ cái mặt gốc: "DF" cạnh trắng–đỏ, "DFR" góc; centers | edges | corners | all |
 *                layer:U | at:x,y,z) · hl_from? khung bắt đầu · ok[] viền xanh (đã đúng) · bad[] viền đỏ (sai/kẹt)
 *   grey         "rest" = tô xám mọi viên ngoài hl/ok/bad (hình kiểm tra) · hoặc danh sách viên cần tô xám
 *   phases[]     {at, hl?, ok?, bad?, grey?} — từ khung at đổi các tô sáng trên (một cảnh nhiều nhịp chỉ)
 * Góc nhìn: explode? (0–1, explode_in? = false: tách sẵn) · yaw?, pitch? (mặc định -32, 26) · bottom? nhìn mặt đáy ·
 *   pos? [x,y] · scale? · spin? độ xoay thêm quanh trục đứng (+ spin_from?) · bg_dim? (cảnh có ảnh nền asset.file:
 *   khối và ảnh cùng chuyển động theo camera_motion)
 * Lớp phủ:
 *   arrows?      mặc định true: mũi tên chỉ chiều nước · strip? (mặc định true) + strip_label? dải chữ cái góc trên phải + strip_from? (chỉ hiện từ nước thứ n)
 *   big_move?    true | {pos:[x,y]}: chữ cái + tên nước đang làm cỡ lớn (cảnh xáo khối làm theo)
 *   move_names?  {"R": "phải lên", …} tên đọc của từng nước (cho big_move và card)
 *   counter?     {label, at: [khung…], of?, from?} — "Lượt 2/4"
 *   top2d?       sơ đồ phẳng mặt trên bên phải khối: "all" | "edges" (góc tô xám) | "corners" (cạnh tô xám)
 *                + top2d_dots? chấm màu tâm 4 mặt bên · top2d_arrows? [[[i,j],[i,j]]…] mũi tên giữa các ô (i: -1 trái → 1 phải,
 *                j: -1 sau → 1 trước) · top2d_pos? [x,y] góc trên trái
 *   panels[]     nhiều khối nhỏ thay khối chính: {setup?, twist?, hl?, ok?, bad?, grey?, label?, label_color?, colors?, from?,
 *                bottom?, top2d?, dots?, arrows?}
 *   stepbar?     {labels[], active?, done?, from?, done_at?} thanh các bước ở đáy khung
 *   card?        {title?, rows: [{label?, alg?, text?, at?: [khung mỗi nước], from?, glow?: [từ, tới] viền sáng}], names? (mặc định true),
 *                layout?: "table"} — dải dài tự co cột
 *   sandwich?    {top?, mid, bottom?, top_at?, mid_at?, bottom_at?, mid_label?} hai lát bánh mì kẹp một dải công thức
 *   loop?        {stops: 6, done?: 0, at?: [khung mỗi lần tiến một trạm], pos?: [x,y], size?} vòng quanh khu phố, nhà ở trạm 0
 *   tags[]       {text, at: [x,y], from?, to?, color?: red|green|accent|fg|#hex, size?, solid?} chữ nổi trên hình
 *   confetti_at? khung bắn giấy màu · caption_from? khung hiện thẻ on_screen_text · caption_position? top | bottom
 *   colors?      đổi màu mặt (vd khối xếp màu khác) {U: "#…", …}
 * Khối 2x2 (thêm 2026-12-18, ep44): mini? true = chỉ 8 viên góc khép sát (khối 2x2; bộ mô phỏng 3x3 giữ nguyên, viên cạnh/tâm
 *   không vẽ) · hoặc {at, dur? (54)}: từ khung at, viên cạnh + tâm bay ra ngoài và mờ đi (nửa đầu), 8 viên góc khép lại (nửa sau).
 *   Áp cho khối chính, panels (pn.mini? ghi đè) và top2d (lưới 2×2).
 */
const COLORS: Record<Face, string> = {U: '#FFD21F', D: '#F4F4EF', F: '#E0312B', B: '#FF8C1A', R: '#1FAF4B', L: '#1D5FD9'};
const GREY = '#59606b';
const BODY = '#121417';
const DIRS: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const eq = (a: V3, b: V3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const isWhole = (m: string) => 'xyz'.includes(m[0]);

type Bag = Record<string, unknown>;
type MoveSpec = {m: string; at: number; dur?: number};
type Anim = {axis: number; layers: number[]; deg: number} | null;
type View = {yaw: number; pitch: number; cx: number; cy: number; size: number};
type Twist = {c: string; by: number};
type Pop = {c: string; at: number; dur?: number; fix?: number};
type Outline = {sel: string[]; color: string; alpha: number};

const durOf = (m: string, d?: number) => d ?? (isWhole(m) ? 14 : m.includes('2') ? 13 : 9);
const colorOf = (c?: string) =>
  !c ? theme.accent : c === 'red' ? theme.danger : c === 'green' ? theme.accent2 : c === 'accent' ? theme.accent : c === 'fg' ? theme.fg : c;

/** Trạng thái tại khung f: các nước đã xong áp hẳn, nước đang chạy trả về góc dở dang */
function stateAt(setup: string, moves: MoveSpec[], f: number, twist: Twist[] = [], pop?: Pop | null): {s: Cubie[]; anim: Anim; cur: number} {
  const s = applyAlg(solved(), setup);
  for (const t of twist) twistCubie(s, t.c, t.by);
  let anim: Anim = null, cur = -1;
  moves.forEach((mv, i) => {
    const d = durOf(mv.m, mv.dur);
    const m = parseMove(mv.m);
    if (f >= mv.at + d) applyMove(s, m);
    else if (f >= mv.at) {
      const t = interpolate(f, [mv.at, mv.at + d], [0, 1], {easing: Easing.inOut(Easing.cubic), ...clamp});
      anim = {axis: m.axis, layers: m.layers, deg: 90 * m.q * t};
      cur = i;
    }
  });
  if (pop && f >= pop.at + (pop.dur ?? 36) / 2) twistCubie(s, pop.c, pop.fix ?? 1);
  return {s, anim, cur};
}

function project(p: V3, v: View): [number, number, number] {
  const q = rotA(rotA(p, 1, v.yaw), 0, v.pitch);
  const D = 9, k = D / (D - q[2]);
  return [v.cx + q[0] * k * v.size, v.cy - q[1] * k * v.size, q[2]];
}

/** Ô màu bo góc trong mặt phẳng của mặt khối (bo theo phối cảnh, không dùng viền dày — viền dày làm các ô mặt trên dính nhau) */
const ROUND: [number, number][] = (() => {
  const h = 0.41, r = 0.1, out: [number, number][] = [];
  const cs: [number, number, number][] = [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]];
  for (const [sx, sy, a0] of cs)
    for (let k = 0; k <= 4; k++) {
      const a = ((a0 + (90 * k) / 4) * Math.PI) / 180;
      out.push([sx * (h - r) + r * Math.cos(a), sy * (h - r) + r * Math.sin(a)]);
    }
  return out;
})();

const poly = (pts: [number, number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/** Mức 2x2 tại khung f: 0 = khối 3x3, 1 = khối 2x2 (chỉ 8 góc khép sát). mini: true | {at, dur?} */
function miniAt(raw: unknown, f: number): number {
  if (raw === true) return 1;
  if (raw && typeof raw === 'object' && typeof (raw as Bag).at === 'number') {
    const at = (raw as Bag).at as number, d = ((raw as Bag).dur as number) ?? 54;
    return interpolate(f, [at, at + d], [0, 1], clamp);
  }
  return 0;
}
/** Hệ số vị trí viên góc theo mức 2x2 (1 → 0,5) và độ bay ra của viên cạnh/tâm (0 → 1) */
const cornerK = (m: number) => 1 - 0.5 * Easing.inOut(Easing.cubic)(Math.min(1, Math.max(0, (m - 0.45) / 0.55)));
const flyOut = (m: number) => Easing.in(Easing.cubic)(Math.min(1, Math.max(0, m / 0.55)));

/** Mũi tên chiều xoay, vẽ trên mặt trước (tọa độ khối); k = hệ số vị trí viên góc (1: khối 3x3, 0,5: khối 2x2) */
function arrowPath(tok: string, k = 1): {pts: V3[]; two: boolean} | null {
  const f = tok[0], inv = tok.includes("'"), two = tok.includes('2');
  const Z = k + 0.58, L = k + 0.42;
  let pts: V3[] = [];
  const line = (a: V3, b: V3) => Array.from({length: 13}, (_, i) => add(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], i / 12));
  if (f === 'R') pts = line([k, -L, Z], [k, L, Z]);
  else if (f === 'L') pts = line([-k, L, Z], [-k, -L, Z]);
  else if (f === 'U') pts = line([L, k, Z], [-L, k, Z]);
  else if (f === 'D') pts = line([-L, -k, Z], [L, -k, Z]);
  else if (f === 'F')
    pts = Array.from({length: 25}, (_, i) => {
      const a = ((150 - (210 * i) / 24) * Math.PI) / 180;
      return [1.12 * k * Math.cos(a), 1.12 * k * Math.sin(a), Z] as V3;
    });
  else if (f === 'y')
    pts = Array.from({length: 25}, (_, i) => {
      const a = ((62 - (124 * i) / 24) * Math.PI) / 180;
      const r = 0.55 + 1.5 * k;
      return [r * Math.sin(a), -(0.32 + 1.4 * k), r * Math.cos(a)] as V3;
    });
  else return null;
  if (inv) pts.reverse();
  return {pts, two};
}

const CubeSvg: React.FC<{
  setup: string; moves: MoveSpec[]; f: number; view: View; outlines: Outline[]; grey: string[] | 'rest' | null;
  explode: number; arrows: boolean; colors: Record<Face, string>; twist?: Twist[]; pop?: Pop | null; mini?: number;
}> = ({setup, moves, f, view, outlines, grey, explode, arrows, colors, twist = [], pop = null, mini = 0}) => {
  const {s, anim} = stateAt(setup, moves, f, twist, pop);
  const kC = cornerK(mini), fly = flyOut(mini);
  const isCornerC = (c: Cubie) => c.pos.every((v) => v !== 0);
  const sets = outlines.map((o) => ({set: select(s, o.sel), color: o.color, alpha: o.alpha}));
  const lit = new Set<Cubie>();
  sets.forEach((x) => x.set.forEach((c) => lit.add(c)));
  const greySet = grey === 'rest' ? new Set(s.filter((c) => !lit.has(c))) : select(s, grey ?? []);
  const popKey = pop ? pop.c.toUpperCase().split('').sort().join('') : null;
  const popK = pop ? Math.sin(Math.PI * interpolate(f, [pop.at, pop.at + (pop.dur ?? 36)], [0, 1], clamp)) * 1.5 : 0;
  const H = 0.47;
  type Item = {z: number; el: React.ReactNode[]};
  const items: Item[] = [];
  for (const c of s) {
    const corner = isCornerC(c);
    // khối 2x2: viên cạnh/tâm bay ra rồi biến mất; viên góc khép vào (vị trí × kC)
    if (!corner && fly >= 1) continue;
    const moving = anim && anim.layers.includes(c.pos[anim.axis]);
    const tr = (p: V3): V3 => (moving && anim ? rotA(p, anim.axis, anim.deg) : p);
    const k0 = corner ? kC : 1 + 2.6 * fly;
    const base = add([c.pos[0] * k0, c.pos[1] * k0, c.pos[2] * k0], c.pos, explode * 0.55 + (popKey && key(c) === popKey ? popK : 0));
    const op = corner ? 1 : 1 - fly;
    const center = project(tr(base), view);
    const faces: {z: number; el: React.ReactNode}[] = [];
    const ring = sets.find((x) => x.set.has(c) && x.alpha > 0);
    DIRS.forEach((d, di) => {
      const ax = d.findIndex((v) => v !== 0);
      const [b1, b2] = [0, 1, 2].filter((i) => i !== ax);
      const u2: V3 = [0, 0, 0], w2: V3 = [0, 0, 0];
      u2[b1] = 1;
      w2[b2] = 1;
      const fc = add(base, d, 0.5);
      const corner = (a: number, b: number, h: number) => tr(add(add(fc, u2, a * h), w2, b * h));
      // mặt quay về phía người xem?
      const nV = rotA(rotA(tr(d), 1, view.yaw), 0, view.pitch);
      const cV = rotA(rotA(tr(fc), 1, view.yaw), 0, view.pitch);
      const toCam: V3 = [-cV[0], -cV[1], 9 - cV[2]];
      if (nV[0] * toCam[0] + nV[1] * toCam[1] + nV[2] * toCam[2] <= 0) return;
      const quad = [corner(-1, -1, H), corner(1, -1, H), corner(1, 1, H), corner(-1, 1, H)].map((p) => project(p, view));
      const st = c.st.find((t) => eq(t.n, d));
      const els: React.ReactNode[] = [<polygon key={`b${di}`} points={poly(quad)} fill={BODY} stroke="#000" strokeWidth={view.size * 0.02} strokeLinejoin="round" />];
      if (st) {
        const sq = ROUND.map(([a, b]) => project(corner(a, b, 1), view));
        const fill = greySet.has(c) ? GREY : colors[st.f];
        els.push(<polygon key={`s${di}`} points={poly(sq)} fill={fill} stroke={fill} strokeWidth={view.size * 0.015} strokeLinejoin="round" />);
        if (ring)
          els.push(<polygon key={`h${di}`} points={poly(quad)} fill="none" stroke={ring.color} strokeOpacity={ring.alpha} strokeWidth={view.size * 0.09} strokeLinejoin="round" />);
      }
      faces.push({z: (quad[0][2] + quad[1][2] + quad[2][2] + quad[3][2]) / 4, el: <g key={`f${di}`}>{els}</g>});
    });
    faces.sort((a, b) => a.z - b.z);
    items.push({z: center[2], el: op < 1 ? [<g key="op" opacity={op}>{faces.map((x) => x.el)}</g>] : faces.map((x) => x.el)});
  }
  items.sort((a, b) => a.z - b.z);
  // mũi tên của nước đang chạy hoặc sắp chạy (8 khung trước)
  let arrow: React.ReactNode = null;
  if (arrows) {
    const i = moves.findIndex((mv) => f >= mv.at - 8 && f < mv.at + durOf(mv.m, mv.dur) + 4);
    if (i >= 0) {
      const mv = moves[i];
      const ap = arrowPath(mv.m, kC);
      if (ap) {
        const a = interpolate(f, [mv.at - 8, mv.at - 2, mv.at + durOf(mv.m, mv.dur), mv.at + durOf(mv.m, mv.dur) + 4], [0, 1, 1, 0], clamp);
        const pp = ap.pts.map((p) => project(p, view));
        const [tx, ty] = pp[pp.length - 1], [bx, by] = pp[pp.length - 3];
        const ang = Math.atan2(ty - by, tx - bx), hs = view.size * 0.42;
        const head = `${tx + Math.cos(ang) * hs * 0.35},${ty + Math.sin(ang) * hs * 0.35} ${tx + Math.cos(ang + 2.5) * hs},${ty + Math.sin(ang + 2.5) * hs} ${tx + Math.cos(ang - 2.5) * hs},${ty + Math.sin(ang - 2.5) * hs}`;
        const d = 'M' + pp.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L');
        arrow = (
          <g opacity={a}>
            <path d={d} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth={view.size * 0.24} strokeLinecap="round" strokeLinejoin="round" />
            <polygon points={head} fill="rgba(0,0,0,0.55)" stroke="rgba(0,0,0,0.55)" strokeWidth={view.size * 0.1} strokeLinejoin="round" />
            <path d={d} fill="none" stroke="#ffffff" strokeWidth={view.size * 0.13} strokeLinecap="round" strokeLinejoin="round" />
            <polygon points={head} fill="#ffffff" />
            {ap.two && (
              <text x={pp[0][0]} y={pp[0][1]} fill="#ffffff" stroke="rgba(0,0,0,0.6)" strokeWidth={view.size * 0.04} paintOrder="stroke" fontFamily={theme.font} fontWeight={800} fontSize={view.size * 0.62} textAnchor="middle" dominantBaseline="middle">
                ×2
              </text>
            )}
          </g>
        );
      }
    }
  }
  return (
    <g>
      {items.map((it, k) => (
        <g key={k}>{it.el}</g>
      ))}
      {arrow}
    </g>
  );
};

/** Mũi tên trắng viền đen giữa hai điểm của sơ đồ phẳng */
const FlatArrow: React.FC<{x1: number; y1: number; x2: number; y2: number; cell: number}> = ({x1, y1, x2, y2, cell}) => {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const sx = x1 + ux * cell * 0.3, sy = y1 + uy * cell * 0.3, ex = x2 - ux * cell * 0.3, ey = y2 - uy * cell * 0.3;
  const hs = cell * 0.22;
  return (
    <g>
      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="#000" strokeOpacity={0.6} strokeWidth={cell * 0.16} strokeLinecap="round" />
      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="#fff" strokeWidth={cell * 0.08} strokeLinecap="round" />
      <polygon points={`${ex + ux * hs * 0.6},${ey + uy * hs * 0.6} ${ex - ux * hs - uy * hs},${ey - uy * hs + ux * hs} ${ex - ux * hs + uy * hs},${ey - uy * hs - ux * hs}`} fill="#fff" stroke="#000" strokeOpacity={0.5} strokeWidth={cell * 0.03} />
    </g>
  );
};

/** Sơ đồ phẳng mặt trên khối 2x2: 2×2 ô + dải màu hông (i, j ∈ {-1, 1}: i trái → phải, j sau → trước) */
const Top2dMini: React.FC<{s: Cubie[]; x: number; y: number; cell: number; colors: Record<Face, string>; arrows?: number[][][]}> = ({s, x, y, cell, colors, arrows = []}) => {
  const at = (p: V3, n: V3) => s.find((c) => eq(c.pos, p))?.st.find((t) => eq(t.n, n))?.f ?? null;
  const g = cell * 0.08, side = cell * 0.32, ix = (i: number) => (i + 1) / 2;
  const out: React.ReactNode[] = [];
  for (const j of [-1, 1])
    for (const i of [-1, 1]) {
      const f = at([i, 1, j], [0, 1, 0]);
      out.push(<rect key={`u${i}${j}`} x={x + ix(i) * cell + g} y={y + ix(j) * cell + g} width={cell - 2 * g} height={cell - 2 * g} rx={cell * 0.12} fill={f ? colors[f] : GREY} />);
    }
  for (const k of [-1, 1]) {
    const sides: [V3, V3, number, number, number, number][] = [
      [[k, 1, 1], [0, 0, 1], x + ix(k) * cell + g, y + 2 * cell + g, cell - 2 * g, side],
      [[k, 1, -1], [0, 0, -1], x + ix(k) * cell + g, y - side - g, cell - 2 * g, side],
      [[1, 1, k], [1, 0, 0], x + 2 * cell + g, y + ix(k) * cell + g, side, cell - 2 * g],
      [[-1, 1, k], [-1, 0, 0], x - side - g, y + ix(k) * cell + g, side, cell - 2 * g],
    ];
    sides.forEach(([p, n, rx, ry, w, h], si) => {
      const f = at(p, n);
      out.push(<rect key={`s${k}${si}`} x={rx} y={ry} width={w} height={h} rx={cell * 0.08} fill={f ? colors[f] : GREY} />);
    });
  }
  const pad = side + 3 * g;
  const cc = (i: number, j: number): [number, number] => [x + (ix(i) + 0.5) * cell, y + (ix(j) + 0.5) * cell];
  return (
    <g>
      <rect x={x - pad} y={y - pad} width={2 * cell + 2 * pad} height={2 * cell + 2 * pad} rx={cell * 0.2} fill="rgba(0,0,0,0.35)" />
      {out}
      {arrows.map(([a, b], k) => {
        const [x1, y1] = cc(a[0], a[1]), [x2, y2] = cc(b[0], b[1]);
        return <FlatArrow key={`a${k}`} x1={x1} y1={y1} x2={x2} y2={y2} cell={cell} />;
      })}
    </g>
  );
};

/** Sơ đồ phẳng tầng trên: 3×3 ô mặt trên + dải màu hông của tầng trên (+ chấm màu tâm, mũi tên giữa các ô) */
const Top2d: React.FC<{s: Cubie[]; x: number; y: number; cell: number; mode: string; colors: Record<Face, string>; dots?: boolean; arrows?: number[][][]; mini?: boolean}> = ({
  s, x, y, cell, mode, colors, dots = false, arrows = [], mini = false,
}) => {
  if (mini) return <Top2dMini s={s} x={x + cell * 0.5} y={y + cell * 0.5} cell={cell} colors={colors} arrows={arrows} />;
  const at = (p: V3, n: V3) => {
    const c = s.find((c) => eq(c.pos, p));
    const t = c?.st.find((t) => eq(t.n, n));
    return t ? t.f : null;
  };
  const isCorner = (i: number, j: number) => i !== 0 && j !== 0;
  const isEdge = (i: number, j: number) => (i === 0) !== (j === 0);
  const greyed = (i: number, j: number) => (mode === 'edges' && isCorner(i, j)) || (mode === 'corners' && isEdge(i, j));
  const out: React.ReactNode[] = [];
  const g = cell * 0.08, side = cell * 0.32;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      // nhìn từ trên: x sang phải, z = 1 (mặt trước) ở dưới
      const f = at([i, 1, j], [0, 1, 0]);
      const fill = f && !greyed(i, j) ? colors[f] : GREY;
      out.push(<rect key={`u${i}${j}`} x={x + (i + 1) * cell + g} y={y + (j + 1) * cell + g} width={cell - 2 * g} height={cell - 2 * g} rx={cell * 0.12} fill={fill} />);
    }
  // hông: trước (z=1, dưới), sau (z=-1, trên), phải (x=1), trái (x=-1)
  for (let k = -1; k <= 1; k++) {
    const sides: [V3, V3, number, number, number, number][] = [
      [[k, 1, 1], [0, 0, 1], x + (k + 1) * cell + g, y + 3 * cell + g, cell - 2 * g, side],
      [[k, 1, -1], [0, 0, -1], x + (k + 1) * cell + g, y - side - g, cell - 2 * g, side],
      [[1, 1, k], [1, 0, 0], x + 3 * cell + g, y + (k + 1) * cell + g, side, cell - 2 * g],
      [[-1, 1, k], [-1, 0, 0], x - side - g, y + (k + 1) * cell + g, side, cell - 2 * g],
    ];
    sides.forEach(([p, n, rx, ry, w, h], si) => {
      const f = at(p, n);
      const corner = Math.abs(p[0]) === 1 && Math.abs(p[2]) === 1;
      const grey = (mode === 'edges' && corner) || (mode === 'corners' && !corner);
      out.push(<rect key={`s${k}${si}`} x={rx} y={ry} width={w} height={h} rx={cell * 0.08} fill={f && !grey ? colors[f] : GREY} />);
    });
  }
  // chấm màu tâm 4 mặt bên (để so màu hông)
  if (dots) {
    const r = cell * 0.2, off = side + cell * 0.42;
    const cs: [V3, number, number][] = [
      [[0, 0, 1], x + 1.5 * cell, y + 3 * cell + off],
      [[0, 0, -1], x + 1.5 * cell, y - off],
      [[1, 0, 0], x + 3 * cell + off, y + 1.5 * cell],
      [[-1, 0, 0], x - off, y + 1.5 * cell],
    ];
    cs.forEach(([n, cx, cy], k) => {
      const c = s.find((c) => eq(c.pos, n));
      const f = c?.st[0]?.f;
      out.push(<circle key={`d${k}`} cx={cx} cy={cy} r={r} fill={f ? colors[f] : GREY} stroke="#000" strokeWidth={cell * 0.04} />);
    });
  }
  const pad = side + 3 * g + (dots ? cell * 0.7 : 0);
  const cc = (i: number, j: number): [number, number] => [x + (i + 1.5) * cell, y + (j + 1.5) * cell];
  return (
    <g>
      <rect x={x - pad} y={y - pad} width={3 * cell + 2 * pad} height={3 * cell + 2 * pad} rx={cell * 0.2} fill="rgba(0,0,0,0.35)" />
      {out}
      {arrows.map(([a, b], k) => {
        const [x1, y1] = cc(a[0], a[1]), [x2, y2] = cc(b[0], b[1]);
        const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        const sx = x1 + ux * cell * 0.3, sy = y1 + uy * cell * 0.3, ex = x2 - ux * cell * 0.3, ey = y2 - uy * cell * 0.3;
        const hs = cell * 0.22;
        return (
          <g key={`a${k}`}>
            <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="#000" strokeOpacity={0.6} strokeWidth={cell * 0.16} strokeLinecap="round" />
            <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="#fff" strokeWidth={cell * 0.08} strokeLinecap="round" />
            <polygon points={`${ex + ux * hs * 0.6},${ey + uy * hs * 0.6} ${ex - ux * hs - uy * hs},${ey - uy * hs + ux * hs} ${ex - ux * hs + uy * hs},${ey - uy * hs - ux * hs}`} fill="#fff" stroke="#000" strokeOpacity={0.5} strokeWidth={cell * 0.03} />
          </g>
        );
      })}
    </g>
  );
};

/** Thẻ công thức: chữ cái lớn + tên đọc bên dưới, nước đang đọc sáng vàng (mốc `at` khớp lời đọc) */
const Card: React.FC<{card: Bag; f: number; u: number; W: number; H: number; names: Record<string, string>; side: boolean}> = ({card, f, u, W, H, names, side}) => {
  const rows = pArr<Bag>(card, 'rows');
  const showNames = pBool(card, 'names', true);
  const table = pStr(card, 'layout') === 'table';
  const title = pStr(card, 'title');
  const big = table ? 50 : 74;
  return (
    <div
      style={{
        position: 'absolute',
        left: side ? W * 0.5 : 0,
        right: side ? W * 0.03 : 0,
        top: H * (table ? 0.08 : 0.14),
        bottom: H * (table ? 0.19 : 0.24),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: (table ? 8 : 28) * u,
        fontFamily: theme.font,
      }}
    >
      {title && <div style={{color: theme.accent, fontSize: 54 * u, fontWeight: 800, textShadow: theme.textShadow, marginBottom: 6 * u}}>{title}</div>}
      {rows.map((r, ri) => {
        const from = (r.from as number) ?? 0;
        const a = interpolate(f, [from, from + 8], [0, 1], clamp);
        const toks = typeof r.alg === 'string' ? tokens(r.alg) : [];
        const at = Array.isArray(r.at) ? (r.at as number[]) : [];
        const cur = at.length ? at.reduce((acc, t, i) => (f >= t ? i : acc), -1) : -1;
        const curLive = cur >= 0 && f < (at[cur + 1] ?? at[cur] + 40);
        // cột co lại cho dải dài (vd 10 nước một hàng); tên đọc co theo cột
        const colW = table ? 92 : Math.min(196, (W * 0.9) / u / Math.max(1, toks.length) - 8);
        const small = Math.min(25, colW / 7.4);
        const glow = Array.isArray(r.glow) && f >= (r.glow as number[])[0] && f < (r.glow as number[])[1];
        return (
          <div key={ri} style={{opacity: a, transform: `translateY(${(1 - a) * 20 * u}px)`, display: 'flex', flexDirection: table ? 'row' : 'column', alignItems: 'center', gap: (table ? 26 : 10) * u, background: theme.panel, borderRadius: 20 * u, padding: `${(table ? 10 : 18) * u}px ${28 * u}px`, width: table ? W * 0.86 : undefined, border: `${4 * u}px solid ${glow ? theme.accent : 'transparent'}`}}>
            {typeof r.label === 'string' && (
              <div style={{color: table ? theme.accent : theme.muted, fontSize: (table ? 38 : 34) * u, fontWeight: 800, width: table ? 560 * u : undefined, flexShrink: 0}}>{r.label as string}</div>
            )}
            {typeof r.text === 'string' && <div style={{color: theme.fg, fontSize: 46 * u, fontWeight: 800}}>{r.text as string}</div>}
            {toks.length > 0 && (
              <div style={{display: 'flex', gap: (table ? 6 : 8) * u}}>
                {toks.map((t, i) => {
                  const isCur = i === cur && curLive, done = at.length ? i < cur || (i === cur && !curLive) : false;
                  return (
                    <div key={i} style={{width: colW * u, display: 'flex', flexDirection: 'column', alignItems: 'center', borderRadius: 14 * u, padding: `${6 * u}px 0`, background: isCur ? theme.accent : 'transparent'}}>
                      <div style={{fontSize: big * u, fontWeight: 800, lineHeight: 1.1, color: isCur ? theme.bg : done ? theme.muted : theme.fg}}>{t}</div>
                      {showNames && !table && <div style={{fontSize: small * u, fontWeight: 600, color: isCur ? theme.bg : theme.muted, whiteSpace: 'nowrap'}}>{names[t] ?? ''}</div>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/** Hai lát bánh mì kẹp dải công thức (bánh mì kẹp = trước xuôi · vòng nhỏ · trước ngược) */
const Sandwich: React.FC<{sw: Bag; f: number; u: number; W: number; H: number}> = ({sw, f, u, W, H}) => {
  const slide = (at: number, dir: number) => {
    const t = interpolate(f, [at, at + 12], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.4))});
    return {opacity: Math.min(1, t * 1.5), transform: `translateY(${(1 - t) * dir * 120 * u}px)`};
  };
  const bread = (txt: string | null, at: number, dir: number, top: boolean) => (
    <div style={{...slide(at, dir), width: W * 0.46, height: 130 * u, borderRadius: top ? `${90 * u}px ${90 * u}px ${24 * u}px ${24 * u}px` : `${24 * u}px ${24 * u}px ${70 * u}px ${70 * u}px`, background: 'linear-gradient(#f0c477, #d8964a)', border: `${9 * u}px solid #9c5d22`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b1f08', fontSize: 60 * u, fontWeight: 800, fontFamily: theme.font, whiteSpace: 'nowrap'}}>
      {txt}
    </div>
  );
  const midAt = pNum(sw, 'mid_at', 0) ?? 0;
  const mt = interpolate(f, [midAt, midAt + 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', gap: 14 * u, paddingBottom: H * 0.12}}>
      {bread(pStr(sw, 'top'), pNum(sw, 'top_at', 0) ?? 0, -1, true)}
      <div style={{opacity: mt, transform: `translateX(${(1 - mt) * -W * 0.5}px)`, width: W * 0.52, padding: `${16 * u}px 0`, borderRadius: 30 * u, background: 'linear-gradient(#6fcf5a, #3e9a35)', border: `${7 * u}px solid #2a6d24`, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: theme.font}}>
        <div style={{color: '#fff', fontSize: 72 * u, fontWeight: 800, textShadow: '0 3px 8px rgba(0,0,0,0.45)'}}>{pStr(sw, 'mid')}</div>
        {pStr(sw, 'mid_label') && <div style={{color: '#eaffdf', fontSize: 34 * u, fontWeight: 700}}>{pStr(sw, 'mid_label')}</div>}
      </div>
      {bread(pStr(sw, 'bottom'), pNum(sw, 'bottom_at', 0) ?? 0, 1, false)}
    </AbsoluteFill>
  );
};

/** Vòng quanh khu phố: `stops` trạm trên đường vòng, nhà ở trạm 0, chấm đi từng trạm */
const Loop: React.FC<{lp: Bag; f: number; u: number; W: number; H: number}> = ({lp, f, u, W, H}) => {
  const stops = pNum(lp, 'stops', 6) ?? 6;
  const done0 = pNum(lp, 'done', 0) ?? 0;
  const at = pArr<number>(lp, 'at');
  const pos = pArr<number>(lp, 'pos');
  const cx = W * (pos[0] ?? 0.78), cy = H * (pos[1] ?? 0.46), R = H * (pNum(lp, 'size', 0.24) ?? 0.24);
  // tiến độ mượt: mỗi mốc at tiến 1 trạm trong 18 khung
  const prog = done0 + at.reduce((acc, t) => acc + interpolate(f, [t, t + 18], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)}), 0);
  const pt = (k: number): [number, number] => {
    const th = Math.PI / 2 + (2 * Math.PI * k) / stops; // trạm 0 ở đáy
    const c = Math.cos(th), s = Math.sin(th), n = 0.35;
    return [cx + R * Math.sign(c) * Math.abs(c) ** n, cy + R * Math.sign(s) * Math.abs(s) ** n];
  };
  const road = Array.from({length: 121}, (_, i) => pt((i / 120) * stops)).map((p) => p.join(',')).join(' ');
  const [dx, dy] = pt(prog);
  const home = prog >= stops - 0.02;
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
      <polygon points={road} fill="none" stroke="#3a4655" strokeWidth={34 * u} strokeLinejoin="round" />
      <polygon points={road} fill="none" stroke="#7d8ba0" strokeWidth={4 * u} strokeDasharray={`${18 * u} ${16 * u}`} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], k) => (
        <rect key={k} x={cx + a * R * 0.42 - R * 0.17} y={cy + b * R * 0.42 - R * 0.17} width={R * 0.34} height={R * 0.34} rx={R * 0.05} fill="#2a333f" stroke="#4b5a6c" strokeWidth={3 * u} />
      ))}
      {Array.from({length: stops}, (_, k) => {
        const [x, y] = pt(k);
        const passed = prog >= k + 0.98;
        if (k === 0) {
          const s = R * 0.2;
          return (
            <g key={k}>
              <polygon points={`${x},${y - s * 1.1} ${x + s},${y - s * 0.2} ${x + s},${y + s * 0.8} ${x - s},${y + s * 0.8} ${x - s},${y - s * 0.2}`} fill={home ? theme.accent2 : theme.accent} stroke="#000" strokeWidth={4 * u} strokeLinejoin="round" />
              <rect x={x - s * 0.25} y={y + s * 0.2} width={s * 0.5} height={s * 0.6} fill="#000" opacity={0.45} />
            </g>
          );
        }
        return (
          <g key={k}>
            <circle cx={x} cy={y} r={22 * u} fill={passed ? theme.accent : '#1b222b'} stroke={theme.fg} strokeWidth={4 * u} />
            <text x={x} y={y + 1 * u} fill={passed ? theme.bg : theme.fg} fontFamily={theme.font} fontWeight={800} fontSize={26 * u} textAnchor="middle" dominantBaseline="middle">
              {k}
            </text>
          </g>
        );
      })}
      <circle cx={dx} cy={dy} r={20 * u} fill="#ff5a5f" stroke="#fff" strokeWidth={6 * u} />
    </svg>
  );
};

export const RubikCube: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const p = scene.template_props as Bag;
  const W = sb.width, H = sb.height, u = unit(sb), dur = scene.duration_frames;
  const colors = {...COLORS, ...(pObj(p, 'colors') as Partial<Record<Face, string>>)};
  const names = pObj(p, 'move_names') as Record<string, string>;
  const setup = pStr(p, 'setup', '') ?? '';
  const twist = pArr<Twist>(p, 'twist');
  const popObj = pObj(p, 'pop');
  const pop = typeof popObj.c === 'string' && typeof popObj.at === 'number' ? (popObj as unknown as Pop) : null;
  let moves = pArr<MoveSpec>(p, 'moves').filter((m) => m && typeof m.m === 'string' && typeof m.at === 'number');
  const play = pObj(p, 'play');
  if (typeof play.alg === 'string') {
    const toks = tokens(play.alg as string);
    const from = (play.from as number) ?? 0, to = (play.to as number) ?? dur - 10;
    const step = (to - from) / Math.max(1, toks.length);
    moves = toks.map((m, i) => ({m, at: from + i * step, dur: Math.max(1, step * 0.92)}));
  }
  // tô sáng theo nhịp: phases đổi hl/ok/bad/grey từ khung at
  const phases = pArr<Bag>(p, 'phases').filter((ph) => typeof ph.at === 'number').sort((a, b) => (a.at as number) - (b.at as number));
  const eff = (k: string): {v: unknown; at: number} => {
    let v = p[k], at = pNum(p, `${k}_from`, 0) ?? 0;
    for (const ph of phases) if (f >= (ph.at as number) && k in ph) [v, at] = [ph[k], ph.at as number];
    return {v, at};
  };
  const pulse = (at: number) => interpolate(f, [at, at + 8], [0, 1], clamp) * (0.75 + 0.25 * Math.sin(f / 5));
  const outlines: Outline[] = [];
  const ol = (k: string, color: string) => {
    const {v, at} = eff(k);
    if (Array.isArray(v) && v.length && f >= at) outlines.push({sel: v as string[], color, alpha: pulse(at)});
  };
  ol('bad', theme.danger);
  ol('ok', theme.accent2);
  ol('hl', '#ffffff');
  const greyE = eff('grey');
  const greyRaw = f >= greyE.at ? greyE.v : null;
  const grey = greyRaw === 'rest' ? 'rest' : Array.isArray(greyRaw) ? (greyRaw as string[]) : null;
  const explodeMax = pNum(p, 'explode', 0) ?? 0;
  const explode = explodeMax * (pBool(p, 'explode_in', true) ? interpolate(f, [0, 20], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)}) : 1);
  const bottom = pBool(p, 'bottom');
  const spin = pNum(p, 'spin', 0) ?? 0;
  const spinFrom = pNum(p, 'spin_from', 0) ?? 0;
  const yaw = (pNum(p, 'yaw', -32) ?? -32) + spin * interpolate(f, [spinFrom, Math.max(spinFrom + 1, dur)], [0, 1], {...clamp, easing: Easing.inOut(Easing.sin)});
  const pitch = bottom ? -30 : pNum(p, 'pitch', 26) ?? 26;
  const posArr = pArr<number>(p, 'pos');
  const scale = pNum(p, 'scale', 1) ?? 1;
  const top2d = pStr(p, 'top2d');
  const panels = pArr<Bag>(p, 'panels');
  const showCube = pBool(p, 'cube', true) && !panels.length;
  const arrows = pBool(p, 'arrows', true);
  const showStrip = pBool(p, 'strip', true) && showCube;
  const captionPos = pStr(p, 'caption_position', 'top');
  const card = pObj(p, 'card');
  const sandwich = pObj(p, 'sandwich');
  const loop = pObj(p, 'loop');
  const hasBg = scene.asset.kind !== 'text_only' && !!scene.asset.file;
  const mini = miniAt(p.mini, f);
  const gS = (cornerK(mini) + 0.5) / 1.5; // nửa cạnh khối so với khối 3x3 (bóng đổ)

  const cx = W * (posArr[0] ?? (top2d ? 0.38 : 0.5)), cy = H * (posArr[1] ?? 0.44);
  const view: View = {yaw, pitch, cx, cy, size: H * 0.125 * scale};

  // dải chữ cái các nước (bỏ nước xoay cả khối)
  // strip_from: chỉ hiện từ nước thứ n (bỏ nước chỉnh tầng trên đứng trước công thức)
  const stripFrom = pNum(p, 'strip_from', 0) ?? 0;
  const stripMoves = moves.map((m, i) => ({...m, i})).filter((m) => !isWhole(m.m) && m.i >= stripFrom);
  const curIdx = moves.findIndex((mv) => f >= mv.at && f < mv.at + durOf(mv.m, mv.dur));
  const counter = pObj(p, 'counter');
  const cAt = Array.isArray(counter.at) ? (counter.at as number[]) : [];
  const cNow = cAt.filter((a) => f >= a).length;
  const bigRaw = p.big_move;
  const bigPos = typeof bigRaw === 'object' && bigRaw && Array.isArray((bigRaw as Bag).pos) ? ((bigRaw as Bag).pos as number[]) : [0.8, 0.44];
  const bigIdx = bigRaw ? moves.reduce((acc, mv, i) => (!isWhole(mv.m) && f >= mv.at - 6 ? i : acc), -1) : -1;
  const stepbar = pObj(p, 'stepbar');
  const sbLabels = pArr<string>(stepbar, 'labels');
  const tags = pArr<Bag>(p, 'tags');
  const confettiAt = pNum(p, 'confetti_at');
  const capFrom = pNum(p, 'caption_from', 0) ?? 0;

  // mờ vào 6 khung chỉ khi cảnh trước không phải khối Rubik: nối hai cảnh khối thì khối không chớp tắt, khung 0 của video có hình ngay
  const idx = sb.scenes.findIndex((x) => x.scene_id === scene.scene_id);
  const prevTpl = idx > 0 ? sb.scenes[idx - 1].template_type : null;
  const fadeIn = idx <= 0 || prevTpl === 'rubik_cube' ? 1 : interpolate(f, [0, 6], [0, 1], {extrapolateRight: 'clamp'});
  const stage = (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: hasBg ? 1 : fadeIn}}>
      {panels.length
        ? panels.map((pn, k) => {
            const n = panels.length, cols = n > 6 ? Math.ceil(n / 2) : n, rows = n > 6 ? 2 : 1;
            const col = k % cols, row = Math.floor(k / cols);
            const pcx = W * ((col + 0.5) / cols), pcy = H * (rows === 1 ? 0.43 : 0.285 + row * 0.345);
            const from = typeof pn.from === 'number' ? pn.from : 0;
            // cảnh mà khối nhỏ nào cũng hiện muộn (khung sẽ trống): hiện mờ ngay từ đầu, sáng lên đúng lúc được nhắc
            const ghost = Math.min(...panels.map((q) => (typeof q.from === 'number' ? q.from : 0))) > 15 ? 0.28 : 0;
            // khối có mặt ngay từ đầu cảnh thì hiện đủ ngay (cảnh nối từ cảnh khối không bị chớp trống; mờ dần chung đã có ở fadeIn)
            const a = from <= 0 ? 1 : interpolate(f, [from, from + 8], [ghost, 1], clamp);
            const la = from <= 0 ? 1 : interpolate(f, [from, from + 8], [0, 1], clamp);
            const sz = Math.min(H * 0.125, (W / cols) * 0.19) * (rows === 2 ? 0.62 : 0.85) * scale;
            const pcolors = {...colors, ...((pn.colors as Partial<Record<Face, string>>) ?? {})};
            const ptw = (pn.twist as Twist[]) ?? [];
            const pol: Outline[] = [];
            const pa = 0.75 + 0.25 * Math.sin(f / 5);
            if ((pn.bad as string[])?.length) pol.push({sel: pn.bad as string[], color: theme.danger, alpha: pa});
            if ((pn.ok as string[])?.length) pol.push({sel: pn.ok as string[], color: theme.accent2, alpha: pa});
            if ((pn.hl as string[])?.length) pol.push({sel: pn.hl as string[], color: '#ffffff', alpha: pa});
            const t2 = typeof pn.top2d === 'string' ? (pn.top2d as string) : null;
            const pMini = miniAt(pn.mini ?? p.mini, f);
            const cell = sz * 0.62;
            // nhãn đặt dưới đáy khối (đáy ≈ tâm + 2,5 cỡ), không chạm cạnh khối
            const lfs = 42 * u * (rows === 2 ? 0.8 : 1) * (cols >= 4 ? 0.86 : 1);
            return (
              <g key={k} opacity={a}>
                {t2 ? (
                  <Top2d s={stateAt((pn.setup as string) ?? '', [], 0, ptw).s} x={pcx - cell * 1.5} y={pcy - cell * 1.7} cell={cell} mode={t2} colors={pcolors} dots={!!pn.dots} arrows={(pn.arrows as number[][][]) ?? []} mini={pMini >= 1} />
                ) : (
                  <CubeSvg setup={(pn.setup as string) ?? ''} moves={[]} f={f} view={{yaw: -32, pitch: pn.bottom ? -30 : 26, cx: pcx, cy: pcy, size: sz}} outlines={pol} grey={pn.grey === 'rest' ? 'rest' : (pn.grey as string[]) ?? null} explode={0} arrows={false} colors={pcolors} twist={ptw} mini={pMini} />
                )}
                {typeof pn.label === 'string' && (
                  <text x={pcx} y={pcy + (t2 ? sz * 2.75 : sz * 2.6 + lfs * 0.95)} fill={pn.label_color ? colorOf(pn.label_color as string) : theme.fg} fontFamily={theme.font} fontWeight={800} fontSize={lfs} textAnchor="middle" opacity={a > 0 ? la / a : 0}>
                    {pn.label as string}
                  </text>
                )}
              </g>
            );
          })
        : showCube && (
            <>
              {/* cảnh có ảnh nền (khối đặt trên bàn): bóng đổ mềm dưới đáy khối */}
              {hasBg && (
                <>
                  <defs><filter id="rkShadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={view.size * 0.12} /></filter></defs>
                  <ellipse cx={cx + view.size * 0.2 * gS} cy={cy + view.size * 2.1 * gS} rx={view.size * 2.1 * gS} ry={view.size * 0.5 * gS} fill="rgba(0,0,0,0.6)" filter="url(#rkShadow)" />
                </>
              )}
              <CubeSvg setup={setup} moves={moves} f={f} view={view} outlines={outlines} grey={grey} explode={explode} arrows={arrows} colors={colors} twist={twist} pop={pop} mini={mini} />
            </>
          )}
      {top2d && showCube && (() => {
        const {s} = stateAt(setup, moves, f, twist, pop);
        const cell = H * 0.085;
        const tp = pArr<number>(p, 'top2d_pos');
        return <Top2d s={s} x={W * (tp[0] ?? 0.68)} y={H * (tp[1] ?? 0.44) - cell * 1.5} cell={cell} mode={top2d} colors={colors} dots={pBool(p, 'top2d_dots')} arrows={pArr<number[][]>(p, 'top2d_arrows')} mini={mini >= 1} />;
      })()}
    </svg>
  );
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, ${theme.bg2} 0%, ${theme.bg} 75%)`, fontFamily: theme.font}}>
      {hasBg ? (
        <>
          <Media scene={scene} sb={sb} dim={pNum(p, 'bg_dim', 0.15) ?? 0.15} />
          <AbsoluteFill style={{transform: cameraTransform(scene.camera_motion, f, dur, scene.scene_id)}}>{stage}</AbsoluteFill>
        </>
      ) : (
        stage
      )}
      {Object.keys(sandwich).length > 0 && <Sandwich sw={sandwich} f={f} u={u} W={W} H={H} />}
      {Object.keys(loop).length > 0 && <Loop lp={loop} f={f} u={u} W={W} H={H} />}
      {Array.isArray(card.rows) && <Card card={card} f={f} u={u} W={W} H={H} names={names} side={showCube} />}
      {showStrip && stripMoves.length > 0 && (
        <div style={{position: 'absolute', top: 40 * u, right: 48 * u, display: 'flex', alignItems: 'center', gap: 10 * u, background: theme.panel, padding: `${12 * u}px ${20 * u}px`, borderRadius: 18 * u}}>
          {pStr(p, 'strip_label') && <span style={{color: theme.muted, fontSize: 34 * u, fontWeight: 600, marginRight: 8 * u}}>{pStr(p, 'strip_label')}</span>}
          {stripMoves.map((m) => {
            const done = f >= m.at + durOf(m.m, m.dur), cur = m.i === curIdx;
            return (
              <span key={m.i} style={{fontSize: 46 * u, fontWeight: 800, color: cur ? theme.bg : done ? theme.muted : theme.fg, background: cur ? theme.accent : 'transparent', borderRadius: 10 * u, padding: `0 ${8 * u}px`, minWidth: 30 * u, textAlign: 'center'}}>
                {m.m}
              </span>
            );
          })}
        </div>
      )}
      {cAt.length > 0 && cNow > 0 && (
        <div style={{position: 'absolute', right: 48 * u, top: (showStrip && stripMoves.length ? 140 : 40) * u, color: theme.accent, fontSize: 58 * u, fontWeight: 800, textShadow: theme.textShadow}}>
          {(counter.label as string) ?? 'Lượt'} {cNow + ((counter.from as number) ?? 1) - 1}
          {typeof counter.of === 'number' ? `/${counter.of}` : ''}
        </div>
      )}
      {bigIdx >= 0 && (() => {
        const mv = moves[bigIdx];
        const a = interpolate(f, [mv.at - 6, mv.at], [0.4, 1], clamp);
        return (
          <div style={{position: 'absolute', left: W * bigPos[0], top: H * bigPos[1], transform: `translate(-50%, -50%) scale(${0.9 + 0.1 * a})`, display: 'flex', flexDirection: 'column', alignItems: 'center', background: theme.panel, borderRadius: 28 * u, padding: `${18 * u}px ${44 * u}px`, minWidth: 300 * u}}>
            <div style={{fontSize: 150 * u, fontWeight: 800, color: theme.accent, lineHeight: 1.05}}>{mv.m}</div>
            <div style={{fontSize: 48 * u, fontWeight: 800, color: theme.fg, whiteSpace: 'nowrap'}}>{names[mv.m] ?? ''}</div>
          </div>
        );
      })()}
      {sbLabels.length > 0 && (() => {
        const from = pNum(stepbar, 'from', 0) ?? 0;
        const a = interpolate(f, [from, from + 10], [0, 1], clamp);
        const active = pNum(stepbar, 'active', 0) ?? 0;
        const doneN = f >= (pNum(stepbar, 'done_at', 1e9) ?? 1e9) ? sbLabels.length : pNum(stepbar, 'done', active ? active - 1 : 0) ?? 0;
        return (
          <div style={{position: 'absolute', left: 0, right: 0, bottom: H * 0.014, display: 'flex', justifyContent: 'center', gap: 10 * u, opacity: a}}>
            {sbLabels.map((lb, i) => {
              const isAct = i + 1 === active && doneN < sbLabels.length, isDone = i < doneN;
              return (
                <div key={i} style={{minWidth: 236 * u, padding: `0 ${14 * u}px`, boxSizing: 'border-box', height: 58 * u, borderRadius: 14 * u, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 * u, background: isAct ? theme.accent : isDone ? 'rgba(61,220,151,0.28)' : theme.panel, border: `${3 * u}px solid ${isAct ? theme.accent : isDone ? theme.accent2 : 'rgba(255,255,255,0.15)'}`, transform: isAct ? `scale(${1 + 0.04 * Math.sin(f / 6)})` : undefined}}>
                  <span style={{fontSize: 34 * u, fontWeight: 800, color: isAct ? theme.bg : isDone ? theme.accent2 : theme.fg}}>{i + 1}</span>
                  <span style={{fontSize: 24 * u, fontWeight: 700, color: isAct ? theme.bg : theme.muted, whiteSpace: 'nowrap'}}>{lb}</span>
                </div>
              );
            })}
          </div>
        );
      })()}
      {tags.map((t, k) => {
        const from = (t.from as number) ?? 0, to = (t.to as number) ?? 1e9;
        if (f < from || f >= to) return null;
        const a = interpolate(f, [from, from + 8], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.6))});
        const at = (t.at as number[]) ?? [0.5, 0.5];
        const col = colorOf(t.color as string);
        const solid = t.solid === true;
        return (
          <div key={k} style={{position: 'absolute', left: W * at[0], top: H * at[1], transform: `translate(-50%, -50%) scale(${a})`, background: solid ? col : theme.panel, border: `${5 * u}px solid ${col}`, color: solid ? '#fff' : col, fontSize: ((t.size as number) ?? 56) * u, fontWeight: 800, padding: `${10 * u}px ${28 * u}px`, borderRadius: 18 * u, whiteSpace: 'pre', textAlign: 'center', lineHeight: theme.lineHeight, textShadow: solid ? '0 3px 10px rgba(0,0,0,0.4)' : undefined}}>
            {t.text as string}
          </div>
        );
      })}
      {confettiAt !== null && f >= confettiAt && (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
          {Array.from({length: 90}, (_, i) => {
            const t = (f - confettiAt) / 30;
            const x0 = random(`cx${i}`) * W, vx = (random(`vx${i}`) - 0.5) * W * 0.25, vy = H * (0.35 + random(`vy${i}`) * 0.5);
            const y = -40 * u + vy * t + 0.5 * H * 0.4 * t * t - random(`y${i}`) * H * 0.5;
            const x = x0 + vx * t;
            const cols = Object.values(COLORS);
            const r = random(`r${i}`) * 360 + f * 9;
            return y > -60 && y < H + 60 ? <rect key={i} x={x} y={y} width={18 * u} height={10 * u} fill={cols[i % cols.length]} transform={`rotate(${r} ${x + 9 * u} ${y + 5 * u})`} /> : null;
          })}
        </svg>
      )}
      {scene.on_screen_text && f >= capFrom && (
        <div style={{position: 'absolute', left: 48 * u, [captionPos === 'bottom' ? 'bottom' : 'top']: 40 * u, maxWidth: W * 0.5, background: theme.panel, borderLeft: `${10 * u}px solid ${theme.accent}`, color: theme.fg, fontSize: 50 * u, fontWeight: 800, lineHeight: theme.lineHeight, padding: `${14 * u}px ${24 * u}px`, borderRadius: 14 * u, opacity: interpolate(f, [capFrom, capFrom + 6], [0, 1], clamp)}}>
          {scene.on_screen_text}
        </div>
      )}
    </AbsoluteFill>
  );
};
