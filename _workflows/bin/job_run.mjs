#!/usr/bin/env node
// =============================================================================
// job_run.mjs — Chạy một việc nền do ứng dụng Xưởng Phim tạo (tách khỏi máy chủ ứng dụng,
//               nên tắt ứng dụng thì việc vẫn chạy tiếp)
//
//   node _workflows/bin/job_run.mjs <job_id>
//
// Đọc .studio/jobs/<job_id>.json {id, kind, title, ep, project, cmd, args, cwd, env_keys, format} hoặc steps[]
//   → ghi thẻ .studio/running/job_<id>.json (bảng tiến độ hiện "Đang chạy")
//   → chạy lệnh, ghi nhật ký vào .studio/jobs/<id>.log (format "claude-stream": đổi sự kiện
//     stream-json của Claude Code thành dòng dễ đọc)
//   → xong: cập nhật <id>.json (rc, ended), thêm một dòng vào .studio/history.jsonl.
// Khóa API cần cho lệnh (env_keys) được giải mã từ kho khóa ngay trước khi chạy, chỉ nằm trong
// biến môi trường của tiến trình con — không ghi vào nhật ký.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import * as P from '../lib/paths.mjs';
import * as V from '../lib/vault.mjs';
import { extraPath } from '../lib/tools.mjs';

const id = process.argv[2];
if (!id || !/^[a-z0-9_-]+$/i.test(id)) { console.error('Cách dùng: job_run.mjs <job_id>'); process.exit(2); }
const JOBS = path.join(P.ROOT, '.studio', 'jobs');
const specFile = path.join(JOBS, `${id}.json`);
const logFile = path.join(JOBS, `${id}.log`);
const runFile = path.join(P.ROOT, '.studio', 'running', `job_${id}.json`);
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
fs.mkdirSync(path.dirname(runFile), { recursive: true });

const log = fs.createWriteStream(logFile, { flags: 'a' });
const stamp = () => new Date().toLocaleTimeString('vi-VN');
const started = Math.floor(Date.now() / 1000);
fs.writeFileSync(runFile, JSON.stringify({ kind: spec.kind, title: spec.title, ep: spec.ep ?? null, project: spec.project ?? null, role: spec.role ?? null, model: spec.model ?? null, job: id, pid: process.pid, started }));
spec.status = 'running'; spec.started = started; spec.pid = process.pid;
fs.writeFileSync(specFile, JSON.stringify(spec, null, 2));
log.write(`[${stamp()}] ▶ ${spec.title}\n`);

