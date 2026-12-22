import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop, assetSrc, isAvailable} from '../components';
import {tr} from '../lib/i18n';
import {pArr, pBool, pNum, pStr} from '../lib/props';
import {theme, unit} from '../lib/theme';
import type {TemplateProps} from '../lib/types';

/**
 * battle_map — sơ đồ trận đánh kiểu sách giáo khoa: ảnh bản đồ nền (asset, KHÔNG có mũi tên/chữ)
 * + mũi tên tiến quân vẽ dần + dấu giao tranh + địa danh. Tọa độ chuẩn hóa 0–1 theo khung hình.
 * props:
 *   arrows[]: {side: 'ta' | 'dich', pts: [[x,y],…] (≥ 2 điểm, nối mượt), from? (khung bắt đầu vẽ, tính từ đầu cảnh),
 *              dur? (khung vẽ xong, mặc định 30), width? (px ở cạnh ngắn 1080, mặc định 18), label?, label_at? [x,y]}
 *   marks[]:  {kind: 'clash' (dấu giao tranh) | 'siege' (vòng vây nét đứt) | 'block' (vạch chặn), at: [x,y], from?,
 *              label?, r? (bán kính vòng vây, tỉ lệ chiều rộng), angle? (độ — hướng vạch chặn)}
 *   places[]: {text, at: [x,y], from?}  — nhãn địa danh (chữ do Remotion vẽ, đúng dấu tiếng Việt)
 *   title?: chú thích trên cùng · legend? (mặc định true) · legend_ta?, legend_dich? (vd "Quân Lý", "Quân Tống")
 *   note? (mặc định "Sơ đồ minh họa, không theo tỉ lệ") · legend_pos? (tl | tr | bl | br — mặc định tl, đổi khi góc đó có địa danh)
 *   safe_top? (0–0,3, tỉ lệ chiều cao khung — mép trên của tiêu đề và chú giải góc trên; Shorts mới đặt 0,09 để tránh dải giao diện 8% trên.
 *     Không đặt = như cũ, 40 đơn vị — thêm 2026-12-07, tập cũ dựng lại không đổi)
 * Màu theo quy ước sách giáo khoa: quân ta đỏ, quân địch xanh.
 * Thêm 2026-12-16 (đoàn giải người lên biên giới), tập cũ không dùng nên không đổi:
 *   arrows[].dash? true → thân mũi tên nét đứt (đường dự định đi) · arrows[].fade? [khung, số khung, độ mờ cuối = 0,3] mờ dần
 *   dots[]:    {side, path: [[khung, x, y], …] (trượt mượt giữa các mốc), r? (px ở cạnh ngắn 1080, mặc định 22), pulse? (mặc định true:
 *               vòng sáng lan ra), from? (khung hiện), fade? [khung, số khung] (tắt dần)} — một đoàn quân di chuyển như chấm trên bản đồ
 *   borders[]: {pts: [[x,y],…] (≥ 2 điểm, nối mượt), color? 'ta' | 'dich' | mã màu (mặc định 'ta'), dash? (mặc định true),
 *               blink? (chu kỳ nháy, khung; 0 = không nháy), blink_until? (khung thôi nháy, đứng yên), from?, width?} — vạch biên giới
 */
const COLORS = {ta: '#D7261E', dich: '#1F5FBF', ink: '#2B1A0E', paper: 'rgba(244,235,217,0.94)', star: '#FFD23F'};
type Pt = [number, number];
type Arrow = {side?: string; pts?: Pt[]; from?: number; dur?: number; width?: number; label?: string; label_at?: Pt; dash?: boolean; fade?: number[]};
type Dot = {side?: string; path?: number[][]; r?: number; pulse?: boolean; from?: number; fade?: number[]};
type Border = {pts?: Pt[]; color?: string; dash?: boolean; blink?: number; blink_until?: number; from?: number; width?: number};
type Mark = {kind?: string; at?: Pt; from?: number; label?: string; r?: number; angle?: number};
type Place = {text?: string; at?: Pt; from?: number};

