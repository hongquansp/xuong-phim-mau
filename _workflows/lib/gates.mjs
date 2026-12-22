// =============================================================================
// gates.mjs — Đọc và GHI chốt duyệt (P0, G0–G5) cho ứng dụng Xưởng Phim
//
// ⚠ Hàm decide()/decideP0() là CHỮ KÝ DUYỆT CỦA CHỦ KÊNH (STUDIO_RULES.md mục 4):
//   chỉ gọi từ thao tác của chính chủ kênh trên giao diện (nút Duyệt / Trả về).
//   Agent (Claude, agy, API) không bao giờ gọi các hàm này — xem .claude/commands/approve.md.
//
// Logic kiểm giống /approve: file phải có, storyboard phải đạt schema (G3), gói SEO
// phải đạt seo-check và đã chọn tiêu đề/thumbnail (G5), trả về thì bắt buộc ghi chú và
// đưa các chốt phía sau đang approved về review. Cảnh báo (chốt trước chưa duyệt, agent
// chưa nộp duyệt…) cần confirm: true. Ghi kèm dòng tác vụ + Nhật ký trong STATUS.md.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from './paths.mjs';
import { validate } from './schema.mjs';

export const GATE_FILES = { G0: '00_input_brief.md', G1: '01_research_or_dna.md', G2: '02_script_voice.md', G3: '03_storyboard.json', G4: null, G5: '04_youtube_seo.md' };
export const GATE_NAMES = { G0: 'Brief', G1: 'Nghiên cứu/DNA', G2: 'Kịch bản', G3: 'Storyboard', G4: 'Bản dựng', G5: 'Xuất bản' };
const ORDER = Object.keys(GATE_FILES);
const ACTOR = 'Chủ kênh';

export const readText = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n') : '');
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/** Frontmatter YAML phẳng (key: value) ở đầu file .md — giá trị đã đổi kiểu (null, số, true/false). */
export function frontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const fm = {};
  for (const raw of m[1].split('\n')) {
    const kv = raw.trimEnd().match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2];
    if (/^["']/.test(v)) {
      const end = v.indexOf(v[0], 1);
      v = end > 0 ? v.slice(1, end) : v.slice(1);
      if (kv[2][0] === '"') try { v = JSON.parse(kv[2].slice(0, kv[2].lastIndexOf('"') + 1)); } catch { /* giữ bản thô */ }
    } else {
      v = v.replace(/\s+#.*$/, '').trim();
      if (v === '' || v === 'null' || v === '~') v = null;
      else if (v === 'true') v = true;
      else if (v === 'false') v = false;
      else if (/^-?\d+(\.\d+)?$/.test(v)) v = Number(v);
    }
    fm[kv[1]] = v;
  }
  return fm;
}

const fmVal = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' || /^[\p{L}\p{N}_./:-]+$/u.test(String(v)) ? String(v) : JSON.stringify(String(v)));
/** Đổi giá trị một khóa trong frontmatter (giữ chú thích sau "#"); khóa chưa có thì chèn cuối frontmatter. */
export function fmSet(text, key, value) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error('file không có frontmatter');
  let head = m[1];
  const re = new RegExp(`^(${key}:[ \\t]*)("(?:[^"\\\\]|\\\\.)*"|[^#\\n]*?)([ \\t]*#.*)?$`, 'm');
  if (re.test(head)) {
    head = head.replace(re, (_, k, old, c) => {
      const v = fmVal(value);
      if (!c) return k + v;
      const width = old.length + (c.length - c.trimStart().length);
      return k + v + ' '.repeat(Math.max(1, width - v.length)) + c.trimStart();
    });
  } else head += `\n${key}: ${fmVal(value)}`;
  return text.replace(m[0], () => `---\n${head}\n---`);
}

