#!/usr/bin/env node
// =============================================================================
// setup.mjs — Cài đặt / kiểm tra máy cho ứng dụng Xưởng Phim
//
//   node _workflows/bin/setup.mjs              kiểm tra công cụ (giống trang "Kiểm tra máy")
//   node _workflows/bin/setup.mjs --install    + cài thư viện dựng (studio_remotion: npm ci) và
//                                              tạo các thư mục trạng thái (.studio/, projects/)
//   node _workflows/bin/setup.mjs --shortcut   + tạo lối tắt "Xưởng Phim" trên màn hình (Windows)
//
// Mã thoát: 0 đủ công cụ bắt buộc · 1 còn thiếu công cụ bắt buộc
// =============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from '../lib/paths.mjs';
import { doctor } from '../lib/tools.mjs';

const args = process.argv.slice(2);
const out = (s = '') => process.stdout.write(s + '\n');
const APP = JSON.parse(fs.readFileSync(path.join(P.ROOT, '_workflows', 'app', 'app.json'), 'utf8'));
out(`${APP.name} ${APP.version} (${APP.channel}) — thư mục xưởng: ${P.ROOT}\n`);

if (args.includes('--install')) {
  for (const d of ['.studio', 'projects']) fs.mkdirSync(path.join(P.ROOT, d), { recursive: true });
  const rem = path.join(P.ROOT, 'studio_remotion');
  if (fs.existsSync(path.join(rem, 'package.json')) && !fs.existsSync(path.join(rem, 'node_modules', 'remotion'))) {
    out('▶ Cài thư viện dựng video (studio_remotion — npm ci, vài phút)…');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const r = spawnSync(npm, [fs.existsSync(path.join(rem, 'package-lock.json')) ? 'ci' : 'install'], { cwd: rem, stdio: 'inherit', shell: process.platform === 'win32' });
    out(r.status === 0 ? '✓ Đã cài thư viện dựng' : '✗ Cài thư viện dựng lỗi — chạy tay: cd studio_remotion && npm ci');
  } else out('✓ Thư viện dựng đã có');
  out();
}

const rows = doctor();
let missing = 0;
for (const r of rows) {
  const must = r.need.startsWith('bắt buộc');
  if (!r.ok && must) missing++;
  out(`${r.ok ? '✓' : must ? '✗' : '·'} ${r.name.padEnd(28)} ${r.ok ? (r.version ?? '') : `chưa có — ${r.hint}`}`);
}
out(missing ? `\n✗ Còn thiếu ${missing} công cụ bắt buộc (xem gợi ý ở trên).` : '\n✓ Đủ công cụ bắt buộc.');

if (args.includes('--shortcut')) {
  if (process.platform !== 'win32') out('Lối tắt màn hình chỉ hỗ trợ Windows — mở bằng: node _workflows/app/server.mjs --open');
  else {
    const target = path.join(P.ROOT, 'Xuong-Phim.cmd');
    const lnk = path.join(os.homedir(), 'Desktop', 'Xưởng Phim.lnk');
    const ps = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk.replace(/'/g, "''")}');$s.TargetPath='${target.replace(/'/g, "''")}';$s.WorkingDirectory='${P.ROOT.replace(/'/g, "''")}';$s.WindowStyle=7;$s.IconLocation='${process.execPath.replace(/'/g, "''")},0';$s.Description='Ứng dụng Xưởng Phim';$s.Save()`;
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', windowsHide: true });
    out(r.status === 0 ? `✓ Đã tạo lối tắt: ${lnk}` : `✗ Không tạo được lối tắt: ${(r.stderr || '').trim().split('\n')[0]}`);
  }
}
process.exitCode = missing ? 1 : 0;