/** Nối mượt các điểm (Catmull-Rom) rồi lấy mẫu thành polyline */
function smooth(pts: Pt[], per = 28): Pt[] {
  if (pts.length < 3) {
    const out: Pt[] = [];
    for (let i = 0; i <= per; i++) out.push([pts[0][0] + ((pts[1][0] - pts[0][0]) * i) / per, pts[0][1] + ((pts[1][1] - pts[0][1]) * i) / per]);
    return out;
  }
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const c = (a: number, b: number, d: number, e: number) => 0.5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (-a + 3 * b - 3 * d + e) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Cắt polyline tới độ dài len; trả về các điểm + hướng ở đầu mút */
function cut(poly: Pt[], len: number): {pts: Pt[]; tip: Pt; ang: number} {
  const pts: Pt[] = [poly[0]];
  let acc = 0;
  for (let i = 1; i < poly.length; i++) {
    const [ax, ay] = poly[i - 1], [bx, by] = poly[i];
    const seg = Math.hypot(bx - ax, by - ay);
    if (acc + seg >= len) {
      const r = seg ? (len - acc) / seg : 0;
      const tip: Pt = [ax + (bx - ax) * r, ay + (by - ay) * r];
      pts.push(tip);
      return {pts, tip, ang: Math.atan2(by - ay, bx - ax)};
    }
    acc += seg;
    pts.push(poly[i]);
  }
  const n = poly.length;
  return {pts, tip: poly[n - 1], ang: Math.atan2(poly[n - 1][1] - poly[n - 2][1], poly[n - 1][0] - poly[n - 2][0])};
}

const totalLen = (poly: Pt[]) => poly.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - poly[i][0], p[1] - poly[i][1]), 0);
const okPt = (p: unknown): p is Pt => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'number');

