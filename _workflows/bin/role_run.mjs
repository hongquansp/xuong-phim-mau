#!/usr/bin/env node
// =============================================================================
// role_run.mjs — Giao việc theo VAI TRÒ thay vì theo công cụ (kế hoạch xưởng đa dự án, mục 7)
//
//   node _workflows/bin/role_run.mjs <vai_trò> [--ep <tập>] [--project <mã>] [-m <model>]
//        [--read-only] [--title "…"] [--dry-run] <<'ROLE_PROMPT_EOF'
//   …yêu cầu nguyên văn (giống prompt gửi agy)…
//   ROLE_PROMPT_EOF
//
// Tra cách gán (project.json → roles, rồi studio.config.json) → giao cho kết nối CHÍNH;
// kết nối chính hết hạn mức / lỗi kết nối → tự chuyển sang DỰ PHÒNG.
//   runner agy    → chạy _workflows/bin/agy_run.sh (prompt qua stdin), ghi vai trò vào lịch sử
//   runner api    → chạy _workflows/bin/api_run.mjs: API chính thức (Gemini/OpenAI/Anthropic) bằng
//                   khóa của người dùng trong kho khóa .secrets/vault.json — agent nhỏ chỉ ghi được thư mục tập
//   runner self   → Claude Code tự làm (mã 10) — in skill cần đọc
//   runner codex  → việc chữ (soát, góp ý): chạy _workflows/bin/codex_text.mjs, kèm các file có ghi đường dẫn trong yêu cầu;
//                   việc vẽ ảnh: Claude gọi codex_image.mjs, chỉ đọc theo STUDIO_RULES.md mục 3 (mã 12)
//   runner script → in lệnh script cần chạy (mã 13)
//   manual/human  → in hướng dẫn cho người (mã 11)
//
// Mã thoát: 0 xong · 2 sai cách gọi / cấu hình vai trò lỗi · 3 lỗi kết nối (hết dự phòng)
//   · 4, 5 như agy_run.sh (bị từ chối thao tác / sửa file được bảo vệ — không chuyển dự phòng)
//   · 6 hết hạn mức (hết dự phòng) · 8 model API từ chối yêu cầu (không chuyển dự phòng)
//   · 10 Claude tự làm · 11 người làm tay · 12 Claude gọi Codex · 13 chạy script
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from '../lib/paths.mjs';
import * as R from '../lib/roles.mjs';

const say = (s) => process.stderr.write(`[role_run] ${s}\n`);
const die = (s, code = 2) => { say(s); process.exit(code); };

const argv = process.argv.slice(2);
const opts = { model: null, readOnly: false, dry: false, ep: null, project: null, title: null };
let roleId = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '-m' || a === '--model') opts.model = argv[++i];
  else if (a === '--ep') opts.ep = argv[++i];
  else if (a === '--project') opts.project = argv[++i];
  else if (a === '--title') opts.title = argv[++i];
  else if (a === '--read-only') opts.readOnly = true;
  else if (a === '--dry-run') opts.dry = true;
  else if (a === '-h' || a === '--help') { process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 23).map((l) => l.replace(/^\/\/ ?/, '')).join('\n') + '\n'); process.exit(0); }
  else if (!a.startsWith('-') && !roleId) roleId = a;
  else die(`Tham số lạ: ${a}`);
}
if (!roleId) die('Thiếu mã vai trò — xem: node _workflows/bin/studio.mjs roles');

let project = opts.project;
try {
  if (!project && opts.ep) project = P.resolveEpisode(opts.ep).project;
  if (!project) project = P.currentProject();
} catch (e) { die(e.message); }

let r;
try { r = R.resolveRole(roleId, project); } catch (e) { die(e.message); }
const cat = R.loadCatalog();
if (!r.primary) die(`Vai trò ${roleId} chưa được gán — sửa studio.config.json → assignments hoặc project.json → roles`);
const cfgErr = R.connErrors(r.role, r.primary, cat);
if (cfgErr.length) die(`Cấu hình vai trò ${roleId} lỗi: ${cfgErr.join('; ')} — chạy: node _workflows/bin/studio.mjs roles${project ? ` --project ${project}` : ''}`);

const prompt = fs.readFileSync(0, 'utf8');
const candidates = [r.primary, r.backup].filter((c) => c && !R.connErrors(r.role, c, cat).length);
const skillLine = r.role.skill ? `skill: _workflows/skills/${r.role.skill}.md` : 'không có skill riêng';
say(`vai trò ${roleId} (${r.role.name})${project ? ` · dự án ${project}` : ''} · chính: ${r.primary.id}${r.backup ? ` · dự phòng: ${r.backup.id}` : ''} (gán theo ${r.source})`);

