#!/usr/bin/env node
// =============================================================================
// codex_image.mjs — Vẽ MỘT ảnh bằng Codex CLI (ChatGPT Plus) cho vai trò tao_anh khi gán kết nối codex
//                   (STUDIO_RULES.md mục 3) — dùng được cả khi Claude Code chạy nền từ ứng dụng
//
//   node _workflows/bin/codex_image.mjs --out <file .png trong assets/ của tập> [--ep <tập>]
//        [-i <ảnh tham chiếu>]… <<'EOF'
//   …prompt (nhắc khuôn nhân vật/phong cách + điều cấm: không chữ, không máu, không người thật/logo)…
//   EOF
//
// Luôn chạy CHỈ ĐỌC: codex exec --skip-git-repo-check --ephemeral -s read-only
//   -c model_reasoning_effort="low" -i <ảnh>… -   (prompt qua stdin)
// Ảnh Codex tạo nằm ở ~/.codex/generated_images/<phiên>/ → chép sang --out, bản gốc giữ ở
// assets/broll/_goc/. Ghi lượt dùng: studio.mjs log-usage tao_anh --connection codex --units 1 --unit ảnh.
//
// Mã thoát: 0 xong · 2 sai cách gọi · 3 không có Codex · 6 hết hạn mức · 1 không ra ảnh
// =============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from '../lib/paths.mjs';
import { findTool } from '../lib/tools.mjs';

const say = (s) => process.stderr.write(`[codex_image] ${s}\n`);
const args = process.argv.slice(2);
const refs = [];
let out = null, ep = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '-i') refs.push(args[++i]);
  else if (args[i] === '--out') out = args[++i];
  else if (args[i] === '--ep') ep = args[++i];
  else if (args[i] === '-h' || args[i] === '--help') { process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 18).map((l) => l.replace(/^\/\/ ?/, '')).join('\n') + '\n'); process.exit(0); }
}
const fail = (msg, code) => { say(msg); process.exitCode = code; };
const prompt = fs.readFileSync(0, 'utf8').trim();

function main() {
  if (!out || !prompt) return fail('Cần --out <file> và prompt qua stdin', 2);
  let dest = path.resolve(P.ROOT, out);
  if (ep && !path.isAbsolute(out) && !out.startsWith('projects')) { try { dest = path.join(P.resolveEpisode(ep).dir, out); } catch (e) { return fail(e.message, 2); } }
  const rel = path.relative(P.PROJECTS_DIR, dest);
  if (rel.startsWith('..') || path.isAbsolute(rel) || !rel.split(path.sep).includes('assets') || !/\.(png|jpe?g|webp)$/i.test(dest)) return fail('--out phải là file ảnh trong assets/ của một tập (projects/<dự án>/episodes/<tập>/assets/…)', 2);
  for (const r of refs) if (!fs.existsSync(path.resolve(P.ROOT, r))) return fail(`Không thấy ảnh tham chiếu: ${r}`, 2);
  const bin = findTool('codex');
  if (!bin) return fail('Không tìm thấy Codex CLI (extension ChatGPT của Cursor/VS Code)', 3);

  const genRoot = path.join(os.homedir(), '.codex', 'generated_images');
  const t0 = Date.now() - 2000;
  // Chạy trong thư mục tạm (như codex_text.mjs): ở gốc xưởng Codex sẽ nạp AGENTS.md (luật của agent điều phối)
  // vào một lượt chỉ để vẽ một ảnh. Ảnh tham chiếu đã là đường dẫn tuyệt đối; ảnh ra vẫn ở ~/.codex/generated_images.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-image-'));
  const r = spawnSync(bin, ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-c', 'model_reasoning_effort="low"', ...refs.flatMap((x) => ['-i', path.resolve(P.ROOT, x)]), '-'], { input: prompt, encoding: 'utf8', cwd: tmp, windowsHide: true, timeout: 15 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* thư mục tạm */ }
  const text = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  if (/usage limit|rate limit|429|quota|too many requests/i.test(text) && r.status !== 0) return fail(`Codex hết hạn mức: ${text.trim().split('\n').slice(-3).join(' ')}`, 6);
  // ảnh mới nhất tạo sau lúc bắt đầu — chỉ trong thư mục của ĐÚNG phiên này (Codex in "session id: …"),
  // để nhiều lượt chạy song song không lấy nhầm ảnh của nhau; không đọc được mã phiên thì quét cả thư mục
  const sid = text.match(/session id:\s*([0-9a-f-]{36})/i)?.[1];
  const own = sid && fs.existsSync(path.join(genRoot, sid)) ? path.join(genRoot, sid) : null;
  const found = [];
  (function walk(d) { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(png|jpe?g|webp)$/i.test(e.name)) { const m = fs.statSync(p).mtimeMs; if (m >= t0) found.push({ p, m }); } } })(own ?? genRoot);
  if (!own) say('Không đọc được mã phiên Codex — lấy ảnh mới nhất trong cả thư mục (đừng chạy song song)');
  found.sort((a, b) => b.m - a.m);
  if (!found.length) return fail(`Codex không trả ảnh (mã ${r.status}). ${text.trim().split('\n').slice(-4).join(' ')}`, 1);
  const src = found[0].p;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const ext = path.extname(src).toLowerCase();
  const target = path.extname(dest).toLowerCase() === ext ? dest : dest.replace(/\.[^.]+$/, ext);
  // bản gốc vào assets/broll/_goc/ (giữ nguyên), bản dùng ở --out
  const assets = dest.slice(0, dest.lastIndexOf(`${path.sep}assets${path.sep}`) + `${path.sep}assets`.length);
  const goc = path.join(assets, 'broll', '_goc', `${path.basename(target, ext)}_codex${ext}`);
  fs.mkdirSync(path.dirname(goc), { recursive: true });
  fs.copyFileSync(src, goc);
  fs.copyFileSync(src, target);
  spawnSync(process.execPath, [path.join(P.ROOT, '_workflows', 'bin', 'studio.mjs'), 'log-usage', 'tao_anh', '--connection', 'codex', '--units', '1', '--unit', 'ảnh'], { cwd: P.ROOT, stdio: 'ignore', windowsHide: true });
  process.stdout.write(`${P.rel(target)}\n`);
  if (target !== dest) say(`Codex trả ${ext} — đã lưu ${P.rel(target)} (đổi đuôi trong storyboard nếu cần, hoặc chuyển định dạng bằng ffmpeg)`);
  process.exitCode = 0;
}
main();
