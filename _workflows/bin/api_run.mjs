#!/usr/bin/env node
// =============================================================================
// api_run.mjs — Giao việc cho model qua API CHÍNH THỨC bằng khóa của người dùng
//               (tương đương agy_run.sh, dành cho kết nối runner "api" — giai đoạn 5)
//
//   node _workflows/bin/api_run.mjs --conn <mã_kết_nối> [-m <model>] [--ep <tập>] [--project <mã>]
//        [--read-only] [--title "…"] [--dry-run] <<'PROMPT_EOF'
//   …yêu cầu nguyên văn (giống prompt gửi agy)…
//   PROMPT_EOF
//
// Model làm việc như một agent nhỏ với các công cụ:
//   list_dir, read_file     đọc trong thư mục xưởng (trừ .secrets/, .env, file media, node_modules)
//   write_file              CHỈ ghi trong thư mục tập (--ep), research/ của dự án, templates_dna/;
//                           không bao giờ ghi STATUS.md, luật, project.json, _workflows/, formats/
//   generate_image          khi kết nối có khả năng sinh_anh và khai báo image_model
//   + tìm web của nhà cung cấp khi kết nối bật web_search
// Khóa lấy từ kho khóa (secret_ref: vault:TÊN) hoặc biến môi trường cùng tên — không in ra.
//
// Mã thoát: 0 xong · 2 sai cách gọi/cấu hình · 3 lỗi kết nối/khóa · 6 hết hạn mức (429)
//           · 8 model từ chối / quá số lượt — role_run.mjs chuyển dự phòng khi gặp 3 hoặc 6
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import * as P from '../lib/paths.mjs';
import * as R from '../lib/roles.mjs';
import * as V from '../lib/vault.mjs';
import * as C from '../lib/connectors.mjs';

const say = (s) => process.stderr.write(`[api_run] ${s}\n`);
const die = (s, code = 2) => { say(s); process.exit(code); };

const argv = process.argv.slice(2);
const o = { conn: null, model: null, ep: null, project: null, readOnly: false, title: null, dry: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--conn') o.conn = argv[++i];
  else if (a === '-m' || a === '--model') o.model = argv[++i];
  else if (a === '--ep') o.ep = argv[++i];
  else if (a === '--project') o.project = argv[++i];
  else if (a === '--title') o.title = argv[++i];
  else if (a === '--read-only') o.readOnly = true;
  else if (a === '--dry-run') o.dry = true;
  else if (a === '-h' || a === '--help') { process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 20).map((l) => l.replace(/^\/\/ ?/, '')).join('\n') + '\n'); process.exit(0); }
  else die(`Tham số lạ: ${a} (prompt truyền qua stdin)`);
}
if (!o.conn) die('Thiếu --conn <mã_kết_nối> (kết nối runner "api" trong studio.config.json)');
const conn = R.loadConfig().connections?.[o.conn];
if (!conn) die(`Không có kết nối "${o.conn}" trong studio.config.json`);
if (conn.runner !== 'api') die(`Kết nối "${o.conn}" không phải runner api (đang: ${conn.runner})`);
const provider = conn.provider;
if (!C.PROVIDERS[provider] || C.PROVIDERS[provider].textless) die(`Kết nối "${o.conn}": provider "${provider}" không chạy được tác vụ văn bản`);
const model = o.model || conn.default_model || C.PROVIDERS[provider].defaultModel;
if (!model || model === 'auto') die(`Kết nối "${o.conn}" chưa chọn model — vào ứng dụng → Vai trò AI → kết nối → chọn model (hoặc -m <model>)`);

let ep = null;
try { if (o.ep) ep = P.resolveEpisode(o.ep); } catch (e) { die(e.message); }
const project = o.project || ep?.project || process.env.STUDIO_PROJECT || null;

const prompt = fs.readFileSync(0, 'utf8');
if (!prompt.trim()) die('Prompt rỗng — truyền yêu cầu qua stdin');

