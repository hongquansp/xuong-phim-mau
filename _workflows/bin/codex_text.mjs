#!/usr/bin/env node
// =============================================================================
// codex_text.mjs — Giao MỘT việc chữ cho ChatGPT qua Codex CLI (soát kịch bản, góp ý…)
//
//   node _workflows/bin/codex_text.mjs [--role <vai_trò>] [-m <model>] [--effort low|medium|high]
//        [-f <file kèm theo>]… [-i <ảnh kèm theo>]… <<'EOF'
//   …yêu cầu…
//   EOF
//
// Luôn chạy CHỈ ĐỌC (-s read-only) trong thư mục tạm trống: ChatGPT chỉ thấy yêu cầu và các file -f/-i
// được kèm, không đọc kho mã, không sửa được file nào. Câu trả lời in ra stdout — Claude tự lưu.
// Mã thoát: 0 xong · 2 sai cách gọi · 3 không có Codex / lỗi kết nối · 6 hết hạn mức
// =============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from '../lib/paths.mjs';
import { findTool } from '../lib/tools.mjs';

const say = (s) => process.stderr.write(`[codex_text] ${s}\n`);
const fail = (msg, code) => { say(msg); process.exitCode = code; };
const args = process.argv.slice(2);
const files = [], images = [];
let role = null, model = null, effort = 'medium';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '-f') files.push(args[++i]);
  else if (args[i] === '-i') images.push(args[++i]);
  else if (args[i] === '--role') role = args[++i];
  else if (args[i] === '-m') model = args[++i];
  else if (args[i] === '--effort') effort = args[++i];
  else if (args[i] === '-h' || args[i] === '--help') { process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 14).map((l) => l.replace(/^\/\/ ?/, '')).join('\n') + '\n'); process.exit(0); }
  else { say(`Tham số lạ: ${args[i]}`); process.exit(2); }
}
const ask = fs.readFileSync(0, 'utf8').trim();

function main() {
  if (!ask) return fail('Cần yêu cầu qua stdin', 2);
  if (!['low', 'medium', 'high'].includes(effort)) return fail('--effort: low | medium | high', 2);
  const parts = [ask];
  for (const f of [...files, ...images]) {
    const abs = path.resolve(P.ROOT, f);
    const rel = path.relative(P.ROOT, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel) || /(^|[\\/])(\.secrets|\.env|\.git|node_modules)/i.test(rel)) return fail(`Không gửi file này: ${f}`, 2);
    if (!fs.existsSync(abs)) return fail(`Không thấy file: ${f}`, 2);
  }
  for (const f of files) parts.push(`\n===== FILE: ${f} =====\n${fs.readFileSync(path.resolve(P.ROOT, f), 'utf8')}\n===== HẾT FILE =====`);
  const bin = findTool('codex');
  if (!bin) return fail('Không tìm thấy Codex CLI (extension ChatGPT của Cursor/VS Code)', 3);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-text-'));
  const r = spawnSync(bin, ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-c', `model_reasoning_effort="${effort}"`, ...(model ? ['-m', model] : []), ...images.flatMap((x) => ['-i', path.resolve(P.ROOT, x)]), '-'],
    { input: parts.join('\n'), encoding: 'utf8', cwd, windowsHide: true, timeout: 15 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 });
  try { fs.rmdirSync(cwd); } catch { /* thư mục tạm */ }
  const out = (r.stdout ?? '').trim();
  const err = (r.stderr ?? '').trim();
  if (r.status !== 0 || !out) {
    const tail = `${out}\n${err}`.trim().split('\n').slice(-4).join(' ');
    return /usage limit|rate limit|429|quota|too many requests/i.test(tail) ? fail(`ChatGPT hết hạn mức: ${tail}`, 6) : fail(`Codex lỗi (mã ${r.status}): ${tail}`, 3);
  }
  say(`model: ${err.match(/^model:\s*(.+)$/m)?.[1] ?? 'không rõ'}`);
  if (role) spawnSync(process.execPath, [path.join(P.ROOT, '_workflows', 'bin', 'studio.mjs'), 'log-usage', role, '--connection', 'codex', '--units', '1', '--unit', 'lượt'], { cwd: P.ROOT, stdio: 'ignore', windowsHide: true });
  process.stdout.write(`${out}\n`);
  process.exitCode = 0;
}
main();
