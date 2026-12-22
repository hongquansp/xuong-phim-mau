// =============================================================================
// tools.mjs — Tìm các công cụ ngoài mà xưởng dùng + kiểm tra máy (ứng dụng Xưởng Phim)
//
// findTool(id) → đường dẫn chạy được hoặc null. doctor() → bảng tình trạng cho trang
// "Kiểm tra máy" và lệnh `node _workflows/bin/setup.mjs`.
// Ghi đè đường dẫn bằng biến môi trường: STUDIO_CLAUDE_BIN, STUDIO_AGY_BIN, STUDIO_CODEX_BIN.
// =============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from './paths.mjs';

const isWin = process.platform === 'win32';
const HOME = os.homedir();
const LOCAL = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');

function which(name) {
  const r = spawnSync(isWin ? 'where' : 'which', [name], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return null;
  const hits = r.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return hits.find((h) => /\.(exe|cmd)$/i.test(h)) ?? hits[0] ?? null;
}
const exists = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
// Thư mục con mới nhất khớp tiền tố (vd extension anthropic.claude-code-2.1.337-…)
function newestExt(dir, prefix, rel) {
  try {
    const hits = fs.readdirSync(dir).filter((d) => d.startsWith(prefix)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const h of hits) { const p = path.join(dir, h, rel); if (exists(p)) return p; }
  } catch { /* không có thư mục */ }
  return null;
}
const WINGET = path.join(LOCAL, 'Microsoft', 'WinGet', 'Packages');
function wingetBin(pkgPrefix, sub, exe) {
  try {
    for (const d of fs.readdirSync(WINGET).filter((x) => x.startsWith(pkgPrefix))) {
      const base = path.join(WINGET, d);
      const direct = path.join(base, exe);
      if (exists(direct)) return direct;
      for (const s of fs.readdirSync(base)) { const p = path.join(base, s, sub, exe); if (exists(p)) return p; }
    }
  } catch { /* không có winget */ }
  return null;
}

export function findTool(id) {
  switch (id) {
    case 'claude': {
      if (process.env.STUDIO_CLAUDE_BIN && exists(process.env.STUDIO_CLAUDE_BIN)) return process.env.STUDIO_CLAUDE_BIN;
      const w = which('claude');
      if (w) return w;
      const exe = isWin ? 'claude.exe' : 'claude';
      for (const ed of ['.vscode', '.cursor', '.windsurf', '.antigravity']) {
        const p = newestExt(path.join(HOME, ed, 'extensions'), 'anthropic.claude-code-', path.join('resources', 'native-binary', exe));
        if (p) return p;
      }
      for (const p of [path.join(HOME, '.local', 'bin', exe), path.join(process.env.APPDATA || '', 'npm', 'claude.cmd')]) if (exists(p)) return p;
      return null;
    }
    case 'agy': {
      if (process.env.STUDIO_AGY_BIN && exists(process.env.STUDIO_AGY_BIN)) return process.env.STUDIO_AGY_BIN;
      return which('agy') || (exists(path.join(LOCAL, 'agy', 'bin', 'agy.exe')) ? path.join(LOCAL, 'agy', 'bin', 'agy.exe') : null);
    }
    case 'codex': {
      if (process.env.STUDIO_CODEX_BIN && exists(process.env.STUDIO_CODEX_BIN)) return process.env.STUDIO_CODEX_BIN;
      return which('codex') || newestExt(path.join(HOME, '.cursor', 'extensions'), 'openai.chatgpt-', path.join('bin', 'windows-x86_64', 'codex.exe')) || newestExt(path.join(HOME, '.vscode', 'extensions'), 'openai.chatgpt-', path.join('bin', 'windows-x86_64', 'codex.exe'));
    }
    case 'uv': return which('uv') || wingetBin('astral-sh.uv', '', 'uv.exe');
    case 'ffmpeg': return which('ffmpeg') || wingetBin('Gyan.FFmpeg', 'bin', 'ffmpeg.exe');
    case 'ffprobe': return which('ffprobe') || wingetBin('Gyan.FFmpeg', 'bin', 'ffprobe.exe');
    case 'bash': return which('bash') || (exists('C:\\Program Files\\Git\\bin\\bash.exe') ? 'C:\\Program Files\\Git\\bin\\bash.exe' : null);
    case 'git': return which('git');
    default: return null;
  }
}

/** PATH bổ sung để tiến trình con thấy uv/ffmpeg cài qua winget dù phiên cũ chưa nạp PATH mới. */
export function extraPath() {
  const dirs = ['uv', 'ffmpeg', 'bash'].map(findTool).filter(Boolean).map((p) => path.dirname(p));
  dirs.push(path.join(HOME, '.local', 'bin'));
  return [...new Set(dirs)].join(path.delimiter);
}

function version(bin, args = ['--version']) {
  if (!bin) return null;
  const r = spawnSync(bin, args, { encoding: 'utf8', windowsHide: true, timeout: 15000, shell: /\.cmd$/i.test(bin) });
  return (r.stdout || r.stderr || '').split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 80) ?? null;
}

