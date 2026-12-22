#!/usr/bin/env node
// =============================================================================
// server.mjs — Ứng dụng Xưởng Phim (giai đoạn 5): bảng điều khiển chạy trên máy
//
//   node _workflows/app/server.mjs [--port 4321] [--open]      → http://localhost:4321
//   (hoặc bấm đúp Xuong-Phim.cmd ở gốc xưởng)
//
// Đọc/ghi TRỰC TIẾP các file của xưởng — không có cơ sở dữ liệu riêng:
//   projects/<id>/project.json · STATUS.md · episodes/<ep>/… · studio.config.json · formats/
// Việc nặng (Claude Code chạy nền, dựng video, TTS) chạy qua _workflows/bin/job_run.mjs.
//
// An toàn: chỉ nghe ở 127.0.0.1; kiểm Host (chống DNS rebinding); mọi thao tác ghi cần mã phiên
// (x-studio-token) chỉ trang của chính ứng dụng biết; khóa API không bao giờ gửi về trình duyệt.
// Nút Duyệt / Trả về là chữ ký của chủ kênh — agent không gọi các API đó.
// =============================================================================
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as P from '../lib/paths.mjs';
import * as R from '../lib/roles.mjs';
import * as G from '../lib/gates.mjs';
import * as V from '../lib/vault.mjs';
import * as C from '../lib/connectors.mjs';
import * as T from '../lib/tools.mjs';
import { validate } from '../lib/schema.mjs';
import * as J from '../lib/jobs.mjs';
import * as A from '../lib/autopilot.mjs';

const APP_DIR = path.join(P.ROOT, '_workflows', 'app'); // theo gốc xưởng, không theo vị trí file (bản rút gọn mã gộp file)
const PUB = path.join(APP_DIR, 'public');
const read = G.readText;
const readJ = (p) => JSON.parse(read(p));
const writeJ = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8');
const APP = readJ(path.join(APP_DIR, 'app.json'));
const TOKEN = crypto.randomBytes(18).toString('hex');
const STUDIO_JS = path.join(P.ROOT, '_workflows', 'bin', 'studio.mjs');
const today = G.today;

class HttpError extends Error { constructor(code, msg, extra) { super(msg); this.code = code; this.extra = extra; } }
const bad = (msg, extra) => { throw new HttpError(400, msg, extra); };

