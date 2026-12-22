// =============================================================================
// jobs.mjs — Việc nền của ứng dụng Xưởng Phim: tạo, liệt kê, dừng, đọc nhật ký
//
// Mỗi việc = .studio/jobs/<id>.json (đặc tả + trạng thái) + <id>.log (nhật ký), chạy bằng
// _workflows/bin/job_run.mjs TÁCH khỏi máy chủ ứng dụng (tắt ứng dụng thì việc vẫn chạy).
// Việc nhiều bước: steps[] — job_run ghi trạng thái từng bước (status/started/ended/rc) vào
// <id>.json để màn "Theo dõi tiến trình" hiện đúng bước đang làm.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import * as P from './paths.mjs';
import * as T from './tools.mjs';

export const JOBS = path.join(P.ROOT, '.studio', 'jobs');
export const userError = (msg) => Object.assign(new Error(msg), { status: 400 });
const readJ = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJ = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8');
const okId = (id) => /^[a-z0-9]+$/i.test(String(id ?? ''));

export function readJob(id) {
  if (!okId(id)) return null;
  const f = path.join(JOBS, `${id}.json`);
  try { return fs.existsSync(f) ? readJ(f) : null; } catch { return null; }
}

// Việc "đang chạy" mà tiến trình đã chết (máy tắt giữa chừng…) → đánh dấu lỗi để không kẹt mãi
function alive(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
function heal(j) {
  if (j.status === 'running' && j.pid && !alive(j.pid)) {
    Object.assign(j, { status: 'failed', rc: j.rc ?? 137, ended: j.ended ?? Math.floor(Date.now() / 1000), note: 'tiến trình đã dừng bất thường (máy tắt / bị đóng)' });
    for (const s of j.steps ?? []) if (s.status === 'running') Object.assign(s, { status: 'failed', rc: 137 });
    try { writeJ(path.join(JOBS, `${j.id}.json`), j); } catch { /* bỏ qua */ }
    try { fs.rmSync(path.join(P.ROOT, '.studio', 'running', `job_${j.id}.json`), { force: true }); } catch { /* bỏ qua */ }
  }
  if (j.status === 'queued' && j.created && Date.now() / 1000 - j.created > 120) {
    Object.assign(j, { status: 'failed', rc: 127, ended: Math.floor(Date.now() / 1000), note: 'không khởi động được' });
    try { writeJ(path.join(JOBS, `${j.id}.json`), j); } catch { /* bỏ qua */ }
  }
  return j;
}

/** Các việc gần nhất (mới nhất trước) — bản rút gọn để gửi về trình duyệt. */
export function listJobs(n = 40, { ep = null, full = false } = {}) {
  if (!fs.existsSync(JOBS)) return [];
  const all = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => { try { return readJ(path.join(JOBS, f)); } catch { return null; } }).filter(Boolean)
    .filter((j) => !ep || j.ep === ep)
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0)).slice(0, n).map(heal);
  return full ? all : all.map(summary);
}
export const summary = (j) => ({ id: j.id, title: j.title, kind: j.kind, ep: j.ep, project: j.project, action: j.action, pipeline: j.pipeline ?? null, status: j.status, rc: j.rc ?? null, created: j.created, started: j.started ?? null, ended: j.ended ?? null, cost_usd: j.cost_usd ?? null, step: j.step ?? null, steps: (j.steps ?? []).map((s) => ({ id: s.id ?? null, title: s.title ?? null, status: s.status ?? 'todo', started: s.started ?? null, ended: s.ended ?? null, rc: s.rc ?? null })), note: j.note ?? null });