/** Tình trạng máy: [{id, name, need, ok, path, version, hint}] */
export function doctor() {
  const node = process.versions.node;
  const rows = [
    { id: 'node', name: 'Node.js ≥ 20', need: 'bắt buộc', ok: Number(node.split('.')[0]) >= 20, path: process.execPath, version: `v${node}`, hint: 'Cài Node.js LTS từ https://nodejs.org' },
  ];
  const add = (id, name, need, hint, args) => { const p = findTool(id); rows.push({ id, name, need, ok: !!p, path: p, version: p ? version(p, args) : null, hint }); };
  add('bash', 'Git Bash', 'bắt buộc (chạy agy_run.sh)', 'Cài Git for Windows: https://git-scm.com/download/win');
  add('uv', 'uv (Python)', 'bắt buộc (bóc băng, đồng bộ âm thanh, TTS)', 'winget install astral-sh.uv');
  add('ffmpeg', 'ffmpeg', 'bắt buộc (âm thanh, dựng)', 'winget install Gyan.FFmpeg', ['-version']);
  add('ffprobe', 'ffprobe', 'bắt buộc', 'đi kèm ffmpeg', ['-version']);
  add('claude', 'Claude Code', 'nên có (biên kịch, dựng, điều phối)', 'Cài Claude Code: https://claude.com/claude-code (hoặc extension trong VS Code / Cursor)');
  add('agy', 'Antigravity CLI (agy)', 'tùy chọn (gói Gemini: xem video mẫu, xem lại bản dựng…)', 'Cài Antigravity, đăng nhập một lần bằng lệnh agy');
  add('codex', 'Codex CLI', 'nên có (vẽ ảnh, soát kịch bản — ChatGPT Plus)', 'Extension ChatGPT trong Cursor/VS Code');
  add('git', 'Git', 'nên có (lưu lịch sử thay đổi)', 'Cài Git for Windows');
  const nm = path.join(P.ROOT, 'studio_remotion', 'node_modules', 'remotion');
  rows.push({ id: 'remotion', name: 'Thư viện dựng Remotion', need: 'bắt buộc (dựng video)', ok: fs.existsSync(nm), path: fs.existsSync(nm) ? P.rel(nm) : null, version: (() => { try { return JSON.parse(fs.readFileSync(path.join(nm, 'package.json'), 'utf8')).version; } catch { return null; } })(), hint: 'Chạy: node _workflows/bin/setup.mjs --install (cài studio_remotion bằng npm ci)' });
  const pyenv = path.join(P.ROOT, 'pipelines', 'pyproject.toml');
  if (fs.existsSync(pyenv)) rows.push({ id: 'pipelines', name: 'Công cụ Python (pipelines/)', need: 'bắt buộc', ok: true, path: 'pipelines/', version: null, hint: 'uv tự cài thư viện ở lần chạy đầu' });
  return rows;
}