// ------------------------------------------------------------- phạm vi file ---
const DENY_READ = /(^|\/)(\.secrets|\.git|node_modules|\.venv|__pycache__|\.studio)(\/|$)|(^|\/)\.env(\.|$)|\.(mp4|mov|mkv|webm|avi|wav|mp3|aac|m4a|flac|ogg|opus|zip|7z|rar|psd|exe|dll)$/i;
const PROTECTED = /^(STATUS\.md|STUDIO_RULES\.md|CLAUDE\.md|GEMINI\.md|studio\.config\.json|\.gitignore|\.gitattributes)$|^(_workflows|formats|\.claude|pipelines|studio_remotion)\/|^projects\/[^/]+\/(STATUS\.md|project\.json|rules\.md)$|^projects\/[^/]+\/episodes\/[^/]+\/autopilot\.json$/;
const writeRoots = [
  ...(ep ? [P.rel(ep.dir) + '/'] : []),
  ...(project ? [`projects/${project}/research/`] : []),
  'templates_dna/',
];
function relSafe(p) {
  const abs = path.resolve(P.ROOT, String(p ?? '').replace(/^[/\\]+/, ''));
  const r = P.rel(abs);
  if (r.startsWith('..') || path.isAbsolute(r)) throw new Error(`ngoài thư mục xưởng: ${p}`);
  return { abs, rel: r || '.' };
}
const IMG_EXT = /\.(png|jpe?g|webp)$/i;
const tools = [
  { name: 'list_dir', description: 'Liệt kê file và thư mục con (đường dẫn tương đối từ gốc xưởng, vd "projects/abc/episodes/ep01_x").', parameters: { type: 'object', properties: { path: { type: 'string', description: 'Thư mục, tương đối từ gốc xưởng. "." = gốc.' } }, required: ['path'] } },
  { name: 'read_file', description: 'Đọc một file văn bản (UTF-8). File dài: dùng offset/limit theo dòng.', parameters: { type: 'object', properties: { path: { type: 'string' }, offset: { type: 'integer', description: 'Dòng bắt đầu (từ 1).' }, limit: { type: 'integer', description: 'Số dòng tối đa (mặc định 1500).' } }, required: ['path'] } },
];
if (!o.readOnly) tools.push({ name: 'write_file', description: `Ghi (tạo mới hoặc ghi đè) một file văn bản UTF-8. Chỉ được ghi trong: ${writeRoots.join(', ')}. Ghi cả file, không ghi một phần.`, parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } });
const canImage = !o.readOnly && (conn.capabilities ?? []).includes('sinh_anh') && conn.image_model && C.PROVIDERS[provider].image;
if (canImage) tools.push({ name: 'generate_image', description: 'Tạo một ảnh từ prompt (tiếng Anh tốt nhất), lưu vào out_path (.png). reference_paths: ảnh tham chiếu trong xưởng để giữ nhất quán nhân vật/phong cách.', parameters: { type: 'object', properties: { prompt: { type: 'string' }, out_path: { type: 'string' }, reference_paths: { type: 'array', items: { type: 'string' } } }, required: ['prompt', 'out_path'] } });