export const BattleMap: React.FC<TemplateProps> = ({scene, sb}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const u = unit(sb);
  const W = sb.width, H = sb.height;
  const p = scene.template_props;
  const X = (pt: Pt): Pt => [pt[0] * W, pt[1] * H];
  const zoom = interpolate(f, [0, scene.duration_frames], [1, 1.035], {extrapolateRight: 'clamp'});
  const appear = (from = 0) => spring({frame: f - from, fps, config: {damping: 14, stiffness: 160}});

  const arrows = pArr<Arrow>(p, 'arrows').filter((a) => Array.isArray(a.pts) && a.pts.length >= 2 && a.pts.every(okPt));
  const marks = pArr<Mark>(p, 'marks').filter((m) => okPt(m.at));
  const places = pArr<Place>(p, 'places').filter((m) => okPt(m.at) && m.text);
  const dots = pArr<Dot>(p, 'dots').filter((d) => Array.isArray(d.path) && d.path.length >= 1 && d.path.every((k) => Array.isArray(k) && k.length >= 3 && k.every((v) => typeof v === 'number')));
  const borders = pArr<Border>(p, 'borders').filter((b) => Array.isArray(b.pts) && b.pts.length >= 2 && b.pts.every(okPt));
  const fadeOut = (fd: number[] | undefined, end = 0) =>
    Array.isArray(fd) && fd.length >= 2 ? interpolate(f, [fd[0], fd[0] + Math.max(1, fd[1])], [1, fd.length >= 3 ? fd[2] : end], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
  const sideCol = (c?: string) => (c === 'dich' ? COLORS.dich : !c || c === 'ta' ? COLORS.ta : c);
  /** Vị trí chấm theo các mốc [khung, x, y] */
  const dotAt = (path: number[][]): Pt => {
    const ks = [...path].sort((a, b) => a[0] - b[0]);
    if (f <= ks[0][0]) return [ks[0][1], ks[0][2]];
    const last = ks[ks.length - 1];
    if (f >= last[0]) return [last[1], last[2]];
    for (let k = 0; k < ks.length - 1; k++) {
      const a = ks[k], b = ks[k + 1];
      if (f >= a[0] && f <= b[0]) {
        const t = interpolate(f, [a[0], Math.max(a[0] + 1, b[0])], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad)});
        return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      }
    }
    return [last[1], last[2]];
  };
  const title = pStr(p, 'title');
  const note = pStr(p, 'note', tr(sb, 'map_note'));
  const legend = pBool(p, 'legend', true);
  // Chú giải chỉ liệt kê phe có mũi tên trên sơ đồ (sơ đồ không mũi tên → hộp chỉ còn dòng ghi chú) — thêm từ ep11
  const legendRows = ([['ta', pStr(p, 'legend_ta', tr(sb, 'legend_ta'))], ['dich', pStr(p, 'legend_dich', tr(sb, 'legend_dich'))]] as const)
    .filter(([side]) => arrows.some((a) => (a.side === 'dich' ? 'dich' : 'ta') === side));
  const lp = pStr(p, 'legend_pos', 'tl') ?? 'tl';
  const safeTop = Math.min(0.3, Math.max(0, pNum(p, 'safe_top', 0) ?? 0));
  const topPx = safeTop > 0 ? safeTop * sb.height : 40 * u;
  const legendPos: React.CSSProperties = {[lp.includes('b') ? 'bottom' : 'top']: lp.includes('b') ? 60 * u : topPx, [lp.includes('r') ? 'right' : 'left']: 44 * u};

  const pill = (text: string, at: Pt, s: number, key: string, size = 30) => (
    <div
      key={key}
      style={{
        position: 'absolute', left: at[0] * W, top: at[1] * H, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * s})`, opacity: s,
        padding: `${6 * u}px ${16 * u}px ${3 * u}px`, borderRadius: 10 * u, background: COLORS.paper, border: `${3 * u}px solid ${COLORS.ink}`,
        fontFamily: theme.font, fontWeight: 800, fontSize: size * u, lineHeight: 1.25, color: COLORS.ink, whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`}}>
        {isAvailable(sb, scene.asset.file) ? <Img src={assetSrc(scene.asset.file)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <Backdrop />}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
          {borders.map((b, i) => {
            if (f < (b.from ?? 0)) return null;
            const poly = smooth(b.pts as Pt[]).map(X);
            const d = poly.map((v, k) => `${k ? 'L' : 'M'}${v[0].toFixed(1)},${v[1].toFixed(1)}`).join(' ');
            const w = (b.width ?? 12) * u;
            const period = Math.max(0, b.blink ?? 0);
            const blinking = period > 0 && (b.blink_until === undefined || f < b.blink_until);
            const op = blinking ? 0.3 + 0.7 * (0.5 + 0.5 * Math.cos((2 * Math.PI * (f - (b.from ?? 0))) / period)) : 1;
            const dash = b.dash === false ? undefined : `${w * 1.6} ${w * 2.2}`;
            return (
              <g key={`bd${i}`} opacity={op}>
                <path d={d} fill="none" stroke={COLORS.ink} strokeWidth={w + 8 * u} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
                <path d={d} fill="none" stroke={sideCol(b.color)} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
              </g>
            );
          })}
          {marks.filter((m) => m.kind === 'siege').map((m, i) => {
            const s = interpolate(f, [m.from ?? 0, (m.from ?? 0) + 36], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
            const [cx, cy] = X(m.at as Pt), r = (m.r ?? 0.08) * W, c = 2 * Math.PI * r;
            return (
              <g key={`sg${i}`} transform={`rotate(-90 ${cx} ${cy})`}>
                <circle cx={cx} cy={cy} r={r} fill="none" stroke={COLORS.ink} strokeWidth={17 * u} strokeDasharray={`${c * s} ${c}`} strokeLinecap="round" />
                <circle cx={cx} cy={cy} r={r} fill="none" stroke={COLORS.ta} strokeWidth={9 * u} strokeDasharray={`${c * s} ${c}`} strokeLinecap="round" />
              </g>
            );
          })}
          {arrows.map((a, i) => {
            const poly = smooth(a.pts as Pt[]).map(X);
            const L = totalLen(poly);
            const from = a.from ?? 0, dur = Math.max(1, a.dur ?? 30);
            const t = interpolate(f, [from, from + dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
            if (t <= 0) return null;
            const w = (a.width ?? 18) * u, head = w * 2.6;
            const {tip, ang} = cut(poly, Math.max(1, L * t));
            const body = cut(poly, Math.max(1, L * t - head * 0.7)).pts;
            const col = a.side === 'dich' ? COLORS.dich : COLORS.ta;
            const d = (q: Pt[]) => q.map((v, k) => `${k ? 'L' : 'M'}${v[0].toFixed(1)},${v[1].toFixed(1)}`).join(' ');
            const hx = (dx: number, dy: number) => [tip[0] + dx * Math.cos(ang) - dy * Math.sin(ang), tip[1] + dx * Math.sin(ang) + dy * Math.cos(ang)].map((v) => v.toFixed(1)).join(',');
            const headPts = `${hx(0, 0)} ${hx(-head, head * 0.62)} ${hx(-head, -head * 0.62)}`;
            const dash = a.dash ? `${w * 1.5} ${w * 1.9}` : undefined; // đường dự định đi (ep34)
            return (
              <g key={`ar${i}`} opacity={fadeOut(a.fade, 0.3)}>
                <path d={d(body)} fill="none" stroke={COLORS.ink} strokeWidth={w + 9 * u} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
                <path d={d(body)} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
                <polygon points={headPts} fill={col} stroke={COLORS.ink} strokeWidth={5 * u} strokeLinejoin="round" />
              </g>
            );
          })}
          {dots.map((dt, i) => {
            if (f < (dt.from ?? 0)) return null;
            const [cx, cy] = X(dotAt(dt.path as number[][]));
            const r = (dt.r ?? 22) * u;
            const op = fadeOut(dt.fade);
            if (op <= 0.01) return null;
            const col = sideCol(dt.side);
            const ph = ((f - (dt.from ?? 0)) % 36) / 36; // vòng sáng lan ra mỗi 1,2 giây
            return (
              <g key={`dt${i}`} opacity={op}>
                {dt.pulse !== false && <circle cx={cx} cy={cy} r={r * (1 + 1.6 * ph)} fill="none" stroke={col} strokeWidth={6 * u} opacity={0.85 * (1 - ph)} />}
                <circle cx={cx} cy={cy} r={r + 5 * u} fill={COLORS.ink} />
                <circle cx={cx} cy={cy} r={r} fill={col} />
                <circle cx={cx - r * 0.3} cy={cy - r * 0.3} r={r * 0.28} fill="rgba(255,255,255,0.55)" />
              </g>
            );
          })}
          {marks.filter((m) => m.kind === 'block').map((m, i) => {
            const s = appear(m.from ?? 0);
            const [cx, cy] = X(m.at as Pt), len = 70 * u * s;
            return (
              <g key={`bl${i}`} transform={`rotate(${m.angle ?? 0} ${cx} ${cy})`} opacity={Math.min(1, s)}>
                <line x1={cx - len} y1={cy} x2={cx + len} y2={cy} stroke={COLORS.ink} strokeWidth={30 * u} strokeLinecap="round" />
                <line x1={cx - len} y1={cy} x2={cx + len} y2={cy} stroke={COLORS.ta} strokeWidth={20 * u} strokeLinecap="round" />
              </g>
            );
          })}
          {marks.filter((m) => m.kind === 'clash').map((m, i) => {
            const s = appear(m.from ?? 0);
            if (s <= 0.01) return null;
            const [cx, cy] = X(m.at as Pt), R = 46 * u * s, r = R * 0.45;
            const star = Array.from({length: 16}, (_, k) => {
              const rr = k % 2 ? r : R, a = (Math.PI * k) / 8 - Math.PI / 2;
              return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
            }).join(' ');
            return <polygon key={`cl${i}`} points={star} fill={COLORS.star} stroke={COLORS.ta} strokeWidth={7 * u} strokeLinejoin="round" />;
          })}
        </svg>
        {places.map((pl, i) => pill(pl.text as string, pl.at as Pt, appear(pl.from ?? 0), `pl${i}`))}
        {marks.filter((m) => m.label).map((m, i) => {
          const at = m.at as Pt;
          return pill(m.label as string, [at[0], at[1] + (m.kind === 'siege' ? (m.r ?? 0.08) * (W / H) + 0.05 : 0.075)], appear((m.from ?? 0) + 6), `ml${i}`, 28);
        })}
        {arrows.filter((a) => a.label).map((a, i) => {
          const pts = a.pts as Pt[];
          const at = a.label_at ?? pts[Math.floor(pts.length / 2)];
          return pill(a.label as string, at, appear((a.from ?? 0) + Math.round((a.dur ?? 30) * 0.6)), `al${i}`, 28);
        })}
      </AbsoluteFill>
      {title && (
        <div style={{position: 'absolute', top: topPx, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
          <div style={{padding: `${12 * u}px ${30 * u}px ${8 * u}px`, borderRadius: 14 * u, background: theme.panel, color: theme.fg, fontFamily: theme.font, fontWeight: 800, fontSize: 44 * u, lineHeight: 1.3, textShadow: theme.textShadow}}>
            {title}
          </div>
        </div>
      )}
      {legend && (legendRows.length > 0 || note) && (
        <div style={{position: 'absolute', ...legendPos, padding: `${14 * u}px ${20 * u}px`, borderRadius: 12 * u, background: COLORS.paper, border: `${3 * u}px solid ${COLORS.ink}`, fontFamily: theme.font, color: COLORS.ink}}>
          {legendRows.map(([side, label]) => (
            <div key={side} style={{display: 'flex', alignItems: 'center', gap: 14 * u, fontWeight: 800, fontSize: 28 * u, lineHeight: 1.4}}>
              <svg width={64 * u} height={24 * u} viewBox="0 0 64 24">
                <line x1="2" y1="12" x2="44" y2="12" stroke={COLORS.ink} strokeWidth="13" strokeLinecap="round" />
                <line x1="2" y1="12" x2="44" y2="12" stroke={side === 'ta' ? COLORS.ta : COLORS.dich} strokeWidth="7" strokeLinecap="round" />
                <polygon points="62,12 42,2 42,22" fill={side === 'ta' ? COLORS.ta : COLORS.dich} stroke={COLORS.ink} strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
              {label}
            </div>
          ))}
          {note && <div style={{marginTop: legendRows.length ? 4 * u : 0, fontWeight: 600, fontSize: (legendRows.length ? 20 : 24) * u, opacity: 0.8}}>{note}</div>}
        </div>
      )}
    </AbsoluteFill>
  );
};