/** Trạng thái một chốt của tập. */
export function readGate(epDir, g) {
  const f = GATE_FILES[g];
  if (!f) {
    const st = g4FromStatus(epDir);
    return { gate: g, name: GATE_NAMES[g], file: null, status: st ?? '—' };
  }
  const p = path.join(epDir, f);
  if (!fs.existsSync(p)) return { gate: g, name: GATE_NAMES[g], file: f, status: 'missing' };
  try {
    if (f.endsWith('.json')) {
      const j = JSON.parse(readText(p));
      return { gate: g, name: GATE_NAMES[g], file: f, status: j.gate?.status ?? 'unknown', by: j.gate?.approved_by ?? null, at: j.gate?.approved_at ?? null, notes: j.gate?.notes ?? '' };
    }
    const fm = frontmatter(readText(p)) || {};
    return { gate: g, name: GATE_NAMES[g], file: f, status: fm.gate_status ?? 'unknown', by: fm.approved_by ?? null, at: fm.approved_at ?? null, notes: fm.gate_notes ?? '' };
  } catch (e) {
    return { gate: g, name: GATE_NAMES[g], file: f, status: 'unknown', error: e.message };
  }
}
export const episodeGates = (epDir) => ORDER.map((g) => readGate(epDir, g));

// G4 không có file — đọc dấu "G4 ✅" / "G4 ↩️" mới nhất trong dòng của tập ở STATUS.md dự án
function g4FromStatus(epDir) {
  const hit = P.projectOfDir(epDir);
  if (!hit) return null;
  let md = '';
  try { md = readText(P.statusFile(hit.project)); } catch { return null; }
  const row = findRow(md, hit.id);
  if (!row) return null;
  const note = row.cells[6] ?? '';
  const a = note.indexOf('G4 ✅'), r = note.indexOf('G4 ↩️');
  if (a < 0 && r < 0) return null;
  if (r >= 0 && (a < 0 || r < a)) return 'changes_requested';
  return 'approved';
}

function writeGate(epDir, g, { status, by, at, notes }) {
  const f = GATE_FILES[g];
  if (!f) return; // G4: chỉ ghi STATUS.md
  const p = path.join(epDir, f);
  if (f.endsWith('.json')) {
    const raw = readText(p);
    const j = JSON.parse(raw);
    j.gate = { ...(j.gate ?? {}), status, approved_by: by, approved_at: at, ...(notes !== undefined ? { notes } : {}) };
    fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n', 'utf8');
    return;
  }
  let t = readText(p);
  t = fmSet(t, 'gate_status', status);
  t = fmSet(t, 'approved_by', by);
  t = fmSet(t, 'approved_at', at);
  if (notes !== undefined) t = fmSet(t, 'gate_notes', notes);
  fs.writeFileSync(p, t, 'utf8');
}