const written = [];
let images = 0;
async function exec(name, a) {
  if (name === 'list_dir') {
    const { abs, rel } = relSafe(a.path || '.');
    if (DENY_READ.test(rel + '/')) throw new Error('thư mục bị chặn');
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error(`không có thư mục ${rel}`);
    return fs.readdirSync(abs, { withFileTypes: true })
      .filter((e) => !DENY_READ.test(`${rel}/${e.name}${e.isDirectory() ? '/' : ''}`))
      .map((e) => (e.isDirectory() ? `${e.name}/` : `${e.name}  (${fs.statSync(path.join(abs, e.name)).size} byte)`)).join('\n') || '(trống)';
  }
  if (name === 'read_file') {
    const { abs, rel } = relSafe(a.path);
    if (DENY_READ.test(rel) || IMG_EXT.test(rel)) throw new Error('file bị chặn (bí mật, media hoặc nhị phân)');
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error(`không có file ${rel}`);
    const lines = fs.readFileSync(abs, 'utf8').replace(/^﻿/, '').split(/\r?\n/);
    const off = Math.max(1, Number(a.offset) || 1), lim = Math.min(4000, Number(a.limit) || 1500);
    const part = lines.slice(off - 1, off - 1 + lim).join('\n');
    return lines.length > off - 1 + lim ? `${part}\n…(còn ${lines.length - (off - 1 + lim)} dòng — đọc tiếp với offset ${off + lim})` : part;
  }
  if (name === 'write_file') {
    const { abs, rel } = relSafe(a.path);
    if (PROTECTED.test(rel)) throw new Error(`${rel} là file được bảo vệ — không được sửa`);
    if (!writeRoots.some((w) => (rel + '/').startsWith(w) || rel.startsWith(w))) throw new Error(`chỉ được ghi trong: ${writeRoots.join(', ')}`);
    if (DENY_READ.test(rel)) throw new Error('không ghi loại file này');
    const content = String(a.content ?? '');
    if (/^gate_status:\s*approved\b/m.test(content) && !(fs.existsSync(abs) && /^gate_status:\s*approved\b/m.test(fs.readFileSync(abs, 'utf8')))) throw new Error('không được đặt gate_status: approved — chỉ chủ kênh duyệt (đặt review)');
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
    written.push(rel);
    return `đã ghi ${rel} (${content.length} ký tự)`;
  }
  if (name === 'generate_image') {
    const { abs, rel } = relSafe(a.out_path);
    if (!writeRoots.some((w) => rel.startsWith(w)) || !/\.png$/i.test(rel)) throw new Error(`ảnh phải là .png trong: ${writeRoots.join(', ')}`);
    const refs = (a.reference_paths ?? []).slice(0, 4).map((p) => {
      const r = relSafe(p);
      if (!IMG_EXT.test(r.rel) || DENY_READ.test(r.rel) || !fs.existsSync(r.abs)) throw new Error(`ảnh tham chiếu không hợp lệ: ${p}`);
      return { mime: /\.png$/i.test(r.rel) ? 'image/png' : /\.webp$/i.test(r.rel) ? 'image/webp' : 'image/jpeg', data: fs.readFileSync(r.abs).toString('base64') };
    });
    const img = await C.generateImage(provider, { key, model: conn.image_model, prompt: String(a.prompt), refs });
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, Buffer.from(img.data, 'base64'));
    written.push(rel); images++;
    return `đã lưu ảnh ${rel}`;
  }
  throw new Error(`không có công cụ ${name}`);
}

const SYSTEM = `Bạn là một agent của xưởng phim YouTube, chạy qua API (không hỏi lại được người dùng).
- Trước khi làm: đọc STUDIO_RULES.md (luật lõi). Tác vụ thuộc một tập (projects/<dự_án>/episodes/<ep_id>/) → đọc thêm project.json và rules.md của dự án, cùng formats/<format_id>/rules.md (format_id trong brief; brief cũ: short = short_giai_thich, long = video_dai). Luật kiểu phim và dự án chỉ thêm/siết, không nới luật chung. Được giao một skill → đọc TOÀN BỘ file skill trong _workflows/skills/ trước khi làm.
- Dùng công cụ list_dir / read_file để đọc, write_file để ghi kết quả. Chỉ ghi đúng các file đầu ra được giao, trong: ${writeRoots.join(', ') || '(không được ghi)'}.
- KHÔNG sửa STATUS.md, luật, project.json, _workflows/, formats/ (công cụ sẽ từ chối). KHÔNG đặt gate_status: approved — làm xong thì đặt review; chỉ chủ kênh duyệt.
- Không chạy được lệnh shell: bước nào cần lệnh (vd studio.mjs validate) thì ghi rõ "chưa chạy được" — người điều phối sẽ kiểm.
- Thiếu thông tin thì chọn giả định hợp lý và ghi rõ trong kết quả. Không bịa số liệu; số liệu phải có nguồn.
- Kết thúc bằng tóm tắt: Đã làm / File / Giả định & còn dang dở.${ep ? `\nTập đang làm: ${P.rel(ep.dir)}` : ''}${project ? ` · dự án ${project}` : ''}`;