const baseEnv = { ...process.env, STUDIO_JOB: id, ...(spec.project ? { STUDIO_PROJECT: spec.project } : {}), PATH: `${extraPath()}${path.delimiter}${process.env.PATH ?? ''}` };
// Một lệnh (cmd/args) hoặc nhiều bước chạy nối tiếp (steps: [{id, title, cmd, args, cwd, format, env_keys}]) — bước lỗi thì dừng.
// Trạng thái từng bước ghi lại vào <id>.json (status/started/ended/rc) cho màn "Theo dõi tiến trình".
const multi = Array.isArray(spec.steps);
const steps = multi ? spec.steps : [{ cmd: spec.cmd, args: spec.args, cwd: spec.cwd, stdin: spec.stdin }];
let child, curFormat = spec.format;
const now = () => Math.floor(Date.now() / 1000);
function saveSpec() { try { fs.writeFileSync(specFile, JSON.stringify(spec, null, 2)); } catch { /* bỏ qua */ } }
function runStep(i) {
  const st = steps[i];
  curFormat = st.format ?? spec.format;
  if (multi) { spec.step = i; Object.assign(st, { status: 'running', started: now() }); saveSpec(); }
  if (steps.length > 1) log.write(`[${stamp()}] — bước ${i + 1}/${steps.length}: ${st.title ?? st.cmd}
`);
  const env = { ...baseEnv, ...V.envWithKeys([...(spec.env_keys ?? []), ...(st.env_keys ?? [])]) };
  try {
    child = spawn(st.cmd, st.args ?? [], { cwd: st.cwd ? path.join(P.ROOT, st.cwd) : P.ROOT, env, windowsHide: true, stdio: [st.stdin != null ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
  } catch (e) { if (multi) Object.assign(st, { status: 'failed', rc: 127, ended: now() }); return done(127, `không chạy được: ${e.message}`); }
  if (st.stdin != null) { child.stdin.write(st.stdin); child.stdin.end(); }
  pipe(child.stdout, false);
  pipe(child.stderr, true);
  child.on('error', (e) => done(127, `không chạy được ${st.cmd}: ${e.message}`));
  child.on('close', (code) => {
    if (multi) { Object.assign(st, { status: code === 0 ? 'done' : 'failed', ended: now(), rc: code ?? 1 }); saveSpec(); }
    if (code === 0 && i + 1 < steps.length) runStep(i + 1); else done(code ?? 1);
  });
}

// ---- Claude Code --output-format stream-json → dòng dễ đọc ----
let cost = null, resultText = null;
function claudeLine(line) {
  let e;
  try { e = JSON.parse(line); } catch { return line; }
  if (e.type === 'system' && e.subtype === 'init') return `Claude Code bắt đầu · model ${e.model ?? '?'} · quyền: ${e.permissionMode ?? '?'}`;
  if (e.type === 'assistant') {
    return (e.message?.content ?? []).map((b) => {
      if (b.type === 'text' && b.text.trim()) return b.text.trim();
      if (b.type === 'tool_use') {
        const i = b.input ?? {};
        const what = i.command ?? i.file_path ?? i.path ?? i.pattern ?? i.skill ?? i.description ?? JSON.stringify(i).slice(0, 120);
        return `  → ${b.name}: ${String(what).split('\n')[0].slice(0, 160)}`;
      }
      return null;
    }).filter(Boolean).join('\n') || null;
  }
  if (e.type === 'user') {
    const denied = (e.message?.content ?? []).filter((b) => b.type === 'tool_result' && b.is_error && /permission|quyền|denied|not allowed/i.test(JSON.stringify(b.content)));
    return denied.length ? `  ✗ bị chặn quyền: ${JSON.stringify(denied[0].content).slice(0, 200)}` : null;
  }
  if (e.type === 'result') {
    cost = (cost ?? 0) + (e.total_cost_usd ?? 0); resultText = e.result ?? null;
    return `■ Kết thúc (${e.subtype}${e.is_error ? ', lỗi' : ''}) sau ${e.num_turns ?? '?'} lượt${e.permission_denials?.length ? ` · ${e.permission_denials.length} thao tác bị chặn quyền` : ''}\n${e.result ?? ''}`;
  }
  return null;
}
function pipe(stream, isErr) {
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
      const out = curFormat === 'claude-stream' && !isErr ? claudeLine(line) : line;
      if (out) log.write(`${out}\n`);
    }
  });
  stream.on('end', () => { if (buf) log.write(`${curFormat === 'claude-stream' && !isErr ? claudeLine(buf) ?? '' : buf}\n`); });
}
runStep(0);

let finished = false;
function done(rc, msg) {
  if (finished) return; finished = true;
  log.write(`${msg ? msg + '\n' : ''}[${stamp()}] ${rc === 0 ? '✓ Xong' : `✗ Kết thúc với mã ${rc}`}\n`);
  const ended = Math.floor(Date.now() / 1000);
  try {
    for (const s of multi ? steps : []) if (s.status === 'running') Object.assign(s, { status: 'failed', rc, ended });
    Object.assign(spec, { status: rc === 0 ? 'done' : 'failed', rc, ended, cost_usd: cost ?? undefined });
    fs.writeFileSync(specFile, JSON.stringify(spec, null, 2));
    fs.appendFileSync(path.join(P.ROOT, '.studio', 'history.jsonl'), JSON.stringify({ kind: spec.kind, title: spec.title, ep: spec.ep ?? null, project: spec.project ?? null, role: spec.role ?? null, job: id, started, ended, rc, ...(cost != null ? { cost_usd: cost } : {}) }) + '\n');
  } catch { /* bỏ qua */ }
  try { fs.rmSync(runFile, { force: true }); } catch { /* bỏ qua */ }
  log.end(() => { process.exitCode = rc; });
}
process.on('SIGTERM', () => { try { child?.kill(); } catch { /* bỏ qua */ } });
void resultText;