function runStudio(args) {
  const r = spawnSync(process.execPath, [STUDIO_JS, ...args], { cwd: P.ROOT, encoding: 'utf8', windowsHide: true });
  return { ok: r.status === 0, code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}
const safeProject = (id) => { try { return P.loadProject(id); } catch { return {}; } };

// ---------------------------------------------------------------- STATUS.md ---
function parseStatus(md, scope) {
  const tasks = md.split('\n').filter((l) => /^\|\s*T-\d+/.test(l)).map((l) => {
    const c = l.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    return { scope, id: c[0], task: c[1], stage: c[2], owner: c[3], status: c[4], updated: c[5], note: c[6] };
  });
  const i = md.indexOf('## Nhật ký');
  const log = (i >= 0 ? md.slice(i) : '').split('\n').filter((l) => /^- \d{4}-\d{2}-\d{2}/.test(l)).slice(0, 20).map((l, n) => ({ scope, date: l.slice(2, 12), order: n, text: l.slice(2) }));
  return { tasks, log };
}
function nextTaskId() {
  let max = 0;
  for (const f of [P.STUDIO_STATUS, ...P.listProjects().map((p) => P.statusFile(p))]) for (const m of read(f).matchAll(/\bT-(\d+)/g)) max = Math.max(max, Number(m[1]));
  return `T-${String(max + 1).padStart(3, '0')}`;
}
function addLogLine(file, line) {
  let md = read(file);
  if (!md) return;
  const lines = md.split('\n');
  const h = lines.findIndex((l) => /^## Nhật ký/.test(l));
  if (h < 0) { fs.writeFileSync(file, md.replace(/\n*$/, `\n\n## Nhật ký\n\n${line}\n`), 'utf8'); return; }
  let i = h + 1;
  while (i < lines.length && !/^- /.test(lines[i]) && !/^## /.test(lines[i])) i++;
  lines.splice(i, 0, line);
  fs.writeFileSync(file, lines.join('\n'), 'utf8');
}
// Chèn dòng vào cuối bảng đầu tiên sau tiêu đề "## <heading>"
function appendTableRow(file, heading, row) {
  const lines = read(file).split('\n');
  const h = lines.findIndex((l) => l.startsWith(`## ${heading}`));
  if (h < 0) return false;
  let i = h + 1;
  while (i < lines.length && !/^\|/.test(lines[i])) { if (/^## /.test(lines[i])) return false; i++; }
  while (i < lines.length && /^\|/.test(lines[i])) i++;
  lines.splice(i, 0, row);
  fs.writeFileSync(file, lines.join('\n'), 'utf8');
  return true;
}

// ------------------------------------------------------------------ tổng quan ---
function runningCards() {
  const dir = path.join(P.ROOT, '.studio', 'running');
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => f.endsWith('.json')).flatMap((f) => { try { return [JSON.parse(read(path.join(dir, f)))]; } catch { return []; } });
}
function episodeSummary(project, ep, dir, st) {
  const brief = G.frontmatter(read(path.join(dir, G.GATE_FILES.G0))) || {};
  const row = st.tasks.find((t) => t.task.includes(ep));
  const title = row ? row.task.replace(ep, '').replace(/^\s*[—–-]\s*/, '').trim() : brief.topic || '';
  return { id: ep, project, title, mode: brief.mode, format: brief.format, format_id: P.formatIdOfBrief(brief), target: brief.target_duration_sec, row, gates: G.episodeGates(dir) };
}
function state() {
  const studio = parseStatus(read(P.STUDIO_STATUS), '_studio');
  const reviews = [];
  const projects = P.listProjects().map((id) => {
    const pj = safeProject(id);
    const st = parseStatus(read(P.statusFile(id)), id);
    const episodes = P.listEpisodes(id).map(({ id: ep, dir }) => episodeSummary(id, ep, dir, st));
    for (const e of episodes) for (const g of e.gates) if (g.status === 'review') reviews.push({ project: id, project_name: pj.name || id, ep: e.id, title: e.title, gate: g.gate, name: g.name, file: g.file });
    const p0 = pj.gate?.status ?? 'missing';
    if (p0 !== 'approved') reviews.unshift({ project: id, project_name: pj.name || id, ep: null, gate: 'P0', name: 'Hồ sơ dự án', status: p0 });
    return { id, name: pj.name || id, status: pj.status, formats: pj.formats || [], niche: pj.channel?.niche ?? '', p0, p0_at: pj.gate?.approved_at ?? null, tasks: st.tasks, log: st.log, episodes };
  });
  const history = R.readHistory().slice(-12).reverse();
  return { app: APP, now: Date.now(), current: (() => { try { return P.currentProject(); } catch { return null; } })(), studio, projects, running: runningCards(), history, reviews, jobs: listJobs(8) };
}

// ------------------------------------------------------------------- dự án ---
const PROTECTED_PJ = ['$schema', 'schema_version', 'project_id', 'gate', 'created'];
function wizardMeta() {
  const schema = readJ(path.join(P.SCHEMAS_DIR, 'project.schema.json'));
  const formats = P.listFormats().flatMap((id) => { try { const f = P.loadFormat(id); return [{ id, name: f.name, status: f.status, description: f.description, suits: f['x-suits'] ?? '', effort: f['x-effort'] ?? '', aspect: f.aspect_ratio, duration: f.duration_sec, steps: f.steps.map((s) => ({ id: s.id, title: s.title, gate: s.gate })) }]; } catch { return []; } });
  let themes = {};
  try { themes = readJ(path.join(P.ROOT, 'studio_remotion', 'src', 'lib', 'themes.json')).themes; } catch { /* chưa có */ }
  const dnaDir = path.join(P.ROOT, 'templates_dna');
  const dnas = (fs.existsSync(dnaDir) ? fs.readdirSync(dnaDir) : []).filter((f) => /^dna_.*\.json$/.test(f)).map((f) => { try { const j = readJ(path.join(dnaDir, f)); return { file: `templates_dna/${f}`, niche: j.niche ?? '', format: j.format ?? '' }; } catch { return { file: `templates_dna/${f}` }; } });
  const examples = P.listProjects().map((id) => ({ id, pj: safeProject(id) }));
  const base = { bg: '#0b0f14', bg2: '#16202b', fg: '#f5f7fa', accent: '#ffcc00' }; // = DEFAULT_THEME của studio_remotion/src/lib/theme.ts
  return { schema, formats, themes: Object.entries(themes).map(([id, t]) => ({ id, name: t.name ?? id, description: t.description, colors: { ...base, ...(t.colors ?? {}) } })), dnas, projects: P.listProjects(), examples: examples.map((e) => ({ id: e.id, name: e.pj.name, channel: e.pj.channel, style: e.pj.style, voice: e.pj.voice })) };
}
function projectDetail(id) {
  const dir = P.projectDir(id);
  const pj = P.loadProject(id);
  const st = parseStatus(read(P.statusFile(id)), id);
  const schema = readJ(path.join(P.SCHEMAS_DIR, 'project.schema.json'));
  const errors = validate(pj, schema);
  const blanks = [];
  (function walk(o, pre) { for (const [k, v] of Object.entries(o ?? {})) { const p = pre ? `${pre}.${k}` : k; if (typeof v === 'string' && /\[ĐIỀN/.test(v)) blanks.push(p); else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p); } })(pj, '');
  const chars = (pj.characters ?? []).map((c) => ({ file: c, exists: fs.existsSync(path.join(dir, c)) }));
  return {
    id, project: pj, rules: read(path.join(dir, pj.rules_file || 'rules.md')), errors, blanks, characters: chars,
    tasks: st.tasks, log: st.log,
    episodes: P.listEpisodes(id).map(({ id: ep, dir: d }) => episodeSummary(id, ep, d, st)),
    formats: (pj.formats ?? []).flatMap((f) => { try { const x = P.loadFormat(f); return [{ id: f, name: x.name, aspect: x.aspect_ratio, status: x.status }]; } catch { return [{ id: f, name: f, missing: true }]; } }),
  };
}
function stripProtected(o) { const c = { ...(o ?? {}) }; for (const k of PROTECTED_PJ) delete c[k]; return c; }
function createProject({ id, name, formats, answers }) {
  if (!P.PROJECT_ID_RE.test(id ?? '')) bad('Mã dự án: chữ thường không dấu, số, gạch dưới, bắt đầu bằng chữ (vd vu_tru_bao_la)');
  if (!name?.trim()) bad('Thiếu tên hiển thị');
  if (!Array.isArray(formats) || !formats.length) bad('Chọn ít nhất một kiểu phim');
  const tmp = path.join(P.ROOT, '.studio', 'tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const f = path.join(tmp, `answers_${id}_${Date.now()}.json`);
  writeJ(f, stripProtected(answers));
  const r = runStudio(['new-project', id, '--name', name.trim(), '--formats', formats.join(','), '--from', f]);
  fs.rmSync(f, { force: true });
  if (!fs.existsSync(path.join(P.PROJECTS_DIR, id, 'project.json'))) bad(r.out || 'Không tạo được dự án');
  const fnames = formats.map((x) => { try { return P.loadFormat(x).name; } catch { return x; } }).join(' · ');
  appendTableRow(P.STUDIO_STATUS, 'Các dự án', `| ${name.trim()} | \`${id}\` | ${fnames} | ⏳ chờ duyệt | 0 | [projects/${id}/STATUS.md](projects/${id}/STATUS.md) |`);
  addLogLine(P.STUDIO_STATUS, `- ${today()} · Chủ kênh (ứng dụng Xưởng Phim) · Tạo dự án **${name.trim()}** (\`${id}\`) bằng trình hướng dẫn — hồ sơ chờ duyệt P0.`);
  return { ok: true, id, output: r.out };
}
function saveProject({ id, data }) {
  const dir = P.projectDir(id);
  const f = path.join(dir, 'project.json');
  const before = P.loadProject(id);
  const next = { ...before, ...stripProtected(data) };
  for (const k of PROTECTED_PJ) if (k in before) next[k] = before[k];
  const schema = readJ(path.join(P.SCHEMAS_DIR, 'project.schema.json'));
  const errs = validate(next, schema);
  if (errs.length) bad('Hồ sơ chưa đạt kiểm tra', { errors: errs.slice(0, 30) });
  const profileChanged = JSON.stringify({ ...before, roles: null }) !== JSON.stringify({ ...next, roles: null });
  let reset = false;
  if (profileChanged && before.gate?.status === 'approved') { next.gate = { ...before.gate, status: 'review', approved_by: null, approved_at: null, notes: `${before.gate.notes ? before.gate.notes + ' · ' : ''}${today()}: hồ sơ sửa trên ứng dụng → chờ duyệt lại` }; reset = true; }
  writeJ(f, next);
  addLogLine(P.statusFile(id), `- ${today()} · Chủ kênh (ứng dụng Xưởng Phim) · Sửa hồ sơ dự án${reset ? ' → P0 về chờ duyệt' : ''}.`);
  return { ok: true, reset };
}
function createEpisode({ project, ep_id, title, format }) {
  if (!P.EP_ID_RE.test(ep_id ?? '')) bad('Mã tập dạng epNN_ten_khong_dau (vd ep01_ho_den_vu_tru)');
  const args = ['new-ep', ep_id, '--project', project];
  if (format) args.push('--format', format);
  const r = runStudio(args);
  if (!r.ok) bad(r.out || 'Không tạo được tập');
  const tid = nextTaskId();
  const t = (title ?? '').replace(/\|/g, '/').trim();
  appendTableRow(P.statusFile(project), 'Bảng tác vụ', `| ${tid} | ${ep_id}${t ? ` — ${t}` : ''} | Ý tưởng | Chủ kênh | ⏳ Chờ | ${today()} | Điền brief (00_input_brief.md) rồi duyệt G0 |`);
  addLogLine(P.statusFile(project), `- ${today()} · Chủ kênh (ứng dụng Xưởng Phim) · Tạo tập \`${ep_id}\`${t ? ` — ${t}` : ''} (${tid}).`);
  if (t) { const bf = path.join(P.findEpisode(ep_id).dir, G.GATE_FILES.G0); let b = read(bf); if (/^topic:\s*""/m.test(b)) { b = G.fmSet(b, 'topic', t); fs.writeFileSync(bf, b, 'utf8'); } }
  return { ok: true, ep: ep_id, task: tid, output: r.out };
}

// --------------------------------------------------------------------- tập ---
const TEXT_EXT = /\.(md|json|srt|txt|csv)$/i;
const MEDIA_EXT = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
function listFiles(dir, sub, re, max = 300) {
  const d = path.join(dir, sub);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isFile() && re.test(e.name)).slice(0, max).map((e) => { const s = fs.statSync(path.join(d, e.name)); return { name: e.name, path: sub ? `${sub}/${e.name}` : e.name, size: s.size, mtime: s.mtimeMs }; }).sort((a, b) => b.mtime - a.mtime);
}
function outputDone(dir, output) {
  const first = String(output ?? '').split(/\s*\+\s*/)[0].trim();
  if (!first || first === '—') return null;
  if (/[/*]$/.test(first)) { const d = path.join(dir, first.replace(/\*$/, '').replace(/\/$/, '')); return fs.existsSync(d) && fs.readdirSync(d).some((x) => !x.startsWith('.') && x !== '_goc'); }
  return fs.existsSync(path.join(dir, first));
}
function connLabelOf(roleId, project) {
  try { const r = R.resolveRole(roleId, project); return r.primary ? { id: r.primary.id, name: r.primary.name, runner: r.primary.runner, backup: r.backup?.id ?? null } : null; } catch { return null; }
}
// Hành động của từng bước — máy chủ quyết định, trình duyệt chỉ gửi mã hành động
function stepActions(step, ctx) {
  const { ep, brief, gates, pj } = ctx;
  const g = (x) => gates.find((y) => y.gate === x)?.status;
  const need = (gate) => (g(gate) === 'approved' ? null : `cần duyệt ${gate} trước`);
  switch (step.id) {
    case 'brief': return [{ id: 'edit_brief', label: 'Sửa brief', kind: 'edit', file: G.GATE_FILES.G0 }];
    case 'nghien_cuu': return brief.mode === 'A'
      ? [{ id: 'analyze_sample', label: 'Bóc DNA video mẫu', kind: 'claude', blocked: need('G0') ?? (brief.sample_url ? null : 'brief chưa có sample_url') }]
      : [{ id: 'research', label: 'Chạy nghiên cứu', kind: 'claude', blocked: need('G0') }];
    case 'kich_ban': return [{ id: 'make_script', label: 'Viết kịch bản', kind: 'claude', blocked: need('G1') }];
    case 'soat_kich_ban': return [];
    case 'giong': return pj.voice?.mode === 'tts'
      ? [{ id: 'tts', label: 'Tạo giọng TTS + đồng bộ', kind: 'job', blocked: need('G2') }]
      : [{ id: 'audio_sync', label: 'Đồng bộ âm thanh đã thu', kind: 'job', blocked: need('G2'), hint: 'Chép file thu âm vào assets/voice/ (B01.wav, B02.wav…) rồi bấm' }];
    case 'storyboard': return [{ id: 'build_storyboard', label: 'Dựng storyboard', kind: 'claude', blocked: need('G2') }];
    case 'tao_asset': return [{ id: 'free', label: 'Nhờ Claude Code tạo ảnh', kind: 'claude_free', blocked: need('G3'), preset: `Tạo ảnh B-roll cho tập ${ep} theo 03_broll_prompts.md (vai trò tao_anh theo cách gán hiện tại; hết hạn mức thì dùng dự phòng). Chép ảnh vào assets/broll/, kiểm bằng mắt, cập nhật STATUS.md.` }];
    case 'dung': return [
      { id: 'render_stills', label: 'Ảnh kiểm', kind: 'job', blocked: need('G3') },
      { id: 'render_draft', label: 'Dựng bản nháp', kind: 'job', blocked: need('G3') },
      { id: 'render_final', label: 'Dựng bản cuối + master', kind: 'claude', blocked: need('G3') },
    ];
    case 'seo': return [{ id: 'pack_seo', label: 'Làm gói SEO', kind: 'claude', blocked: need('G3') }];
    default: return [];
  }
}
function episodeDetail(epArg) {
  const hit = P.resolveEpisode(epArg);
  if (!hit.project) throw new HttpError(404, 'Tập không thuộc dự án nào');
  const dir = hit.dir, ep = hit.id;
  const pj = safeProject(hit.project);
  const briefText = read(path.join(dir, G.GATE_FILES.G0));
  const brief = G.frontmatter(briefText) || {};
  const fid = P.formatIdOfBrief(brief);
  let fj = null;
  try { fj = P.loadFormat(fid); } catch { /* brief lỗi */ }
  const gates = G.episodeGates(dir);
  const st = parseStatus(read(P.statusFile(hit.project)), hit.project);
  const ctx = { ep, brief, gates, pj };
  const steps = (fj?.steps ?? []).map((s) => {
    const gate = s.gate ? gates.find((x) => x.gate === s.gate) : null;
    const role = brief.mode === 'A' && s.alt_role ? s.alt_role : s.role;
    return { ...s, role, conn: connLabelOf(role, hit.project), gate_status: gate?.status ?? null, gate_file: gate?.file ?? null, done: s.id === 'soat_kich_ban' ? fs.existsSync(path.join(dir, s.output)) : outputDone(dir, s.output), actions: stepActions(s, ctx) };
  });
  return {
    id: ep, project: hit.project, project_name: pj.name || hit.project, dir: P.rel(dir), brief, format: fj ? { id: fid, name: fj.name, aspect: fj.aspect_ratio, width: fj.width, height: fj.height } : null,
    row: st.tasks.find((t) => t.task.includes(ep)) ?? null, gates, steps,
    files: listFiles(dir, '', TEXT_EXT), renders: listFiles(dir, 'renders', /\.(mp4|webm|mov|jpg|jpeg|png|srt)$/i),
    broll: listFiles(dir, 'assets/broll', /\.(png|jpe?g|webp|mp4|webm)$/i, 400), voice: listFiles(dir, 'assets/voice', /\.(wav|mp3|m4a)$/i),
    claude: !!T.findTool('claude'),
  };
}
function episodeFile(epArg, name) {
  const hit = P.resolveEpisode(epArg);
  const n = path.basename(String(name ?? ''));
  if (!TEXT_EXT.test(n)) bad('Chỉ xem được file văn bản (.md, .json, .srt, .txt)');
  const p = path.join(hit.dir, n);
  if (!fs.existsSync(p)) throw new HttpError(404, `Chưa có ${n}`);
  const text = read(p);
  return { name: n, text: text.length > 400000 ? text.slice(0, 400000) + '\n…(cắt bớt)' : text, editable: Object.values(G.GATE_FILES).includes(n) && n.endsWith('.md') };
}

// --------------------------------------------------------------- việc nền ---
const listJobs = (n) => J.listJobs(n);
const claudeCommand = (prompt, cfg) => J.claudeCommand(prompt, cfg);
function jobSpec(req) {
  const hit = P.resolveEpisode(req.ep);
  const ep = hit.id, project = hit.project;
  const cfg = R.loadConfig();
  const uv = T.findTool('uv') || 'uv';
  const brief = G.frontmatter(read(path.join(hit.dir, G.GATE_FILES.G0))) || {};
  switch (req.action) {
    case 'research': return { kind: 'claude_code', title: `Nghiên cứu ${ep}`, ...claudeCommand(`/research ${ep}`, cfg), role: 'nghien_cuu' };
    case 'analyze_sample': {
      const url = String(req.url || brief.sample_url || '');
      if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(url)) bad('Link video mẫu phải là link YouTube (https://…)');
      return { kind: 'claude_code', title: `Bóc DNA video mẫu cho ${ep}`, ...claudeCommand(`/analyze-sample ${url} ${ep}`, cfg), role: 'phan_tich_mau' };
    }
    case 'make_script': return { kind: 'claude_code', title: `Viết kịch bản ${ep}`, ...claudeCommand(`/make-script ${ep}`, cfg), role: 'bien_kich' };
    case 'build_storyboard': return { kind: 'claude_code', title: `Dựng storyboard ${ep}`, ...claudeCommand(`/build-storyboard ${ep}`, cfg), role: 'dung_storyboard' };
    case 'render_final': return { kind: 'claude_code', title: `Dựng bản cuối ${ep}`, ...claudeCommand(`/render ${ep} --final`, cfg), role: 'dung_video' };
    case 'pack_seo': return { kind: 'claude_code', title: `Gói SEO ${ep}`, ...claudeCommand(`/pack-seo ${ep}`, cfg), role: 'seo' };
    case 'free': {
      const text = String(req.text ?? '').trim();
      if (text.length < 5) bad('Ghi rõ việc cần Claude Code làm');
      if (text.startsWith('/approve')) bad('Duyệt chốt là việc của chủ kênh — dùng nút Duyệt trên trang tập');
      return { kind: 'claude_code', title: `Claude Code: ${text.slice(0, 70)}`, ...claudeCommand(`${text}\n\n(Tập đang làm: ${ep} — ${P.rel(hit.dir)}, dự án ${project}.)`, cfg), role: null };
    }
    case 'render_stills': return { kind: 'render', title: `Ảnh kiểm ${ep}`, cmd: process.execPath, args: ['scripts/render.mjs', ep, '--stills'], cwd: 'studio_remotion', role: 'dung_video' };
    case 'render_draft': return { kind: 'render', title: `Bản nháp ${ep}`, cmd: process.execPath, args: ['scripts/render.mjs', ep], cwd: 'studio_remotion', role: 'dung_video' };
    case 'tts': return { kind: 'tts', title: `Giọng TTS + đồng bộ ${ep}`, env_keys: ['ELEVENLABS_API_KEY'], role: 'giong_doc', steps: [
      { title: 'ElevenLabs đọc từng khối', cmd: uv, args: ['run', 'pipelines/elevenlabs_tts.py', 'synth', '--ep', ep] },
      { title: 'Đồng bộ âm thanh → audio_timing.json', cmd: uv, args: ['run', 'pipelines/audio_sync.py', '--ep', ep] },
    ] };
    case 'audio_sync': return { kind: 'audio', title: `Đồng bộ âm thanh ${ep}`, cmd: uv, args: ['run', 'pipelines/audio_sync.py', '--ep', ep], role: 'giong_doc' };
    default: bad(`Hành động lạ: ${req.action}`);
  }
}
function startJob(req) {
  const hit = P.resolveEpisode(req.ep);
  if (req.action !== 'free') {
    const act = episodeDetail(req.ep).steps.flatMap((s) => s.actions).find((a) => a.id === req.action);
    if (!act) bad(`Bước này không có hành động ${req.action}`);
    if (act.blocked) bad(`Chưa chạy được: ${act.blocked}`);
  }
  const spec = jobSpec(req);
  const busy = J.busyFor(hit.id);
  if (busy) bad(`Video này đang có việc chạy (${busy.title}) — chờ xong hoặc dừng ở trang Việc nền`);
  const r = J.launch({ action: req.action, ep: hit.id, project: hit.project, ...spec });
  return { ok: true, id: r.id, title: spec.title };
}
// ------------------------------------------------------------- vai trò & khóa ---
function rolesView(project) {
  const { cat, cfg, rows, problems } = R.checkAll(project || null);
  const keys = Object.fromEntries(V.listKeys().map((k) => [k.key, k.saved || k.env]));
  const pj = project ? safeProject(project) : null;
  return {
    project: project || null,
    capabilities: cat.capabilities,
    roles: rows.map((r) => ({ id: r.role.id, name: r.role.name, kind: r.role.kind, requires: r.role.requires ?? [], does: r.role.does ?? '', review_of: r.role.review_of ?? null, source: r.source, primary: r.primary ? { id: r.primary.id, model: r.primary.model ?? null } : null, backup: r.backup ? { id: r.backup.id, model: r.backup.model ?? null } : null, errs: r.errs, warns: r.warns, override: !!pj?.roles?.[r.role.id] })),
    connections: Object.entries(cfg.connections ?? {}).map(([id, c]) => { const kn = V.keyNameOf(c.secret_ref) || (c.provider ? C.PROVIDERS[c.provider]?.key : null); return { id, name: c.name, kind: c.kind, runner: c.runner, enabled: c.enabled !== false, capabilities: c.capabilities ?? [], models: c.models ?? [], default_model: c.default_model ?? null, image_model: c.image_model ?? null, web_search: c.web_search ?? null, provider: c.provider ?? null, key: kn, key_saved: kn ? !!keys[kn] : null, quota_note: c.quota_note ?? null, note: c.note ?? null }; }),
    problems,
  };
}
function assignRole({ project, role, primary, backup, model, backup_model, clear }) {
  const cat = R.loadCatalog();
  const cfg = R.loadConfig();
  const r = cat.roles[role];
  if (!r) bad(`Không có vai trò ${role}`);
  if (clear) {
    if (!project) bad('Chỉ xóa được cách gán riêng của dự án');
    const f = path.join(P.projectDir(project), 'project.json');
    const pj = readJ(f);
    if (pj.roles) delete pj.roles[role];
    writeJ(f, pj);
    return { ok: true };
  }
  const errs = [];
  for (const [label, id] of [['chính', primary], ['dự phòng', backup]]) {
    if (!id) continue;
    const c = cfg.connections?.[id];
    errs.push(...R.connErrors({ id: role, ...r }, c ? { id, ...c } : { id, missing: true }, cat).map((e) => `${label}: ${e}`));
  }
  if (!primary) errs.push('chưa chọn kết nối chính');
  if (primary && primary === backup) errs.push('dự phòng phải khác kết nối chính');
  if (errs.length) bad(errs.join(' · '));
  const a = { primary, backup: backup || null, model: model || null, ...(backup_model ? { backup_model } : {}) };
  if (project) {
    const f = path.join(P.projectDir(project), 'project.json');
    const pj = readJ(f);
    pj.roles = { ...(pj.roles ?? {}), [role]: a };
    const schema = readJ(path.join(P.SCHEMAS_DIR, 'project.schema.json'));
    const e = validate(pj, schema);
    if (e.length) bad(e.join(' · '));
    writeJ(f, pj);
  } else {
    cfg.assignments = { ...(cfg.assignments ?? {}), [role]: { ...(cfg.assignments?.[role]?.note ? { note: cfg.assignments[role].note } : {}), ...a } };
    saveConfig(cfg);
  }
  return { ok: true };
}
function saveConfig(cfg) {
  const schema = readJ(path.join(P.SCHEMAS_DIR, 'studio_config.schema.json'));
  const e = validate(cfg, schema);
  if (e.length) bad(`Cấu hình không hợp lệ: ${e.slice(0, 5).join(' · ')}`);
  writeJ(R.CONFIG_FILE, cfg);
}
function updateConnection({ id, enabled, default_model, image_model, web_search }) {
  const cfg = R.loadConfig();
  const c = cfg.connections?.[id];
  if (!c) bad(`Không có kết nối ${id}`);
  if (c.kind === 'human' && enabled === false) bad('Không tắt được kết nối người');
  if (enabled !== undefined) c.enabled = !!enabled;
  if (default_model !== undefined) c.default_model = default_model || null;
  if (image_model !== undefined) c.image_model = image_model || null;
  if (web_search !== undefined) c.web_search = !!web_search;
  if (c.runner === 'api' && c.enabled && !c.default_model && !C.PROVIDERS[c.provider]?.defaultModel) bad('Chọn model trước khi bật kết nối API (bấm Kiểm tra để lấy danh sách model)');
  saveConfig(cfg);
  return { ok: true };
}
async function testConnection({ id }) {
  const c = R.loadConfig().connections?.[id];
  if (!c) bad(`Không có kết nối ${id}`);
  if (c.provider) {
    const kn = V.keyNameOf(c.secret_ref) || C.PROVIDERS[c.provider].key;
    const key = V.getKey(kn);
    if (!key) bad(`Chưa lưu khóa ${kn} — vào trang Khóa API`);
    try {
      const models = await C.listModels(c.provider, key);
      return { ok: true, message: `Khóa hợp lệ · ${models.length} model`, models: models.slice(0, 400) };
    } catch (e) { return { ok: false, message: e.message }; }
  }
  const tool = { self: 'claude', agy: 'agy', codex: 'codex' }[c.runner];
  if (tool) { const p = T.findTool(tool); return { ok: !!p, message: p ? `Tìm thấy: ${p}` : `Không tìm thấy ${tool} trên máy` }; }
  return { ok: true, message: c.kind === 'human' || c.kind === 'manual' ? 'Việc của người — không cần kiểm' : 'Chạy bằng script; kiểm bằng cách chạy thử bước tương ứng' };
}

// ---------------------------------------------------------- CHẾ ĐỘ ĐƠN GIẢN ---
// Người dùng thường chỉ thấy: kênh → video (ý tưởng → kịch bản → bản nháp → xuất bản) → tài khoản AI.
// Logic chặng + duyệt gộp: _workflows/lib/autopilot.mjs (STUDIO_RULES.md mục 4.1).
const TEAM = [
  { id: 'viet', name: 'Viết kịch bản', desc: 'Tìm hiểu chủ đề, kiểm chứng số liệu, viết kịch bản', roles: ['bien_kich', 'nghien_cuu', 'phan_tich_mau'], lead: 'bien_kich' },
  { id: 'anh', name: 'Vẽ ảnh minh họa', desc: 'Tạo ảnh cho từng cảnh theo phong cách kênh', roles: ['tao_anh', 'prompt_hinh'], lead: 'tao_anh' },
  { id: 'giong', name: 'Giọng đọc', desc: 'Đọc kịch bản thành giọng nói', roles: ['giong_doc'], lead: 'giong_doc' },
  { id: 'xuat_ban', name: 'Tiêu đề, mô tả & quản trị', desc: 'Gói đăng YouTube, đọc số liệu sau khi đăng', roles: ['seo', 'phan_tich_so_lieu'], lead: 'seo' },
];
const FRIENDLY = { claude_code: 'Claude (Claude Code trên máy)', agy: 'Gemini (Antigravity trên máy)', codex: 'ChatGPT (Codex trên máy)', gemini_api: 'Gemini API (khóa của bạn)', openai_api: 'OpenAI API (khóa của bạn)', anthropic_api: 'Claude API (khóa của bạn)', elevenlabs: 'ElevenLabs (giọng AI)', chu_kenh: 'Tôi tự làm', veo_flow: 'Veo / Flow (làm tay)' };
const hasKey = (name) => { const k = V.listKeys().find((x) => x.key === name); if (k?.saved || k?.env) return true; return name === 'ELEVENLABS_API_KEY' && /^\s*ELEVENLABS_API_KEY\s*=\s*\S/m.test(read(path.join(P.ROOT, '.env'))); };
function connReady(id, c) {
  if (!c) return { ready: false, why: 'chưa khai báo' };
  if (c.enabled === false) return { ready: false, why: 'đang tắt' };
  const tool = { self: 'claude', agy: 'agy', codex: 'codex' }[c.runner];
  if (tool) return T.findTool(tool) ? { ready: true } : { ready: false, why: 'chưa cài trên máy' };
  const kn = V.keyNameOf(c.secret_ref) || (c.provider ? C.PROVIDERS[c.provider]?.key : null);
  if (kn && !hasKey(kn)) return { ready: false, why: 'chưa có khóa' };
  return { ready: true };
}
function setupStatus() {
  const cfg = R.loadConfig();
  const lead = (role) => { try { const r = R.resolveRole(role, null); return r.primary ? { id: r.primary.id, name: FRIENDLY[r.primary.id] ?? r.primary.name, ...connReady(r.primary.id, cfg.connections?.[r.primary.id]) } : null; } catch { return null; } };
  const items = [
    { id: 'claude', label: 'Claude Code — điều phối quy trình', ok: !!T.findTool('claude'), hint: 'Cài Claude Code (extension VS Code/Cursor) và đăng nhập' },
    ...TEAM.map((t) => { const l = lead(t.lead); return { id: t.id, label: `${t.name}: ${l?.name ?? 'chưa chọn'}`, ok: !!l?.ready, hint: l?.why ? `${l.name} ${l.why}` : 'Chọn ở trang Tài khoản AI' }; }),
    { id: 'render', label: 'Thư viện dựng video', ok: fs.existsSync(path.join(P.ROOT, 'studio_remotion', 'node_modules', 'remotion')), hint: 'Chạy: node _workflows/bin/setup.mjs --install' },
  ];
  return { items, ready: items.every((x) => x.ok) };
}
const fmtInfo = (f) => { try { const x = P.loadFormat(f); return { id: f, name: x.name, aspect: x.aspect_ratio, duration: x.duration_sec, kind: x.storyboard_format, status: x.status }; } catch { return { id: f, name: f, missing: true }; } };
function simpleHome() {
  const projects = P.listProjects().map((id) => {
    const pj = safeProject(id);
    const eps = P.listEpisodes(id).map((e) => { try { return A.simpleState(e.id, { light: true }); } catch { return null; } }).filter(Boolean).sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
    return { id, name: pj.name || id, niche: pj.channel?.niche ?? '', p0: pj.gate?.status ?? 'missing', formats: (pj.formats ?? []).map(fmtInfo), cover: eps.find((e) => e.cover) ? { ep: eps.find((e) => e.cover).id, path: eps.find((e) => e.cover).cover } : null,
      counts: { total: eps.length, running: eps.filter((e) => e.status === 'running').length, waiting: eps.filter((e) => ['review', 'need_voice'].includes(e.status)).length, failed: eps.filter((e) => e.status === 'failed').length, done: eps.filter((e) => e.stage === 'done').length },
      recent: eps.slice(0, 8).map(({ id: ep, title, stage, stage_name, status, cover, updated, duration_sec, published }) => ({ id: ep, title, stage, stage_name, status, cover, updated, duration_sec, published })),
      active: eps.filter((e) => ['running', 'review', 'need_voice', 'failed', 'ready'].includes(e.status)).map(({ id: ep, title, stage, stage_name, status, cover, steps, running }) => ({ id: ep, title, stage, stage_name, status, cover, step: steps.find((s) => s.running)?.label ?? null, started: running?.started ?? null })) };
  });
  return { app: APP, projects, setup: setupStatus(), current: (() => { try { return P.currentProject(); } catch { return null; } })() };
}
function simpleProject(id) {
  const pj = P.loadProject(id);
  const order = { review: 0, need_voice: 0, failed: 1, running: 2, ready: 3, idea: 4, done: 5 };
  const episodes = P.listEpisodes(id).map((e) => { try { return A.simpleState(e.id, { light: true }); } catch (x) { return { id: e.id, title: e.id, stage: 'idea', status: 'failed', error: x.message }; } })
    .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || (b.updated ?? 0) - (a.updated ?? 0));
  return { id, name: pj.name || id, niche: pj.channel?.niche ?? '', p0: pj.gate?.status ?? 'missing', formats: (pj.formats ?? []).map(fmtInfo), voice_mode: pj.voice?.mode ?? 'tts', voice_name: pj.voice?.voice_name ?? null, theme: pj.style?.theme ?? 'default', profile: { channel: pj.channel, style: pj.style, voice: pj.voice }, episodes };
}
function simpleTeam() {
  const cfg = R.loadConfig();
  const cat = R.loadCatalog();
  const groups = TEAM.map((t) => {
    const role = { id: t.lead, ...cat.roles[t.lead] };
    let r = null; try { r = R.resolveRole(t.lead, null); } catch { /* chưa gán */ }
    const options = Object.entries(cfg.connections ?? {}).filter(([cid, c]) => c.kind !== 'human' && R.connErrors(role, { id: cid, ...c, enabled: true }, cat).length === 0).map(([cid, c]) => ({ id: cid, name: FRIENDLY[cid] ?? c.name, ...connReady(cid, c) }));
    return { ...t, primary: r?.primary?.id ?? null, backup: r?.backup?.id ?? null, options };
  });
  const conns = ['claude_code', 'agy', 'codex', 'gemini_api', 'openai_api', 'anthropic_api', 'elevenlabs'].filter((id) => cfg.connections?.[id]).map((id) => {
    const c = cfg.connections[id];
    const kn = V.keyNameOf(c.secret_ref) || (c.provider ? C.PROVIDERS[c.provider]?.key : null);
    return { id, name: FRIENDLY[id] ?? c.name, kind: c.runner === 'api' || c.provider ? 'api' : 'tool', enabled: c.enabled !== false, key: kn, key_saved: kn ? hasKey(kn) : null, model: c.default_model ?? null, image_model: c.image_model ?? null, ...connReady(id, c), note: { claude_code: 'Bắt buộc — điều phối mọi bước, dùng gói Claude của bạn.', agy: 'Dùng gói Google Gemini của bạn (nghiên cứu, vẽ ảnh, SEO).', codex: 'Dùng gói ChatGPT của bạn — vẽ ảnh dự phòng.', elevenlabs: 'Giọng đọc AI tiếng Việt.' }[id] ?? 'Trả tiền theo lượt dùng trên tài khoản API của bạn.' };
  });
  return { groups, conns, fixed: [{ name: 'Lên phân cảnh & dựng video', who: 'Claude Code + Remotion trên máy (cố định)' }] };
}
function assignTeam({ group, primary, backup }) {
  const t = TEAM.find((x) => x.id === group);
  if (!t) bad('Nhóm việc không hợp lệ');
  const cfg = R.loadConfig();
  const cat = R.loadCatalog();
  const ok = (role, id) => id && cfg.connections?.[id] && R.connErrors({ id: role, ...cat.roles[role] }, { id, ...cfg.connections[id] }, cat).length === 0;
  if (!ok(t.lead, primary)) bad('Kết nối này không làm được việc đó, hoặc đang tắt / chưa có khóa');
  const done = [];
  for (const role of t.roles) {
    if (!ok(role, primary)) continue;
    const b = backup && backup !== primary && ok(role, backup) ? backup : null;
    assignRole({ project: null, role, primary, backup: b, model: null });
    done.push(role);
  }
  addLogLine(P.STUDIO_STATUS, `- ${today()} · Chủ kênh (ứng dụng Xưởng Phim) · Giao "${t.name}" cho ${FRIENDLY[primary] ?? primary}${backup ? ` (dự phòng: ${FRIENDLY[backup] ?? backup})` : ''} — vai trò: ${done.join(', ')}.`);
  return { ok: true, roles: done };
}
function pickModels(provider, models) {
  const ids = models.map((m) => m.id ?? m.name ?? String(m));
  const ver = (s) => Number((s.match(/(\d+(?:\.\d+)?)/) ?? [0, 0])[1]);
  const best = (re, not) => ids.filter((x) => re.test(x) && !(not && not.test(x))).sort((a, b) => ver(b) - ver(a))[0] ?? null;
  if (provider === 'gemini') return { text: best(/gemini-[\d.]+-pro/i, /image|tts|vision|embed|live|audio/i) ?? best(/gemini/i, /image|tts|embed/i), image: best(/image/i) };
  if (provider === 'openai') return { text: best(/^gpt-\d+(\.\d+)?$/i) ?? best(/^gpt-/i, /image|audio|realtime|mini|nano|search/i), image: best(/gpt-image/i) ?? best(/dall-e/i) };
  return { text: C.PROVIDERS[provider]?.defaultModel ?? ids[0] ?? null, image: null };
}
async function connectSimple({ id, key }) {
  const cfg = R.loadConfig();
  const c = cfg.connections?.[id];
  if (!c?.provider) bad('Kết nối này không dùng khóa API');
  const kn = V.keyNameOf(c.secret_ref) || C.PROVIDERS[c.provider].key;
  if (key && String(key).trim()) V.setKey(kn, String(key).trim());
  const k = V.getKey(kn);
  if (!k) bad('Dán khóa API vào ô trước');
  let models;
  try { models = await C.listModels(c.provider, k); } catch (e) { return { ok: false, message: `Khóa chưa dùng được: ${e.message}` }; }
  if (c.provider === 'elevenlabs') return { ok: true, message: 'Khóa ElevenLabs hợp lệ' };
  const pick = pickModels(c.provider, models);
  updateConnection({ id, enabled: true, default_model: c.default_model || pick.text, ...(c.capabilities?.includes('sinh_anh') ? { image_model: c.image_model || pick.image } : {}) });
  return { ok: true, message: `Đã kết nối · model ${c.default_model || pick.text}${pick.image && c.capabilities?.includes('sinh_anh') ? ` · ảnh ${c.image_model || pick.image}` : ''}` };
}
async function voices(lang) {
  const LANG_HINT = lang === 'en' ? /american|british|english|australian|\ben\b/i : /viet/i;
  const key = V.getKey('ELEVENLABS_API_KEY') || (read(path.join(P.ROOT, '.env')).match(/^\s*ELEVENLABS_API_KEY\s*=\s*['"]?([^'"\s#]+)/m)?.[1] ?? null);
  if (!key) return { ok: false, need_key: true, voices: [] };
  try {
    const r = await fetch((process.env.STUDIO_API_BASE_ELEVENLABS || 'https://api.elevenlabs.io') + '/v1/voices', { headers: { 'xi-api-key': key } });
    if (!r.ok) return { ok: false, message: `ElevenLabs báo lỗi ${r.status}`, voices: [] };
    const j = await r.json();
    // giọng riêng của tài khoản (nhân bản/thư viện) và giọng đúng ngôn ngữ của kênh lên đầu
    const rank = (v) => (v.category && v.category !== 'premade' ? 0 : 2) + (LANG_HINT.test(JSON.stringify(v.labels ?? {}) + (v.name ?? '')) ? 0 : 1);
    return { ok: true, voices: (j.voices ?? []).map((v) => ({ id: v.voice_id, name: v.name, preview: v.preview_url ?? null, category: v.category ?? null, labels: v.labels ?? {}, description: v.description ?? v.labels?.description ?? '' })).sort((a, b) => rank(a) - rank(b)) };
  } catch (e) { return { ok: false, message: e.message, voices: [] }; }
}
function createChannel(b) {
  const name = String(b.name ?? '').trim();
  if (name.length < 2) bad('Đặt tên kênh');
  let id = String(b.id ?? '').trim() || (name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36) || 'kenh');
  if (!/^[a-z]/.test(id)) id = `kenh_${id}`;
  const base = id; let k = 2;
  while (P.listProjects().includes(id)) id = `${base}_${k++}`;
  const formats = (Array.isArray(b.formats) ? b.formats : []).filter((f) => P.listFormats().includes(f));
  if (!formats.length) bad('Chọn ít nhất một kiểu video');
  const v = b.voice ?? {};
  const tts = v.mode !== 'human';
  // Ngôn ngữ lời thoại/phụ đề/gói đăng của kênh (lib/lang.mjs) — tiếng Anh cho khán giả nước ngoài
  const language = b.language === 'en' ? 'en' : 'vi';
  const en = language === 'en';
  const answers = {
    name,
    channel: { niche: String(b.niche ?? '').trim() || '[ĐIỀN]', language, audience: String(b.audience ?? '').trim() || '[ĐIỀN]', tone: String(b.tone ?? '').trim() || '[ĐIỀN]', address: String(b.address ?? '').trim() || (en ? 'I – you' : 'mình – bạn'), cta: String(b.cta ?? '').trim() || (en ? 'Follow for the next episode!' : 'Theo dõi kênh để xem tập tiếp theo'), schedule: String(b.schedule ?? '').trim() || 'Linh hoạt — đăng khi video xong', youtube_url: null },
    formats,
    style: { visual: String(b.visual ?? '').trim() || '[ĐIỀN]', style_anchor: String(b.style_anchor ?? '').trim() || null, style_anchor_ref: null, theme: wizardMeta().themes.some((t) => t.id === b.theme) ? String(b.theme) : 'default', reference_images: [] },
    characters: [],
    voice: tts ? { mode: 'tts', provider: 'elevenlabs', voice_id: v.voice_id || null, voice_name: v.voice_name || null, model: null, speech_rate_sps: 3.8 } : { mode: 'human', provider: null, voice_id: null, voice_name: null, model: null, speech_rate_sps: 3.8 },
    dna_default: null, youtube: { analytics: false, token_file: null }, roles: {},
  };
  if (tts && !answers.voice.voice_id) bad('Chọn một giọng đọc (hoặc chọn "Tôi tự thu âm")');
  createProject({ id, name, formats, answers });
  if (en && b.translate !== false) addTranslateRule(id);
  const r = G.decideP0({ project: id, action: 'approve', confirm: true, note: 'Chủ kênh tạo kênh bằng trình hướng dẫn đơn giản và bấm "Tạo kênh" sau khi xem lại hồ sơ (ứng dụng Xưởng Phim).' });
  if (!r.ok) return { ok: true, id, p0: false, warning: r.error };
  try { P.setCurrentProject(id); } catch { /* bỏ qua */ }
  return { ok: true, id, p0: true };
}
// Chủ kênh chọn "kèm bản dịch tiếng Việt" khi tạo kênh tiếng Anh → ghi thành luật riêng của dự án (skill 03/06 đọc luật này)
function addTranslateRule(id) {
  const f = path.join(P.projectDir(id), P.loadProject(id).rules_file || 'rules.md');
  const t = read(f);
  if (!t || /Duyệt bằng tiếng Việt/.test(t)) return;
  const rule = `## 5. Ngôn ngữ & bản duyệt\n\n- **Duyệt bằng tiếng Việt** (chủ kênh chọn khi tạo kênh bằng ứng dụng, ${today()}): video làm bằng tiếng Anh (\`project.json → channel.language: en\`). Mọi file chủ kênh cần duyệt — brief, kịch bản, gói đăng — có **bản dịch tiếng Việt đặt cạnh từng câu tiếng Anh**, để chủ kênh hiểu hết trước khi duyệt.\n`;
  fs.writeFileSync(f, `${t.replace(/\s*$/, '')}\n\n${rule}`, 'utf8');
}
function openFolder({ ep, sub }) {
  const hit = P.resolveEpisode(ep);
  const s = String(sub ?? 'renders');
  if (!['renders', 'renders/thumbs', 'assets/voice', 'assets/broll'].includes(s)) bad('Thư mục không hợp lệ');
  const d = path.join(hit.dir, ...s.split('/'));
  fs.mkdirSync(d, { recursive: true });
  if (process.platform === 'win32') spawn('explorer.exe', [d], { detached: true, stdio: 'ignore' }).unref();
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [d], { detached: true, stdio: 'ignore' }).unref();
  return { ok: true };
}
// Tải file thu âm (thân yêu cầu là dữ liệu thô) — ghi thẳng xuống đĩa, giới hạn 600 MB
async function uploadVoice(req, url) {
  const ep = url.searchParams.get('ep'), name = url.searchParams.get('name');
  const hit = P.resolveEpisode(ep ?? '');
  const n = path.basename(String(name ?? ''));
  if (!/^[\w .()-]+\.(wav|mp3|m4a|flac)$/i.test(n)) bad('Chỉ nhận file âm thanh .wav, .mp3, .m4a, .flac (tên không dấu)');
  const d = path.join(hit.dir, 'assets', 'voice');
  fs.mkdirSync(d, { recursive: true });
  const tmp = path.join(d, `.${n}.part`);
  let size = 0;
  const ws = fs.createWriteStream(tmp);
  try {
    for await (const c of req) { size += c.length; if (size > 600 * 1024 * 1024) throw new HttpError(413, 'File quá lớn (tối đa 600 MB)'); if (!ws.write(c)) await new Promise((r) => ws.once('drain', r)); }
    await new Promise((r, j) => ws.end((e) => (e ? j(e) : r())));
    fs.renameSync(tmp, path.join(d, n));
  } catch (e) { ws.destroy(); fs.rmSync(tmp, { force: true }); throw e; }
  return { ok: true, name: n, size };
}

// ---------------------------------------------------------------- HTTP ---
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
function sendJson(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
async function body(req) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > 8 * 1024 * 1024) throw new HttpError(413, 'Dữ liệu quá lớn'); chunks.push(c); }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpError(400, 'JSON hỏng'); }
}
function serveMedia(req, res, url) {
  const hit = P.resolveEpisode(url.searchParams.get('ep') ?? '');
  const f = String(url.searchParams.get('f') ?? '').replace(/\\/g, '/');
  if (!/^(renders|assets)\//.test(f) || f.split('/').includes('..')) throw new HttpError(403, 'Không được mở file này');
  const p = path.join(hit.dir, f);
  const type = MEDIA_EXT[path.extname(p).toLowerCase()];
  if (!type || !fs.existsSync(p)) throw new HttpError(404, 'Không có file');
  const size = fs.statSync(p).size;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
  if (m) {
    const start = m[1] ? Number(m[1]) : size - Number(m[2]);
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start < 0) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    fs.createReadStream(p, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(p).pipe(res);
  }
}

const routes = {
  'GET /api/state': () => state(),
  'GET /api/wizard': () => wizardMeta(),
  'GET /api/project': (q) => projectDetail(q.get('id')),
  'POST /api/project/create': (b) => createProject(b),
  'POST /api/project/save': (b) => saveProject(b),
  'POST /api/project/validate': (b) => ({ errors: validate({ ...b.data }, readJ(path.join(P.SCHEMAS_DIR, 'project.schema.json'))) }),
  'POST /api/project/rules': (b) => { const d = P.projectDir(b.id); const pj = P.loadProject(b.id); fs.writeFileSync(path.join(d, pj.rules_file || 'rules.md'), String(b.text ?? ''), 'utf8'); addLogLine(P.statusFile(b.id), `- ${today()} · Chủ kênh (ứng dụng Xưởng Phim) · Sửa luật riêng của dự án (rules.md).`); return { ok: true }; },
  'POST /api/project/select': (b) => { P.setCurrentProject(b.id); return { ok: true }; },
  'POST /api/project/p0': (b) => G.decideP0({ project: b.id, action: b.action, note: b.note, confirm: b.confirm }),
  'POST /api/episode/create': (b) => createEpisode(b),
  'GET /api/episode': (q) => episodeDetail(q.get('ep')),
  'GET /api/episode/file': (q) => episodeFile(q.get('ep'), q.get('name')),
  'POST /api/episode/file': (b) => ({ ok: true, ...G.saveEpisodeFile(b.ep, b.name, String(b.content ?? '')) }),
  'POST /api/episode/gate': (b) => G.decide(b),
  'POST /api/episode/validate': (b) => { const hit = P.resolveEpisode(b.ep); const files = ['03_storyboard.json', 'audio_timing.json'].map((f) => path.join(hit.dir, f)).filter((f) => fs.existsSync(f)); return files.length ? runStudio(['validate', ...files]) : { ok: true, out: 'Chưa có file JSON nào để kiểm' }; },
  'GET /api/jobs': () => listJobs(60),
  'POST /api/jobs': (b) => startJob(b),
  'GET /api/jobs/log': (q) => J.jobLog(q.get('id'), q.get('from')),
  'POST /api/jobs/stop': (b) => J.stopJob(b.id),
  'GET /api/roles': (q) => rolesView(q.get('project')),
  'POST /api/roles/assign': (b) => assignRole(b),
  'POST /api/connections/update': (b) => updateConnection(b),
  'POST /api/connections/test': (b) => testConnection(b),
  'GET /api/keys': () => V.listKeys().map(({ key, name, url, saved, set_at, protector, env }) => ({ key, name, url, saved, set_at, protector, env })),
  'POST /api/keys/set': (b) => { V.setKey(String(b.key ?? ''), b.value); return { ok: true }; },
  'POST /api/keys/delete': (b) => ({ ok: V.deleteKey(String(b.key ?? '')) }),
  'GET /api/doctor': () => ({ rows: T.doctor(), app: APP, root: P.ROOT, platform: process.platform }),
  'GET /api/usage': () => usageSummary(),
  // chế độ đơn giản
  'GET /api/simple/home': () => simpleHome(),
  'GET /api/simple/project': (q) => simpleProject(q.get('id')),
  'GET /api/simple/episode': (q) => A.simpleState(q.get('ep')),
  'GET /api/simple/team': () => simpleTeam(),
  'GET /api/simple/voices': (q) => voices(q.get('lang')),
  'POST /api/simple/channel': (b) => createChannel(b),
  'POST /api/simple/idea': (b) => A.submitIdea(b, { createEpisode }),
  'POST /api/simple/approve_script': (b) => A.approveScript(b.ep),
  'POST /api/simple/revise': (b) => A.revise(b.ep, b),
  'POST /api/simple/publish': (b) => A.publish(b.ep),
  'POST /api/simple/finalize': (b) => A.finalize(b.ep, b),
  'POST /api/simple/resume': (b) => A.resume(b.ep),
  'POST /api/simple/stop': (b) => { const j = J.busyFor(P.resolveEpisode(b.ep).id); if (!j) bad('Không có việc đang chạy'); return J.stopJob(j.id); },
  'POST /api/simple/thumb_bg': (b) => A.setThumbBg(b.ep, b),
  'POST /api/simple/published': (b) => A.markPublished(b.ep, b),
  'POST /api/simple/open': (b) => openFolder(b),
  'POST /api/simple/team': (b) => assignTeam(b),
  'POST /api/simple/connect': (b) => connectSimple(b),
  'POST /api/simple/upload': () => null, // xử lý riêng (dữ liệu thô) trong startServer
};
function usageSummary() {
  const h = R.readHistory();
  const by = {};
  for (const r of h) {
    const k = r.quota_group || r.kind || 'khác';
    const x = (by[k] ??= { group: k, runs: 0, fails: 0, tokens_in: 0, tokens_out: 0, units: 0, cost_usd: 0, last: 0 });
    x.runs++; if (r.rc) x.fails++;
    x.tokens_in += r.tokens_in ?? 0; x.tokens_out += r.tokens_out ?? 0; x.units += r.units ?? 0; x.cost_usd += r.cost_usd ?? 0; x.last = Math.max(x.last, r.ended ?? 0);
  }
  return Object.values(by).sort((a, b) => b.last - a.last);
}

function startServer(port, open) {
  const allowedHosts = () => new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const server = http.createServer(async (req, res) => {
    try {
      if (!allowedHosts().has(String(req.headers.host ?? '').toLowerCase())) throw new HttpError(403, 'Host không hợp lệ');
      const url = new URL(req.url, `http://127.0.0.1:${port}`);
      if (url.pathname === '/media') return serveMedia(req, res, url);
      if (url.pathname.startsWith('/api/')) {
        const key = `${req.method} ${url.pathname}`;
        const fn = routes[key];
        if (!fn) throw new HttpError(404, `Không có API ${key}`);
        if (req.method !== 'GET' && req.headers['x-studio-token'] !== TOKEN) throw new HttpError(403, 'Thiếu mã phiên — tải lại trang');
        if (key === 'POST /api/simple/upload') return sendJson(res, 200, await uploadVoice(req, url));
        const out = await fn(req.method === 'GET' ? url.searchParams : await body(req));
        return sendJson(res, 200, out ?? { ok: true });
      }
      const file = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
      if (file.includes('..') || !/^[\w./-]+$/.test(file)) throw new HttpError(404, 'Không có trang');
      const p = path.join(PUB, file);
      if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
        // đường dẫn của trang (vd /tap/ep01) → trả index.html
        if (!path.extname(file)) return sendIndex(res);
        throw new HttpError(404, 'Không có file');
      }
      if (file === 'index.html') return sendIndex(res);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(p).pipe(res);
    } catch (e) {
      const code = e instanceof HttpError ? e.code : e.status ? e.status : e instanceof P.StudioPathError ? 404 : 500;
      if (code === 500) console.error(e);
      if (!res.headersSent) sendJson(res, code, { ok: false, error: e.message, ...(e.extra ?? {}) });
      else res.end();
    }
  });
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && port < 4340) { port++; server.listen(port, '127.0.0.1'); }
    else { console.error(e.message); process.exit(1); }
  });
  server.on('listening', () => {
    const url = `http://localhost:${port}`;
    console.log(`${APP.name} ${APP.version} (${APP.channel}) — ${url}   (Ctrl+C để tắt)`);
    if (open) {
      if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  });
  server.listen(port, '127.0.0.1');
  return server;
}
function sendIndex(res) {
  const html = read(path.join(PUB, 'index.html')).replace('%%TOKEN%%', TOKEN).replaceAll('%%VERSION%%', APP.version);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

export function main(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--port');
  const port = i >= 0 ? Number(argv[i + 1]) : APP.default_port;
  return startServer(port, argv.includes('--open'));
}
const SELF = fileURLToPath(import.meta.url);
if (path.basename(SELF) === 'server.mjs' && process.argv[1] && path.resolve(process.argv[1]) === SELF) main();