for (let i = 0; i < candidates.length; i++) {
  const c = candidates[i];
  const tag = i ? ' (DỰ PHÒNG)' : '';
  const hasNext = i < candidates.length - 1;
  switch (c.runner) {
    case 'agy': {
      const args = [path.join(P.ROOT, '_workflows', 'bin', 'agy_run.sh')];
      const model = (i === 0 && opts.model) || c.model || null;
      if (model && model !== 'auto') args.push('-m', model);
      if (opts.readOnly) args.push('--read-only');
      if (opts.dry) args.push('--dry-run');
      say(`→ giao ${c.id}${tag}${model ? ` · model ${model}` : ''}`);
      const env = { ...process.env, STUDIO_ROLE: roleId, ...(project ? { STUDIO_PROJECT: project } : {}), ...(opts.title ? { AGY_TASK_TITLE: opts.title } : {}) };
      const res = spawnSync('bash', args, { input: prompt, stdio: ['pipe', 'inherit', 'inherit'], env, cwd: P.ROOT });
      const rc = res.status ?? 3;
      if (rc === 0) process.exit(0);
      if ((rc === 3 || rc === 6) && hasNext) { say(`${c.id} ${rc === 6 ? 'hết hạn mức' : 'lỗi kết nối'} (mã ${rc}) → chuyển sang dự phòng ${candidates[i + 1].id}`); continue; }
      process.exit(rc);
    }
    case 'api': {
      const args = [path.join(P.ROOT, '_workflows', 'bin', 'api_run.mjs'), '--conn', c.id];
      const model = (i === 0 && opts.model) || c.model || null;
      if (model && model !== 'auto') args.push('-m', model);
      if (opts.ep) args.push('--ep', opts.ep);
      if (project) args.push('--project', project);
      if (opts.readOnly) args.push('--read-only');
      if (opts.dry) args.push('--dry-run');
      if (opts.title) args.push('--title', opts.title);
      say(`→ giao ${c.id}${tag} (API chính thức)${model ? ` · model ${model}` : ''}`);
      const env = { ...process.env, STUDIO_ROLE: roleId, ...(project ? { STUDIO_PROJECT: project } : {}) };
      const res = spawnSync(process.execPath, args, { input: prompt, stdio: ['pipe', 'inherit', 'inherit'], env, cwd: P.ROOT });
      const rc = res.status ?? 3;
      if (rc === 0) process.exit(0);
      if ((rc === 3 || rc === 6) && hasNext) { say(`${c.id} ${rc === 6 ? 'hết hạn mức' : 'lỗi kết nối'} (mã ${rc}) → chuyển sang dự phòng ${candidates[i + 1].id}`); continue; }
      process.exit(rc);
    }
    case 'self':
      say(`→ ${c.id}${tag}: Claude Code TỰ LÀM vai trò này (${skillLine}). Yêu cầu ở trên chính là việc cần làm.`);
      if (!opts.dry) R.logUsage({ kind: c.id, role: roleId, project: project ?? null, ep: opts.ep ? path.basename(opts.ep) : null, title: `${r.role.name} — Claude Code tự làm${tag}`, quota_group: c.quota_group ?? null, result: 'giao_claude', rc: 0 });
      process.exit(10);
    case 'codex': {
      if (!(r.role.requires ?? []).includes('sinh_anh')) {
        // ChatGPT chạy trong thư mục trống, không tự đọc được kho mã → kèm sẵn các file nêu trong yêu cầu
        const found = [...new Set(prompt.match(/(?:projects|formats|_workflows|templates_dna)\/[\w./-]+\.(?:md|json|txt)/g) ?? [])].filter((f) => fs.existsSync(path.join(P.ROOT, f)));
        const args = [path.join(P.ROOT, '_workflows', 'bin', 'codex_text.mjs'), '--role', roleId, ...found.flatMap((f) => ['-f', f])];
        const model = (i === 0 && opts.model) || c.model || null;
        if (model && model !== 'auto') args.push('-m', model);
        say(`→ giao ${c.id}${tag} (ChatGPT, chỉ đọc) · kèm ${found.length} file: ${found.join(', ') || '(không có — ghi đường dẫn đầy đủ trong yêu cầu)'}`);
        say('   ChatGPT không ghi được file: câu trả lời in ra stdout, Claude tự lưu.');
        if (opts.dry) process.exit(0);
        const res = spawnSync(process.execPath, args, { input: prompt, stdio: ['pipe', 'inherit', 'inherit'], cwd: P.ROOT });
        const rc = res.status ?? 3;
        if ((rc === 3 || rc === 6) && hasNext) { say(`${c.id} ${rc === 6 ? 'hết hạn mức' : 'lỗi kết nối'} (mã ${rc}) → chuyển sang dự phòng ${candidates[i + 1].id}`); continue; }
        process.exit(rc);
      }
      say(`→ ${c.id}${tag}: Claude gọi Codex CHỈ ĐỌC theo STUDIO_RULES.md mục 3: ${c.invoke ?? ''}`);
      say('   kèm ảnh tham chiếu của dự án; Claude chép ảnh vào assets/broll/_goc/ rồi ghi lượt: studio.mjs log-usage ' + `${roleId} --connection ${c.id} --units <số ảnh> --unit ảnh${opts.ep ? ` --ep ${path.basename(opts.ep)}` : ''}`);
      process.exit(12);
    }
    case 'script':
      say(`→ ${c.id}${tag}: chạy script: ${c.invoke ?? '(chưa khai báo invoke)'}`);
      process.exit(13);
    default:
      say(`→ ${c.id}${tag}: việc của người (${c.name}) — ${c.invoke ?? r.role.does ?? 'xem output của vai trò'}`);
      process.exit(11);
  }
}
die(`Vai trò ${roleId}: không còn kết nối hợp lệ`, 3);
