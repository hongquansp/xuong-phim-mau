// =============================================================================
// roles.mjs — Phân giải vai trò AI → kết nối (kế hoạch xưởng đa dự án, mục 7)
//
//   _workflows/roles.json   danh mục vai trò + khả năng bắt buộc (lõi)
//   studio.config.json      kết nối (không chứa khóa) + cách gán mặc định của xưởng
//   project.json → roles    dự án ghi đè cách gán
//
// Dùng chung cho studio.mjs (roles, usage) và role_run.mjs (giao việc theo vai trò).
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import * as P from './paths.mjs';

export const ROLES_FILE = path.join(P.ROOT, '_workflows', 'roles.json');
export const CONFIG_FILE = path.join(P.ROOT, 'studio.config.json');
export const HISTORY_FILE = path.join(P.ROOT, '.studio', 'history.jsonl');

const readJ = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
export const loadCatalog = () => readJ(ROLES_FILE);
export const loadConfig = () => (fs.existsSync(CONFIG_FILE) ? readJ(CONFIG_FILE) : { connections: {}, assignments: {} });

/** Cách gán của một vai trò: dự án ghi đè → mặc định của xưởng. */
export function resolveRole(roleId, projectId, ctx = {}) {
  const cat = ctx.cat ?? loadCatalog();
  const cfg = ctx.cfg ?? loadConfig();
  const role = cat.roles[roleId];
  if (!role) throw new P.StudioPathError(`Không có vai trò "${roleId}" — danh sách: ${Object.keys(cat.roles).join(', ')}`);
  const pj = projectId ? P.loadProject(projectId) : {};
  const over = pj.roles?.[roleId];
  const base = cfg.assignments?.[roleId];
  const a = over ?? base ?? null;
  const conn = (id, model) => (id ? { id, model: model ?? null, ...(cfg.connections?.[id] ?? { missing: true }) } : null);
  // Khả năng bắt buộc theo ngôn ngữ của dự án (vd kênh tiếng Anh: biên kịch cần viet_dai_en thay cho viet_dai_vi)
  const lang = String(pj.channel?.language ?? 'vi').slice(0, 2).toLowerCase();
  const requires = role.requires_by_language?.[lang] ?? role.requires;
  return {
    role: { id: roleId, ...role, requires },
    source: over ? `dự án ${projectId}` : base ? 'xưởng' : null,
    primary: a ? conn(a.primary, a.model) : null,
    backup: a?.backup ? conn(a.backup, a.backup_model) : null,
  };
}

/** Lỗi khi gán kết nối c cho vai trò role (rỗng = hợp lệ). */
export function connErrors(role, c, cat) {
  if (!c) return [];
  if (c.missing) return [`kết nối "${c.id}" chưa khai báo trong studio.config.json`];
  const errs = [];
  if (c.enabled === false) errs.push(`kết nối "${c.id}" đang tắt`);
  if (role.kind === 'human' && c.kind !== 'human') errs.push(`vai trò người phải gán cho người (đang: ${c.id})`);
  const lack = (role.requires ?? []).filter((x) => !(c.capabilities ?? []).includes(x));
  if (lack.length) errs.push(`${c.id} thiếu khả năng: ${lack.map((x) => cat.capabilities[x]?.name ?? x).join(', ')}`);
  return errs;
}

/** Kiểm toàn bộ cách gán (của xưởng, hoặc sau khi áp ghi đè của một dự án). */
export function checkAll(projectId) {
  const cat = loadCatalog();
  const cfg = loadConfig();
  const rows = [];
  const problems = [];
  const unknownCap = new Set();
  for (const c of Object.values(cfg.connections ?? {})) for (const x of c.capabilities ?? []) if (!cat.capabilities[x]) unknownCap.add(x);
  for (const [, r] of Object.entries(cat.roles)) for (const x of [...(r.requires ?? []), ...Object.values(r.requires_by_language ?? {}).flat()]) if (!cat.capabilities[x]) unknownCap.add(x);
  if (unknownCap.size) problems.push(`khả năng không có trong roles.json → capabilities: ${[...unknownCap].join(', ')}`);
  for (const id of Object.keys(cfg.assignments ?? {})) if (!cat.roles[id]) problems.push(`studio.config.json gán vai trò lạ "${id}"`);
  if (projectId) for (const id of Object.keys(P.loadProject(projectId).roles ?? {})) if (!cat.roles[id]) problems.push(`project.json (${projectId}) gán vai trò lạ "${id}"`);
  for (const id of Object.keys(cat.roles)) {
    const r = resolveRole(id, projectId, { cat, cfg });
    const errs = [];
    if (!r.primary) errs.push('chưa gán');
    errs.push(...connErrors(r.role, r.primary, cat));
    errs.push(...connErrors(r.role, r.backup, cat).map((e) => `dự phòng: ${e}`));
    const warns = [];
    if (r.role.review_of) {
      const w = resolveRole(r.role.review_of, projectId, { cat, cfg });
      if (w.primary && r.primary && w.primary.id === r.primary.id && (w.primary.model ?? '') === (r.primary.model ?? '')) warns.push(`soát bằng cùng kết nối với "${r.role.review_of}" (${r.primary.id}) — nên dùng model khác`);
    }
    rows.push({ ...r, errs, warns });
  }
  // Khóa API lọt vào cấu hình?
  const raw = fs.existsSync(CONFIG_FILE) ? fs.readFileSync(CONFIG_FILE, 'utf8') : '';
  if (/(sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|"(api_?key|token|secret|password)"\s*:)/i.test(raw)) problems.push('studio.config.json có vẻ chứa khóa/token — khóa chỉ được để trong .secrets/ hoặc biến môi trường');
  return { cat, cfg, rows, problems };
}

/** Ghi một dòng vào .studio/history.jsonl (bảng tiến độ đọc file này). */
export function logUsage(rec) {
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
  const now = Math.floor(Date.now() / 1000);
  fs.appendFileSync(HISTORY_FILE, JSON.stringify({ started: now, ended: now, rc: 0, ...rec }) + '\n');
}

export function readHistory() {
  if (!fs.existsSync(HISTORY_FILE)) return [];
  return fs.readFileSync(HISTORY_FILE, 'utf8').split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}