say(`kết nối ${o.conn} (${C.PROVIDERS[provider].name}) · model ${model} · ghi file: ${o.readOnly ? 'không' : writeRoots.join(', ')} · tìm web: ${conn.web_search ? 'có' : 'không'}${canImage ? ` · ảnh: ${conn.image_model}` : ''}`);
if (o.dry) { process.stdout.write(`${SYSTEM}\n---\n${prompt}\n`); process.exit(0); }

const keyName = V.keyNameOf(conn.secret_ref) || C.PROVIDERS[provider].key;
let key;
try { key = V.getKey(keyName); } catch (e) { die(`Không đọc được khóa ${keyName}: ${e.message}`, 3); }
if (!key) die(`Chưa có khóa ${keyName} — mở ứng dụng Xưởng Phim → Khóa API để lưu`, 3);

// ---- thẻ "Đang chạy" + lịch sử cho bảng tiến độ ----
const runDir = path.join(P.ROOT, '.studio', 'running');
fs.mkdirSync(runDir, { recursive: true });
const runFile = path.join(runDir, `api_${process.pid}_${Date.now()}.json`);
const rec = { kind: o.conn, title: o.title || process.env.AGY_TASK_TITLE || `${C.PROVIDERS[provider].name}: ${prompt.split('\n').find((l) => l.trim())?.slice(0, 90) ?? ''}`, ep: ep?.id ?? null, model, role: process.env.STUDIO_ROLE || null, project, quota_group: conn.quota_group ?? null, started: Math.floor(Date.now() / 1000) };
fs.writeFileSync(runFile, JSON.stringify(rec));
let finished = false;
function finish(rc, extra = {}) {
  if (finished) return; finished = true;
  try { fs.appendFileSync(R.HISTORY_FILE, JSON.stringify({ ...rec, ...extra, ended: Math.floor(Date.now() / 1000), rc }) + '\n'); } catch { /* bỏ qua */ }
  try { fs.rmSync(runFile, { force: true }); } catch { /* bỏ qua */ }
}
process.on('exit', (c) => finish(c));
process.on('SIGINT', () => process.exit(130));

try {
  const r = await C.runAgent(provider, { key, model, system: SYSTEM, prompt, tools, exec, webSearch: !!conn.web_search, maxTurns: 60, log: say });
  process.stdout.write((r.text || '(model không trả lời bằng chữ)') + '\n');
  say(`xong sau ${r.turns} lượt · token vào ${r.usage.input} / ra ${r.usage.output}${images ? ` · ${images} ảnh` : ''} · file đã ghi: ${written.length ? [...new Set(written)].join(', ') : '(không)'}`);
  finish(0, { tokens_in: r.usage.input, tokens_out: r.usage.output, units: images || undefined, unit: images ? 'ảnh' : undefined, files: [...new Set(written)] });
  process.exitCode = 0; // không gọi process.exit ngay sau fetch — Node trên Windows có thể lỗi libuv khi đóng kết nối
} catch (e) {
  const rc = e instanceof C.ConnectorError ? (e.kind === 'quota' ? 6 : e.kind === 'refusal' ? 8 : 3) : 3;
  say(`${e.message}${written.length ? ` · file đã ghi trước khi lỗi: ${[...new Set(written)].join(', ')}` : ''}`);
  finish(rc, { error: e.message.slice(0, 300) });
  process.exitCode = rc;
}