// ------------------------------------------------------------- STATUS.md ---
const splitRow = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((x) => x.trim());
function findRow(md, needle) {
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^\|\s*T-\d+/.test(lines[i]) && lines[i].includes(needle)) return { index: i, cells: splitRow(lines[i]) };
  }
  return null;
}
function addLog(md, line) {
  const lines = md.split('\n');
  const h = lines.findIndex((l) => /^## Nhật ký/.test(l));
  if (h < 0) return md.replace(/\n*$/, `\n\n## Nhật ký\n\n${line}\n`);
  let i = h + 1;
  while (i < lines.length && !/^- /.test(lines[i]) && !/^## /.test(lines[i])) i++;
  if (i < lines.length && /^## /.test(lines[i])) { lines.splice(i, 0, line, ''); return lines.join('\n'); }
  lines.splice(i, 0, line);
  return lines.join('\n');
}
/** Cập nhật dòng tác vụ của tập + thêm Nhật ký trong STATUS.md của dự án. */
function updateEpisodeStatus(project, ep, { owner, note, stage, log }) {
  const f = P.statusFile(project);
  let md = readText(f);
  if (!md) return 'không có STATUS.md của dự án';
  const row = findRow(md, ep);
  let warn = null;
  if (row) {
    const c = row.cells;
    while (c.length < 7) c.push('');
    if (stage) c[2] = stage;
    c[3] = owner; c[4] = '⏳ Chờ'; c[5] = today();
    c[6] = c[6] ? `${note} · ${c[6]}` : note;
    const lines = md.split('\n');
    lines[row.index] = `| ${c.join(' | ')} |`;
    md = lines.join('\n');
  } else warn = `không thấy dòng của ${ep} trong STATUS.md dự án — chỉ ghi Nhật ký`;
  md = addLog(md, `- ${today()} · ${ACTOR} (ứng dụng Xưởng Phim) · ${log}`);
  fs.writeFileSync(f, md, 'utf8');
  return warn;
}

// --------------------------------------------------------------- kiểm tra ---
function runStudio(args) {
  const r = spawnSync(process.execPath, [path.join(P.ROOT, '_workflows', 'bin', 'studio.mjs'), ...args], { cwd: P.ROOT, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

const NEXT = {
  G0: (ep, brief) => ({ owner: 'Claude', note: `G0 ✅ — tiếp: ${brief?.mode === 'A' ? `/analyze-sample <url> ${ep}` : `/research ${ep}`}` }),
  G1: (ep) => ({ owner: 'Claude', note: `G1 ✅ — tiếp: /make-script ${ep}` }),
  G2: (ep) => ({ owner: ACTOR, note: `G2 ✅ — tiếp: thu âm (assets/voice/B01.wav…) rồi /build-storyboard ${ep}` }),
  G3: (ep) => ({ owner: ACTOR, note: `G3 ✅ — tiếp: tạo asset theo 03_broll_prompts.md, /pack-seo ${ep}, rồi /render ${ep} --final` }),
  G4: (ep) => ({ owner: 'Antigravity', note: `G4 ✅ — tiếp: /pack-seo ${ep} (nếu chưa có)` }),
  G5: () => ({ owner: ACTOR, note: 'G5 ✅ — upload & đặt lịch', stage: 'Lên lịch' }),
};
const MAKER = { G0: ACTOR, G1: 'Antigravity', G2: 'Claude', G3: 'Claude', G4: 'Claude', G5: 'Antigravity' };

/**
 * Chủ kênh duyệt / trả về chốt G0–G5 của một tập.
 * @param {{ep:string, gate:string, action:'approve'|'return', note?:string, confirm?:boolean,
 *          choices?:{chosen_title?:number, chosen_thumbnail?:number}, render_file?:string}} req
 * @returns {{ok:boolean, error?:string, code?:string, warnings?:string[], needConfirm?:boolean, done?:string[]}}
 */
export function decide(req) {
  const gate = String(req.gate || '').toUpperCase();
  if (!ORDER.includes(gate)) return { ok: false, error: `Chốt "${req.gate}" không hợp lệ (G0–G5)` };
  let hit;
  try { hit = P.resolveEpisode(req.ep); } catch (e) { return { ok: false, error: e.message }; }
  if (!hit.project) return { ok: false, error: `${req.ep} không nằm trong dự án nào` };
  const dir = hit.dir, ep = hit.id ?? path.basename(dir);
  const note = String(req.note ?? '').trim();
  const action = req.action === 'return' ? 'return' : 'approve';
  const file = GATE_FILES[gate];
  const cur = readGate(dir, gate);
  const warnings = [];
  if (file && cur.status === 'missing') return { ok: false, error: `Chưa có file ${file} — bước trước chưa làm xong` };
  const brief = frontmatter(readText(path.join(dir, GATE_FILES.G0))) || {};

  if (action === 'return') {
    if (!note) return { ok: false, code: 'need_note', error: 'Trả về phải ghi lý do (để agent biết sửa gì)' };
    const later = ORDER.slice(ORDER.indexOf(gate) + 1).map((g) => readGate(dir, g)).filter((x) => x.status === 'approved');
    if (later.length) warnings.push(`Các chốt phía sau đang duyệt sẽ về "chờ duyệt": ${later.map((x) => x.gate).join(', ')}`);
    if (warnings.length && !req.confirm) return { ok: false, needConfirm: true, warnings };
    writeGate(dir, gate, { status: 'changes_requested', by: null, at: null, notes: note });
    for (const x of later) writeGate(dir, x.gate, { status: 'review', by: null, at: null, notes: `${x.notes ? x.notes + ' · ' : ''}${today()}: cần duyệt lại vì ${gate} bị trả về` });
    const w = updateEpisodeStatus(hit.project, ep, { owner: MAKER[gate], note: `${gate} ↩️ ${note}`, log: `Trả về ${gate} tập ${ep}: ${note}` });
    return { ok: true, warnings: w ? [w] : [], done: [`${gate} ↩️ trả về`, ...later.map((x) => `${x.gate} → chờ duyệt lại`)] };
  }

  // ---- DUYỆT ----
  if (gate === 'G0') {
    const need = ['mode', 'format', 'target_duration_sec'].filter((k) => brief[k] == null || brief[k] === '');
    if (brief.mode === 'A' && !brief.sample_url) need.push('sample_url');
    if (brief.mode !== 'A' && !brief.topic) need.push('topic');
    if (need.length) warnings.push(`Brief còn thiếu: ${need.join(', ')}`);
    const blanks = (readText(path.join(dir, GATE_FILES.G0)).match(/\[ĐIỀN[^\]]*\]/g) ?? []).length;
    if (blanks) warnings.push(`Brief còn ${blanks} chỗ [ĐIỀN…] chưa điền`);
  } else if (cur.status !== 'review') warnings.push(`${gate} đang "${cur.status}" — agent chưa nộp duyệt`);
  const prev = ORDER[ORDER.indexOf(gate) - 1];
  if (prev) { const pg = readGate(dir, prev); if (pg.status !== 'approved' && pg.status !== '—') warnings.push(`Chốt trước (${prev} ${GATE_NAMES[prev]}) chưa duyệt (${pg.status})`); }
  if (gate === 'G3') {
    const v = runStudio(['validate', path.join(dir, file)]);
    if (!v.ok) return { ok: false, error: `Storyboard chưa đạt kiểm tra — không duyệt storyboard lỗi:\n${v.out}` };
    try { if (JSON.parse(readText(path.join(dir, file))).timing_source === 'estimated') warnings.push('Storyboard đang dùng thời lượng ƯỚC LƯỢNG — duyệt để tạo asset được, nhưng phải khớp lại theo file thu âm trước khi dựng bản cuối'); } catch { /* đã validate */ }
  }
  if (gate === 'G4') {
    const rf = String(req.render_file ?? '').trim();
    if (!rf) return { ok: false, code: 'need_render', error: 'Chọn bản dựng bạn đã xem' };
    if (!fs.existsSync(path.join(dir, 'renders', path.basename(rf)))) return { ok: false, error: `Không thấy renders/${path.basename(rf)}` };
  }
  if (gate === 'G5') {
    const p = path.join(dir, file);
    if (req.choices) {
      let t = readText(p);
      for (const k of ['chosen_title', 'chosen_thumbnail']) if (req.choices[k]) t = fmSet(t, k, Number(req.choices[k]));
      fs.writeFileSync(p, t, 'utf8');
    }
    const fm = frontmatter(readText(p)) || {};
    if (!fm.chosen_title || !fm.chosen_thumbnail) return { ok: false, code: 'need_choice', error: 'Chọn tiêu đề và thumbnail (1/2/3) trước khi duyệt' };
    const s = runStudio(['seo-check', p]);
    if (!s.ok) return { ok: false, error: `Gói SEO chưa đạt seo-check:\n${s.out}` };
  }
  if (warnings.length && !req.confirm) return { ok: false, needConfirm: true, warnings };

  const notes = note || (cur.notes ?? '');
  writeGate(dir, gate, { status: 'approved', by: ACTOR, at: today(), notes });
  const nx = NEXT[gate](ep, brief);
  if (gate === 'G4') nx.note = `${nx.note} (bản đã xem: renders/${path.basename(req.render_file)})`;
  const w = updateEpisodeStatus(hit.project, ep, { ...nx, log: `Duyệt ${gate} tập ${ep}${note ? `: ${note}` : ''}` });
  return { ok: true, warnings: w ? [w] : [], done: [`${gate} ✅ đã duyệt`] };
}

/** Chủ kênh duyệt / trả về P0 (hồ sơ dự án). */
export function decideP0(req) {
  const id = req.project;
  let pdir;
  try { pdir = P.projectDir(id); } catch (e) { return { ok: false, error: e.message }; }
  const f = path.join(pdir, 'project.json');
  const pj = JSON.parse(readText(f));
  const note = String(req.note ?? '').trim();
  const action = req.action === 'return' ? 'return' : 'approve';
  const warnings = [];
  if (action === 'return') {
    if (!note) return { ok: false, code: 'need_note', error: 'Trả về phải ghi lý do' };
    pj.gate = { ...(pj.gate ?? { gate: 'P0' }), status: 'changes_requested', approved_by: null, approved_at: null, notes: note };
  } else {
    const schema = JSON.parse(readText(path.join(P.SCHEMAS_DIR, 'project.schema.json')));
    const errs = validate(pj, schema);
    if (errs.length) return { ok: false, error: `Hồ sơ chưa đạt schema:\n${errs.slice(0, 15).join('\n')}` };
    const badF = (pj.formats ?? []).filter((x) => !P.listFormats().includes(x));
    if (badF.length) return { ok: false, error: `Kiểu phim không có: ${badF.join(', ')}` };
    const blanks = (JSON.stringify(pj).match(/\[ĐIỀN/g) ?? []).length;
    if (blanks) warnings.push(`Hồ sơ còn ${blanks} ô [ĐIỀN] chưa điền`);
    if (warnings.length && !req.confirm) return { ok: false, needConfirm: true, warnings };
    pj.gate = { ...(pj.gate ?? { gate: 'P0' }), gate: 'P0', status: 'approved', approved_by: ACTOR, approved_at: today(), notes: note || pj.gate?.notes || '' };
  }
  fs.writeFileSync(f, JSON.stringify(pj, null, 2) + '\n', 'utf8');
  // Bảng "Các dự án" ở STATUS.md của xưởng → cột P0
  let smd = readText(P.STUDIO_STATUS);
  if (smd) {
    const lines = smd.split('\n');
    const i = lines.findIndex((l) => /^\|/.test(l) && l.includes(`\`${id}\``));
    if (i >= 0) { const c = splitRow(lines[i]); if (c.length >= 4) { c[3] = action === 'approve' ? `✅ ${today()}` : `↩️ ${today()}`; lines[i] = `| ${c.join(' | ')} |`; fs.writeFileSync(P.STUDIO_STATUS, lines.join('\n'), 'utf8'); } }
  }
  const sf = P.statusFile(id);
  const md = readText(sf);
  if (md) fs.writeFileSync(sf, addLog(md, `- ${today()} · ${ACTOR} (ứng dụng Xưởng Phim) · ${action === 'approve' ? 'Duyệt' : 'Trả về'} P0 hồ sơ dự án${note ? `: ${note}` : ''}`), 'utf8');
  return { ok: true, warnings: [], done: [action === 'approve' ? 'P0 ✅ đã duyệt' : 'P0 ↩️ trả về'] };
}

/** Chủ kênh sửa file của tập trên giao diện: file đang approved → về review, các chốt sau đang approved → review (luật 4). */
export function saveEpisodeFile(ep, name, content) {
  const hit = P.resolveEpisode(ep);
  const allowed = Object.values(GATE_FILES).filter((f) => f && f.endsWith('.md'));
  if (!allowed.includes(name)) throw new Error(`Chỉ sửa được: ${allowed.join(', ')}`);
  const p = path.join(hit.dir, name);
  if (!fs.existsSync(p)) throw new Error(`Chưa có ${name}`);
  const before = frontmatter(readText(p)) || {};
  const after = frontmatter(content.replace(/\r\n/g, '\n'));
  if (!after) throw new Error('Nội dung phải giữ phần frontmatter (--- … ---) ở đầu file');
  let text = content.replace(/\r\n/g, '\n');
  const gate = Object.entries(GATE_FILES).find(([, f]) => f === name)[0];
  const reset = [];
  // Không cho sửa tay trường duyệt qua ô soạn thảo — giữ nguyên trạng thái cũ, rồi áp luật 4
  for (const k of ['gate_status', 'approved_by', 'approved_at']) text = fmSet(text, k, before[k] ?? null);
  if (before.gate_status === 'approved') {
    text = fmSet(text, 'gate_status', 'review'); text = fmSet(text, 'approved_by', null); text = fmSet(text, 'approved_at', null);
    reset.push(gate);
  }
  fs.writeFileSync(p, text, 'utf8');
  if (reset.length) {
    for (const g of ORDER.slice(ORDER.indexOf(gate) + 1)) {
      const x = readGate(hit.dir, g);
      if (x.status === 'approved' && GATE_FILES[g]) { writeGate(hit.dir, g, { status: 'review', by: null, at: null, notes: `${x.notes ? x.notes + ' · ' : ''}${today()}: cần duyệt lại vì ${gate} đã sửa` }); reset.push(g); }
    }
    updateEpisodeStatus(hit.project, path.basename(hit.dir), { owner: ACTOR, note: `${gate} đã sửa → chờ duyệt lại (${reset.join(', ')})`, log: `Sửa ${name} tập ${path.basename(hit.dir)} trên ứng dụng → ${reset.join(', ')} về chờ duyệt` });
  }
  return { reset };
}