/** Lệnh chạy Claude Code headless (stream-json) với quyền khai ở studio.config.json. */
export function claudeCommand(prompt, cfg, extra = '') {
  const bin = T.findTool('claude');
  if (!bin) throw userError('Không tìm thấy Claude Code trên máy — mở trang Kiểm tra máy');
  if (/\.cmd$/i.test(bin)) throw userError('Claude Code cài qua npm (claude.cmd) chưa chạy nền được từ ứng dụng — đặt biến STUDIO_CLAUDE_BIN trỏ tới claude.exe');
  const h = cfg.connections?.claude_code?.headless ?? {};
  if (h.enabled === false) throw userError('Chạy nền Claude Code đang tắt (studio.config.json → connections.claude_code.headless.enabled)');
  const append = 'Phiên này do ỨNG DỤNG XƯỞNG PHIM chạy nền thay chủ kênh: không hỏi lại được. Câu nào cần chủ kênh quyết thì DỪNG ở đó, ghi rõ câu hỏi vào kết quả và STATUS.md. Không bao giờ tự duyệt chốt (gate_status: approved), không chạy /approve, không sửa autopilot.json. Kết thúc bằng tóm tắt ngắn: đã làm gì, file nào, chủ kênh cần duyệt gì tiếp.' + (extra ? `\n${extra}` : '');
  return { cmd: bin, args: ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--permission-mode', h.permission_mode || 'acceptEdits', '--append-system-prompt', append, ...(h.allowed_tools?.length ? ['--allowedTools', ...h.allowed_tools] : [])], format: 'claude-stream' };
}

/** Ghi đặc tả rồi chạy job_run.mjs tách rời. Trả {id, title}. */
export function launch(spec) {
  const id = `${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
  fs.mkdirSync(JOBS, { recursive: true });
  writeJ(path.join(JOBS, `${id}.json`), { id, status: 'queued', created: Math.floor(Date.now() / 1000), ...spec });
  const child = spawn(process.execPath, [path.join(P.ROOT, '_workflows', 'bin', 'job_run.mjs'), id], { cwd: P.ROOT, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  return { id, title: spec.title };
}

export function busyFor(ep) {
  return listJobs(80, { ep, full: true }).find((j) => j.status === 'running' || j.status === 'queued') ?? null;
}

export function jobLog(id, from = 0) {
  if (!okId(id)) throw userError('mã việc sai');
  const spec = readJob(id);
  if (!spec) throw Object.assign(new Error('Không có việc này'), { status: 404 });
  heal(spec);
  const f = path.join(JOBS, `${id}.log`);
  let text = '', size = 0;
  if (fs.existsSync(f)) {
    size = fs.statSync(f).size;
    const start = Math.max(0, Math.min(Number(from) || 0, size));
    const fd = fs.openSync(f, 'r');
    const len = Math.min(size - start, 512 * 1024);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, start);
    fs.closeSync(fd);
    text = buf.toString('utf8');
  }
  return { id, status: spec.status, rc: spec.rc ?? null, title: spec.title, size, text, steps: summary(spec).steps, step: spec.step ?? null };
}

/** Đuôi nhật ký (để đọc tiến độ dựng "x/y khung"). */
export function logTail(id, bytes = 4096) {
  if (!okId(id)) return '';
  const f = path.join(JOBS, `${id}.log`);
  if (!fs.existsSync(f)) return '';
  const size = fs.statSync(f).size;
  const start = Math.max(0, size - bytes);
  const fd = fs.openSync(f, 'r');
  const buf = Buffer.alloc(size - start);
  fs.readSync(fd, buf, 0, buf.length, start);
  fs.closeSync(fd);
  return buf.toString('utf8');
}

export function stopJob(id) {
  if (!okId(id)) throw userError('mã việc sai');
  const f = path.join(JOBS, `${id}.json`);
  const spec = readJ(f);
  if (spec.status !== 'running' || !spec.pid) throw userError('Việc không còn chạy');
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(spec.pid), '/T', '/F'], { windowsHide: true });
  else try { process.kill(-spec.pid); } catch { process.kill(spec.pid); }
  Object.assign(spec, { status: 'failed', rc: 130, ended: Math.floor(Date.now() / 1000), note: 'đã dừng theo yêu cầu' });
  for (const s of spec.steps ?? []) if (s.status === 'running') Object.assign(s, { status: 'failed', rc: 130 });
  writeJ(f, spec);
  fs.rmSync(path.join(P.ROOT, '.studio', 'running', `job_${id}.json`), { force: true });
  fs.appendFileSync(path.join(JOBS, `${id}.log`), `\n[đã dừng theo yêu cầu]\n`);
  return { ok: true };
}
