#!/usr/bin/env node
// =============================================================================
// studio.mjs — Bộ công cụ dùng chung của xưởng phim (Node >= 18, không cần cài gì)
// Chạy từ thư mục gốc dự án:   node _workflows/bin/studio.mjs help
//
// Nguyên tắc: việc cần chính xác tuyệt đối (khung hình, đếm ký tự, so trùng)
// do máy làm ở đây — không để AI ước lượng.
// Mã thoát: 0 = đạt · 1 = có lỗi nội dung · 2 = sai cách gọi · 3 = chốt chưa duyệt
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from '../lib/paths.mjs';
import * as R from '../lib/roles.mjs';
import * as L from '../lib/lang.mjs';
import { validateSchema, clen, typeOk } from '../lib/schema.mjs';
import { consentFor, assetCheck } from '../lib/autopilot.mjs';

const FPS = 30;
const DEFAULT_RATE_SPS = 3.8; // âm tiết/giây — hiệu chỉnh bằng speech_rate_sps trong brief
const PAUSE_MARK_SEC = 0.6; // mỗi [ngừng] trong lời thoại
const SENTENCE_PAUSE_SEC = 0.25; // sau mỗi . ? ! …
const BLOCK_GAP_SEC = 0.2; // nghỉ giữa hai khối thoại
const TAIL_SEC = 0.5; // đuôi im lặng cuối file
const GATE_FILES = {
  G0: '00_input_brief.md',
  G1: '01_research_or_dna.md',
  G2: '02_script_voice.md',
  G3: '03_storyboard.json',
  G4: null, // bản dựng — theo dõi trong STATUS.md của dự án chứa tập
  G5: '04_youtube_seo.md',
};

// ---------------------------------------------------------------- tiện ích ---
let exitCode = 0;
const out = (s = '') => process.stdout.write(s + '\n');
const bad = (msg) => { out('  ✗ ' + msg); exitCode = Math.max(exitCode, 1); };
const warn = (msg) => out('  ⚠ ' + msg);
const ok = (msg) => out('  ✓ ' + msg);
function die(msg, code = 2) { process.stderr.write(msg + '\n'); process.exit(code); }

function readText(p) {
  if (!fs.existsSync(p)) die(`Không tìm thấy file: ${p}`);
  return fs.readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
}
function readJson(p) {
  const t = readText(p);
  try { return JSON.parse(t); } catch (e) { die(`JSON hỏng ở ${p}: ${e.message}`, 1); }
}
const writeJson = (p, obj) => fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
const r3 = (x) => Math.round(x * 1000) / 1000;
const norm = (s) => String(s).normalize('NFC').toLowerCase();
// Ngày theo giờ máy (Việt Nam), không theo UTC — sau 0 giờ VN mà trước 7 giờ, UTC vẫn là hôm qua
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

function fmtTs(sec) {
  const s = Math.floor(sec + 1e-9);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p2(m)}:${p2(ss)}` : `${p2(m)}:${p2(ss)}`;
}

function parseArgs(argv) {
  const pos = [], flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { flags[k] = next; i++; } else flags[k] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

// Frontmatter YAML phẳng (key: value) ở đầu file .md
function frontmatter(md) {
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

// Bảng kịch bản trong 02_script_voice.md: chỉ đọc các bảng có cột "Thoại đọc"
function parseScript(md) {
  const rows = [];
  let cols = null;
  for (const line of md.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('|')) { cols = null; continue; }
    const cells = t.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    if (cells.some((c) => /^thoại đọc/.test(norm(c)))) {
      cols = {};
      cells.forEach((c, i) => {
        const k = norm(c);
        if (k === 'id') cols.id = i;
        else if (k.startsWith('chương')) cols.chapter = i;
        else if (k.startsWith('thoại')) cols.voice = i;
        else if (k.startsWith('gợi ý')) cols.visual = i;
        else if (k.startsWith('chữ')) cols.onscreen = i;
        else if (k.startsWith('ghi chú')) cols.notes = i;
      });
      continue;
    }
    if (!cols) continue;
    const id = cells[cols.id ?? 0];
    if (!/^B\d{2,3}$/.test(id)) continue;
    const cell = (k) => (cols[k] === undefined ? '' : cells[cols[k]] ?? '');
    rows.push({ id, chapter: cell('chapter'), voice: cell('voice'), visual: cell('visual'), onscreen: cell('onscreen'), notes: cell('notes') });
  }
  return rows;
}

// Dấu ngừng ([ngừng] / [pause]) và đếm âm tiết theo ngôn ngữ của tập: _workflows/lib/lang.mjs
// (tiếng Việt: mỗi chữ một âm tiết, "2026" ≈ 7 âm tiết · tiếng Anh: đếm cụm nguyên âm, số đọc thành chữ)
const PAUSE_RE = L.PAUSE_RE;

// ------------------------------------------------- JSON Schema (tập con) ---
// ------------------------------------------------------ kiểm ngữ nghĩa ---
function checkStoryboard(sb) {
  const sc = sb.scenes;
  const ids = new Set();
  let cursor = 0, runTpl = null, runLen = 0, lastRef = '';
  const expectAR = sb.format === 'short' ? '9:16' : '16:9';
  if (sb.format === 'long' && sb.width * 9 !== sb.height * 16) bad(`format long cần tỉ lệ 16:9, đang là ${sb.width}×${sb.height}`);
  if (sb.format === 'short' && sb.width * 16 !== sb.height * 9) bad(`format short cần tỉ lệ 9:16, đang là ${sb.width}×${sb.height}`);
  sc.forEach((s, i) => {
    const id = s.scene_id;
    const want = 'S' + String(i + 1).padStart(3, '0');
    if (ids.has(id)) bad(`${id}: trùng scene_id`);
    ids.add(id);
    if (id !== want) warn(`${id}: nên đánh số liên tục (vị trí này là ${want})`);
    if (s.start_frame !== cursor) {
      const d = s.start_frame - cursor;
      bad(`${id}: start_frame=${s.start_frame} nhưng cảnh trước kết thúc ở khung ${cursor} → ${d > 0 ? 'hở' : 'chồng'} ${Math.abs(d)} khung`);
    }
    cursor = s.start_frame + s.duration_frames;
    if (Math.abs(s.start_sec - s.start_frame / FPS) > 0.0015) bad(`${id}: start_sec=${s.start_sec} ≠ ${r3(s.start_frame / FPS)} (= start_frame/30)`);
    if (Math.abs(s.duration_sec - s.duration_frames / FPS) > 0.0015) bad(`${id}: duration_sec=${s.duration_sec} ≠ ${r3(s.duration_frames / FPS)} (= duration_frames/30)`);
    if (s.duration_frames < FPS) warn(`${id}: cảnh ${r3(s.duration_frames / FPS)}s (< 1s) — chỉ dùng cho flash cut có chủ đích`);
    if (sb.format === 'long' && s.duration_frames > 12 * FPS && s.template_type !== 'outro_cta') warn(`${id}: cảnh dài ${r3(s.duration_frames / FPS)}s (> 12s) — cân nhắc tách cảnh`);
    if (s.script_ref < lastRef) warn(`${id}: script_ref ${s.script_ref} đi lùi so với cảnh trước (${lastRef})`);
    lastRef = s.script_ref;

    const a = s.asset, kind = a.kind;
    if (kind !== 'text_only' && !(s.visual_asset_prompt || '').trim()) bad(`${id}: thiếu visual_asset_prompt cho asset "${kind}"`);
    if (kind === 'ai_video' && !['veo', 'flow', 'other'].includes(a.generator)) bad(`${id}: ai_video cần generator veo/flow (đang là ${a.generator})`);
    if (kind === 'ai_image' && !['nano_banana_2', 'other'].includes(a.generator)) warn(`${id}: ai_image thường dùng nano_banana_2 (đang là ${a.generator})`);
    if (['ai_image', 'ai_video'].includes(kind) && a.aspect_ratio !== expectAR) warn(`${id}: aspect_ratio ${a.aspect_ratio} khác khung hình tập (${expectAR})`);
    if (kind === 'stock' && !a.source_license) warn(`${id}: asset stock chưa ghi source_license`);
    if (kind === 'ai_image' && s.camera_motion === 'static' && s.duration_frames > 2 * FPS) warn(`${id}: ảnh tĩnh > 2s mà camera_motion = static`);
    if (s.on_screen_text && s.on_screen_text.trim().split(/\s+/).length > 12) warn(`${id}: on_screen_text quá 12 từ`);
    if (s.sfx_cue && s.sfx_cue.offset_frames >= s.duration_frames) bad(`${id}: sfx_cue.offset_frames vượt quá độ dài cảnh`);
    if (JSON.stringify(s).includes('[VÍ DỤ]')) warn(`${id}: còn nội dung mẫu [VÍ DỤ]`);
    if (s.template_type === runTpl) runLen++; else { runTpl = s.template_type; runLen = 1; }
    if (runLen === 4) warn(`${id}: ${runTpl} lặp 4 cảnh liên tiếp — thêm pattern interrupt`);
  });
  if (cursor !== sb.audio.total_frames) bad(`Tổng khung các cảnh = ${cursor} ≠ audio.total_frames = ${sb.audio.total_frames}`);
  if (sb.audio.total_frames < sb.audio.voice_frames) bad(`audio.total_frames (${sb.audio.total_frames}) < voice_frames (${sb.audio.voice_frames}) — timeline cắt mất giọng đọc`);
  if (Math.abs(sb.audio.total_duration_sec - sb.audio.total_frames / FPS) > 0.0015) bad(`audio.total_duration_sec ≠ total_frames/30 (${r3(sb.audio.total_frames / FPS)})`);
  if (sb.format === 'short' && sb.audio.total_frames > 180 * FPS) bad(`Shorts dài ${r3(sb.audio.total_frames / FPS)}s > 180s`);
  if (sc[sc.length - 1].template_type !== 'outro_cta') warn('Cảnh cuối không phải outro_cta');
  if (sb.timing_source === 'estimated') warn('timing_source = estimated → phải dựng lại storyboard từ âm thanh đo thật trước khi render bản cuối');
  const groups = chapterGroups(sb);
  if (sb.format === 'long' && groups.length < 3) warn(`Chỉ có ${groups.length} chương — YouTube cần ≥ 3 chương để hiện chapters`);
  out(`  · ${sc.length} cảnh · ${fmtTs(cursor / FPS)} (${cursor} khung) · ${groups.length} chương · timing ${sb.timing_source} · gate ${sb.gate.status}`);
}

function checkTiming(tm) {
  let prevEnd = 0;
  const ids = new Set();
  for (const b of tm.blocks) {
    if (ids.has(b.block_id)) bad(`${b.block_id}: trùng block_id`);
    ids.add(b.block_id);
    if (b.end_frame <= b.start_frame) bad(`${b.block_id}: end_frame ≤ start_frame`);
    if (b.start_frame < prevEnd) bad(`${b.block_id}: chồng lên khối trước (${b.start_frame} < ${prevEnd})`);
    if (Math.abs(b.start_sec - b.start_frame / FPS) > 0.0015 || Math.abs(b.end_sec - b.end_frame / FPS) > 0.0015) bad(`${b.block_id}: giây và khung không khớp`);
    prevEnd = b.end_frame;
  }
  if (tm.total_frames < prevEnd) bad(`total_frames (${tm.total_frames}) < khung kết thúc khối cuối (${prevEnd})`);
  if (Math.abs(tm.total_duration_sec - tm.total_frames / FPS) > 0.0015) bad('total_duration_sec ≠ total_frames/30');
  out(`  · ${tm.blocks.length} khối · ${fmtTs(tm.total_frames / FPS)} · nguồn: ${tm.source}`);
}

function checkDna(d, file) {
  const base = path.basename(file, '.json');
  if (d.dna_id !== base) bad(`dna_id "${d.dna_id}" phải trùng tên file "${base}"`);
  let prev = -1;
  for (const b of d.hook.beats) {
    if (b.t_end <= b.t_start) bad(`hook beat ${b.t_start}–${b.t_end}: t_end ≤ t_start`);
    if (b.t_start < prev) bad(`hook beats không theo thứ tự thời gian`);
    prev = b.t_end;
  }
  if (prev < d.hook.window_sec * 0.8) warn(`hook beats chỉ phủ tới ${prev}s / cửa sổ ${d.hook.window_sec}s`);
  const mix = Object.values(d.template_type_mix).reduce((a, b) => a + b, 0);
  if (mix < 90 || mix > 110) warn(`template_type_mix cộng lại ${mix}% (nên ≈ 100%)`);
  out(`  · DNA ${d.dna_id} · ${d.format} · hook ${d.hook.hook_type} · ${d.pacing.cuts_per_min} cắt/phút · tin cậy ${d.confidence.level}`);
}

// ------------------------------------------------------------- lệnh ---
function cmdValidate(files) {
  if (!files.length) die('Cách dùng: validate <file.json> [file2.json ...]');
  for (const f of files) {
    out(`▶ ${f}`);
    const before = exitCode;
    exitCode = 0;
    const j = readJson(f);
    if (!j.$schema) { bad('thiếu trường "$schema" (đường dẫn tương đối tới _workflows/schemas/…)'); exitCode = Math.max(exitCode, before); continue; }
    const sp = path.resolve(path.dirname(f), j.$schema);
    if (!fs.existsSync(sp)) { bad(`không tìm thấy schema: ${sp}`); exitCode = Math.max(exitCode, before); continue; }
    const schema = readJson(sp);
    const errs = [];
    validateSchema(j, schema, schema, '$', errs);
    errs.slice(0, 50).forEach(bad);
    if (errs.length > 50) bad(`… và ${errs.length - 50} lỗi khác`);
    if (!errs.length) {
      if (schema.$id === 'storyboard.schema.json') checkStoryboard(j);
      else if (schema.$id === 'audio_timing.schema.json') checkTiming(j);
      else if (schema.$id === 'dna.schema.json') checkDna(j, f);
    }
    if (exitCode === 0) ok('ĐẠT');
    exitCode = Math.max(exitCode, before);
  }
}

function cmdEstimateTiming(epDir, flags) {
  if (!epDir) die('Cách dùng: estimate-timing <thư_mục_tập> [--rate 3.8] [--force] [--dry]');
  const rows = parseScript(readText(path.join(epDir, '02_script_voice.md')));
  if (!rows.length) die('Không thấy bảng kịch bản (cần bảng có cột "Thoại đọc" và các dòng | B01 | …)', 1);
  const briefP = path.join(epDir, '00_input_brief.md');
  const brief = fs.existsSync(briefP) ? frontmatter(readText(briefP)) || {} : {};
  const rate = Number(flags.rate) || Number(brief.speech_rate_sps) || DEFAULT_RATE_SPS;
  const lang = L.episodeLanguage(epDir);
  const outP = path.join(epDir, 'audio_timing.json');
  if (fs.existsSync(outP) && !flags.force && !flags.dry) {
    const cur = readJson(outP);
    if (cur.source === 'measured') die('audio_timing.json đang là số đo thật (measured) — không ghi đè bằng ước lượng. Dùng --force nếu thật sự muốn.', 1);
  }
  let t = 0;
  const blocks = [];
  const perChapter = new Map();
  for (const r of rows) {
    const syl = L.syllableCount(r.voice, lang);
    const pauses = (r.voice.match(PAUSE_RE) || []).length;
    const ends = (r.voice.replace(PAUSE_RE, '').match(/[.!?…]+/g) || []).length;
    const dur = syl / rate + pauses * PAUSE_MARK_SEC + ends * SENTENCE_PAUSE_SEC;
    const sf = Math.round(t * FPS), ef = Math.max(sf + 1, Math.round((t + dur) * FPS));
    blocks.push({ block_id: r.id, start_frame: sf, end_frame: ef, start_sec: r3(sf / FPS), end_sec: r3(ef / FPS), syllables: syl });
    perChapter.set(r.chapter || '—', (perChapter.get(r.chapter || '—') || 0) + (ef - sf));
    t += dur + BLOCK_GAP_SEC;
  }
  const total = blocks[blocks.length - 1].end_frame + Math.round(TAIL_SEC * FPS);
  const ep = path.basename(path.resolve(epDir));
  const res = {
    $schema: P.schemaRef(epDir, 'audio_timing.schema.json'),
    episode_id: ep, source: 'estimated', method: 'syllable_estimate', speech_rate_sps: rate, fps: FPS,
    generated_at: today(), voice_file: null, total_frames: total, total_duration_sec: r3(total / FPS), blocks,
  };
  out(`Ước lượng: ${blocks.length} khối · ${blocks.reduce((a, b) => a + b.syllables, 0)} âm tiết${lang !== 'vi' ? ` (${L.LANG_NAMES[lang] ?? lang})` : ''} · ${rate} âm tiết/giây → ${fmtTs(total / FPS)} (${r3(total / FPS)}s)`);
  for (const [c, f] of perChapter) out(`  · ${c}: ${r3(f / FPS)}s`);
  const target = Number(brief.target_duration_sec);
  if (target) {
    const diff = ((total / FPS - target) / target) * 100;
    out(`  Mục tiêu ${target}s → lệch ${diff >= 0 ? '+' : ''}${diff.toFixed(1)}%${Math.abs(diff) > 10 ? '  ⚠ vượt ±10%' : ''}`);
  }
  if (flags.dry) return;
  writeJson(outP, res);
  ok(`Đã ghi ${outP}`);
}

function chapterGroups(sb) {
  const g = [];
  for (const s of sb.scenes) {
    const last = g[g.length - 1];
    if (last && last.label === s.chapter) last.end = s.start_frame + s.duration_frames;
    else g.push({ label: s.chapter, start: s.start_frame, end: s.start_frame + s.duration_frames });
  }
  return g;
}

// Khớp storyboard với audio_timing.json: mỗi nhóm cảnh cùng script_ref phủ đúng
// khoảng [đầu khối này, đầu khối kế tiếp). Cảnh cuối của nhóm hấp thụ phần chênh.
// Khối không có cảnh riêng được nhập vào nhóm đứng trước. Đánh số lại S001…
function retimeStoryboard(sb, timing) {
  const errs = [];
  const order = new Map(timing.blocks.map((b, i) => [b.block_id, i]));
  const groups = [];
  for (const s of sb.scenes) {
    const g = groups[groups.length - 1];
    if (g && g.ref === s.script_ref) g.scenes.push(s);
    else groups.push({ ref: s.script_ref, scenes: [s] });
  }
  groups.forEach((g, i) => {
    if (!order.has(g.ref)) errs.push(`script_ref ${g.ref} không có trong audio_timing.json`);
    else if (i > 0 && order.has(groups[i - 1].ref) && order.get(g.ref) <= order.get(groups[i - 1].ref)) errs.push(`script_ref ${g.ref} xuất hiện sai thứ tự hoặc bị tách rời (sau ${groups[i - 1].ref})`);
  });
  if (sb.audio.total_frames < timing.total_frames) errs.push(`audio.total_frames (${sb.audio.total_frames}) < độ dài giọng đọc (${timing.total_frames})`);
  if (errs.length) return errs;
  const startOf = (ref) => timing.blocks[order.get(ref)].start_frame;
  groups.forEach((g, i) => {
    const start = i === 0 ? 0 : startOf(g.ref);
    const end = i === groups.length - 1 ? sb.audio.total_frames : startOf(groups[i + 1].ref);
    const span = end - start;
    const others = g.scenes.slice(0, -1).reduce((a, s) => a + (Number.isInteger(s.duration_frames) ? s.duration_frames : 0), 0);
    const last = span - others;
    if (last < 15) errs.push(`${g.ref}: khối dài ${span} khung nhưng các cảnh tách ra đã chiếm ${others} khung → cảnh cuối còn ${last} khung (< 15). Giảm số cảnh hoặc rút ngắn các cảnh trước.`);
    else g.scenes[g.scenes.length - 1].duration_frames = last;
  });
  if (errs.length) return errs;
  const idMap = new Map();
  let cursor = 0;
  sb.scenes.forEach((s, i) => {
    const nid = 'S' + String(i + 1).padStart(3, '0');
    if (s.scene_id !== nid) idMap.set(s.scene_id, nid);
    s.scene_id = nid;
    s.start_frame = cursor;
    s.start_sec = r3(cursor / FPS);
    s.duration_sec = r3(s.duration_frames / FPS);
    cursor += s.duration_frames;
  });
  // Đổi tên file asset theo mã cảnh mới (chỉ asset chưa tạo — status todo)
  for (const s of sb.scenes) {
    const m = s.asset?.file?.match(/^(assets\/broll\/)(S\d{3}[a-z]?)(\.\w+)$/);
    if (m && s.asset.status === 'todo' && idMap.has(m[2])) s.asset.file = m[1] + idMap.get(m[2]) + m[3];
  }
  sb.audio.voice_frames = timing.total_frames;
  sb.audio.total_duration_sec = r3(sb.audio.total_frames / FPS);
  sb.timing_source = timing.source;
  return [];
}

function cmdScaffold(epDir, flags) {
  if (!epDir) die('Cách dùng: scaffold-storyboard <thư_mục_tập> [--outro-sec 0] [--force]');
  const sbP = path.join(epDir, '03_storyboard.json');
  if (fs.existsSync(sbP) && !flags.force && !readText(sbP).includes('[VÍ DỤ]')) die('03_storyboard.json đã có nội dung thật — dùng --force nếu muốn dựng lại từ đầu (mất mọi chỉnh sửa).', 1);
  const timing = readJson(path.join(epDir, 'audio_timing.json'));
  const rows = parseScript(readText(path.join(epDir, '02_script_voice.md')));
  const brief = frontmatter(readText(path.join(epDir, '00_input_brief.md'))) || {};
  const tIds = timing.blocks.map((b) => b.block_id), sIds = rows.map((r) => r.id);
  if (tIds.join() !== sIds.join()) die(`Khối thoại trong kịch bản (${sIds.length}) và audio_timing.json (${tIds.length}) không khớp — kịch bản đã đổi sau khi đo? Đo/ước lượng lại.\n  kịch bản: ${sIds.join(' ')}\n  timing:   ${tIds.join(' ')}`, 1);
  // Kiểu phim (formats/<id>/format.json) → khổ hình, LUFS; dự án (project.json) → theme dựng
  let fj = null;
  const fid = P.formatIdOfBrief(brief);
  if (fid) { try { fj = P.loadFormat(fid); } catch (e) { warn(`${e.message} — dùng khổ mặc định theo format: ${brief.format}`); } }
  if (fj && brief.format && brief.format !== fj.storyboard_format) die(`Brief ghi format: ${brief.format} nhưng kiểu phim ${fid} là ${fj.storyboard_format} — sửa brief cho khớp`);
  const proj = P.projectOfDir(epDir);
  const pj = proj ? P.loadProject(proj.project) : {};
  const short = (fj?.storyboard_format ?? brief.format) === 'short';
  const ar = short ? '9:16' : '16:9';
  const outro = Math.round((Number(flags['outro-sec']) || 0) * FPS);
  const sb = {
    $schema: P.schemaRef(epDir, 'storyboard.schema.json'),
    schema_version: '1.0',
    episode_id: path.basename(path.resolve(epDir)),
    mode: brief.mode === 'A' ? 'A_remodel' : 'B_original',
    dna_ref: brief.dna_ref || null,
    format: short ? 'short' : 'long',
    fps: FPS,
    width: fj?.width ?? (short ? 1080 : 1920),
    height: fj?.height ?? (short ? 1920 : 1080),
    theme: pj.style?.theme || 'default', // chép theme của dự án vào tập — dự án đổi theme sau thì tập cũ vẫn giữ hình cũ
    timing_source: timing.source,
    audio: { voice_file: timing.voice_file || null, voice_frames: timing.total_frames, total_frames: timing.total_frames + outro, total_duration_sec: 0, music_file: null, lufs_target: fj?.loudness_lufs ?? -14 },
    gate: { gate: 'G3', status: 'draft', approved_by: null, approved_at: null, notes: '' },
    scenes: rows.map((r, i) => {
      const sid = 'S' + String(i + 1).padStart(3, '0');
      const isLast = i === rows.length - 1;
      const ost = ['', '—', '-'].includes(r.onscreen.trim()) ? null : r.onscreen.trim();
      return {
        scene_id: sid, chapter: r.chapter || 'Nội dung', script_ref: r.id,
        start_frame: 0, duration_frames: 0, start_sec: 0, duration_sec: 0,
        template_type: i === 0 ? 'hook_title' : isLast ? 'outro_cta' : 'broll_fullscreen',
        template_props: {},
        voice_text: r.voice.replace(PAUSE_RE, ' ').replace(/\s+/g, ' ').trim(),
        on_screen_text: ost,
        visual_asset_prompt: null,
        asset: { kind: isLast ? 'text_only' : 'ai_image', generator: isLast ? 'none' : 'nano_banana_2', file: isLast ? null : `assets/broll/${sid}.png`, status: 'todo', negative_prompt: null, aspect_ratio: ar, source_license: null },
        camera_motion: 'slow_zoom_in', sfx_cue: null, transition_in: 'cut',
        notes: `Gợi ý hình ảnh (kịch bản): ${r.visual}`,
      };
    }),
  };
  const errs = retimeStoryboard(sb, timing);
  if (errs.length) { errs.forEach(bad); return; }
  writeJson(sbP, sb);
  ok(`Đã dựng khung ${sb.scenes.length} cảnh (1 cảnh/khối) · ${fmtTs(sb.audio.total_frames / FPS)} · timing ${timing.source} → ${sbP}`);
  out('  Tiếp theo: tách cảnh, chọn template, viết prompt (skill 04) rồi chạy: studio.mjs retime ' + sbP);
}

function cmdRetime(file) {
  if (!file) die('Cách dùng: retime <03_storyboard.json>   (đọc audio_timing.json cùng thư mục)');
  const sb = readJson(file);
  if (sb.gate?.status === 'approved') die('Storyboard đã duyệt (G3) — trả về "review" trước khi sửa.', 1);
  const timing = readJson(path.join(path.dirname(file), 'audio_timing.json'));
  const errs = retimeStoryboard(sb, timing);
  if (errs.length) { errs.forEach(bad); out('→ Không ghi gì.'); return; }
  writeJson(file, sb);
  ok(`Đã khớp ${sb.scenes.length} cảnh với audio_timing.json (${timing.source}) · tổng ${sb.audio.total_frames} khung = ${fmtTs(sb.audio.total_frames / FPS)}`);
}

function cmdChapters(file, flags) {
  if (!file) die('Cách dùng: chapters <03_storyboard.json> [--json]');
  const sb = readJson(file);
  if (sb.format === 'short') {
    process.stderr.write('ⓘ Shorts không hiển thị chapters trên YouTube — không cần tính (chỉ áp dụng cho video dài)\n');
    if (flags.json) out('[]');
    return;
  }
  const g = chapterGroups(sb);
  // Gộp chương < 10 giây (tính theo mốc đã làm tròn xuống giây) vào chương liền trước
  for (let i = 0; i < g.length; i++) {
    const startS = Math.floor(g[i].start / FPS);
    const endS = i + 1 < g.length ? Math.floor(g[i + 1].start / FPS) : Math.floor(g[i].end / FPS);
    if (endS - startS < 10 && g.length > 1) {
      const into = i === 0 ? 1 : i - 1;
      process.stderr.write(`⚠ Chương "${g[i].label}" chỉ ${endS - startS}s → gộp vào "${g[into].label}"\n`);
      if (i === 0) { g[1].start = g[0].start; g.splice(0, 1); } else { g[i - 1].end = g[i].end; g.splice(i, 1); }
      i = -1;
    }
  }
  if (g.length < 3) { process.stderr.write(`✗ Chỉ có ${g.length} chương sau khi gộp — YouTube cần ≥ 3 chương, mỗi chương ≥ 10s\n`); exitCode = 1; }
  if (sb.timing_source === 'estimated') process.stderr.write('⚠ Mốc giờ dựa trên timing ƯỚC LƯỢNG — tính lại sau khi có âm thanh thật\n');
  const list = g.map((c) => ({ ts: fmtTs(c.start / FPS), start_sec: Math.floor(c.start / FPS), label: c.label }));
  if (flags.json) out(JSON.stringify(list, null, 2));
  else list.forEach((c) => out(`${c.ts} ${c.label}`));
}

// Tiếng Anh: từ không phải âm tiết → tìm chuỗi TỪ liên tiếp trùng transcript dài nhất ở mỗi vị trí,
// báo khi tổng âm tiết của chuỗi đó ≥ n (giữ đúng luật lõi "≥ 8 âm tiết", không nới thành 8 từ)
function overlapRunsByWeight(tok, refTok, n, weight) {
  const M = refTok.length;
  const best = new Array(tok.length).fill(0);
  let next = new Uint32Array(M + 1);
  for (let i = tok.length - 1; i >= 0; i--) {
    const cur = new Uint32Array(M + 1);
    for (let j = M - 1; j >= 0; j--) if (tok[i] === refTok[j]) { cur[j] = next[j + 1] + 1; if (cur[j] > best[i]) best[i] = cur[j]; }
    next = cur;
  }
  const runs = [];
  for (let s = 0; s < tok.length;) {
    const len = best[s];
    const syl = len ? tok.slice(s, s + len).reduce((a, x) => a + weight(x), 0) : 0;
    if (len && syl >= n) { runs.push({ s, len, syl }); s += len; } else s++;
  }
  return runs;
}

function cmdOverlap(scriptP, refP, flags) {
  if (!scriptP || !refP) die('Cách dùng: overlap <kịch_bản.md|file_bất_kỳ> <transcript_video_mẫu> [--n 8] [--lang vi|en]');
  const n = Number(flags.n) || 8;
  // Ngôn ngữ: --lang → tập chứa kịch bản (brief / project.json) → vi
  const lang = typeof flags.lang === 'string' ? flags.lang.slice(0, 2).toLowerCase() : L.episodeLanguage(path.dirname(path.resolve(scriptP)));
  if (lang !== 'vi') return cmdOverlapWeighted(scriptP, refP, n, lang);
  const speechTokens = (s) => L.speechTokens(s, 'vi');
  const ref = readText(refP)
    .split('\n')
    .filter((l) => !/^\s*\d+\s*$/.test(l) && !/-->/.test(l) && !/^WEBVTT/.test(l))
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[?\b\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?\]?/g, ' ');
  const refTok = speechTokens(ref);
  const grams = new Set();
  for (let i = 0; i + n <= refTok.length; i++) grams.add(refTok.slice(i, i + n).join(' '));
  const srcText = readText(scriptP);
  const rows = parseScript(srcText);
  const units = rows.length ? rows.map((r) => ({ id: r.id, text: r.voice })) : [{ id: path.basename(scriptP), text: srcText }];
  let hits = 0;
  for (const u of units) {
    const tok = speechTokens(u.text);
    let i = 0;
    while (i + n <= tok.length) {
      if (grams.has(tok.slice(i, i + n).join(' '))) {
        let j = i;
        while (j + 1 + n <= tok.length && grams.has(tok.slice(j + 1, j + 1 + n).join(' '))) j++;
        hits++;
        bad(`${u.id}: trùng ${j - i + n} âm tiết liên tiếp với video mẫu → "${tok.slice(i, j + n).join(' ')}"`);
        i = j + n;
      } else i++;
    }
  }
  if (!hits) ok(`Không có chuỗi ≥ ${n} âm tiết trùng transcript (${units.length} đoạn, ${refTok.length} âm tiết tham chiếu)`);
  else out(`→ ${hits} đoạn trùng. Viết lại bằng lời của mình rồi kiểm lại.`);
}

function overlapRefText(refP) {
  return readText(refP)
    .split('\n')
    .filter((l) => !/^\s*\d+\s*$/.test(l) && !/-->/.test(l) && !/^WEBVTT/.test(l))
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[?\b\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?\]?/g, ' ');
}

function cmdOverlapWeighted(scriptP, refP, n, lang) {
  const refTok = L.speechTokens(overlapRefText(refP), lang);
  const srcText = readText(scriptP);
  const rows = parseScript(srcText);
  const units = rows.length ? rows.map((r) => ({ id: r.id, text: r.voice })) : [{ id: path.basename(scriptP), text: srcText }];
  let hits = 0;
  for (const u of units) {
    const tok = L.speechTokens(u.text, lang);
    for (const r of overlapRunsByWeight(tok, refTok, n, (x) => L.wordSyllables(x, lang))) {
      hits++;
      bad(`${u.id}: trùng ${r.syl} âm tiết (${r.len} từ) liên tiếp với video mẫu → "${tok.slice(r.s, r.s + r.len).join(' ')}"`);
    }
  }
  const name = L.LANG_NAMES[lang] ?? lang;
  if (!hits) ok(`Không có chuỗi ≥ ${n} âm tiết trùng transcript (${name}; ${units.length} đoạn, ${refTok.length} từ tham chiếu)`);
  else out(`→ ${hits} đoạn trùng. Viết lại bằng lời của mình rồi kiểm lại.`);
}

// Đếm âm tiết một câu / một kịch bản theo ngôn ngữ (giúp biên kịch giữ ngân sách lời); --selftest so bản Node với bản Python
function cmdSyllables(arg, flags) {
  if (flags.selftest) {
    const js = L.SELFTEST.map((s) => [L.syllableCount(s, 'en'), L.syllableCount(s, 'vi')]);
    const uvDirs = [path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages', 'astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe'), path.join(process.env.USERPROFILE ?? '', '.local', 'bin')];
    const env = { ...process.env, PATH: [process.env.PATH ?? '', ...uvDirs].join(path.delimiter) };
    const r = spawnSync('uv', ['run', '--quiet', path.join(P.ROOT, 'pipelines', 'speech_lang.py'), '--selftest'], { encoding: 'utf8', env });
    let py = null;
    try { py = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { /* không chạy được Python */ }
    L.SELFTEST.forEach((s, i) => out(`  ${py ? (JSON.stringify(py[i]) === JSON.stringify(js[i]) ? '✓' : '✗') : '·'} en ${js[i][0]} · vi ${js[i][1]}${py && JSON.stringify(py[i]) !== JSON.stringify(js[i]) ? `  (Python: en ${py[i][0]} · vi ${py[i][1]})` : ''} — ${s.slice(0, 60)}…`));
    if (!py) { warn(`Không chạy được bản Python (uv run pipelines/speech_lang.py --selftest) — chỉ in kết quả bản Node`); return; }
    if (py.length !== js.length || py.some((x, i) => JSON.stringify(x) !== JSON.stringify(js[i]))) bad('Bản Node (_workflows/lib/lang.mjs) và bản Python (pipelines/speech_lang.py) đếm khác nhau — sửa cho khớp');
    else ok('Bản Node và bản Python đếm khớp nhau');
    return;
  }
  if (!arg) die('Cách dùng: syllables "<câu>" [--lang vi|en] · syllables <tập> (đếm từng khối kịch bản) · syllables --selftest');
  let epDir = null;
  try { epDir = P.resolveEpisode(arg).dir; } catch { epDir = null; }
  if (epDir) {
    const lang = typeof flags.lang === 'string' ? flags.lang : L.episodeLanguage(epDir);
    const rows = parseScript(readText(path.join(epDir, '02_script_voice.md')));
    let total = 0;
    for (const r of rows) { const s = L.syllableCount(r.voice, lang); total += s; out(`  ${r.id}  ${String(s).padStart(3)}  ${r.voice.slice(0, 70)}${r.voice.length > 70 ? '…' : ''}`); }
    out(`Tổng: ${total} âm tiết (${L.LANG_NAMES[lang] ?? lang}, ${rows.length} khối)`);
    return;
  }
  const lang = typeof flags.lang === 'string' ? flags.lang : 'vi';
  out(String(L.syllableCount(arg, lang)));
}

function cmdExportPrompts(file, flags) {
  if (!file) die('Cách dùng: export-prompts <03_storyboard.json> [--out 03_broll_prompts.md]');
  const sb = readJson(file);
  const outP = flags.out || path.join(path.dirname(file), '03_broll_prompts.md');
  const byFile = new Map();
  for (const s of sb.scenes) {
    if (s.asset.kind === 'text_only') continue;
    const key = s.asset.file || `(${s.scene_id})`;
    if (!byFile.has(key)) byFile.set(key, { first: s, scenes: [] });
    byFile.get(key).scenes.push(s);
  }
  const counts = {};
  for (const { first } of byFile.values()) counts[first.asset.kind] = (counts[first.asset.kind] || 0) + 1;
  const L = [];
  L.push(`# Prompt B-roll — ${sb.episode_id}`);
  L.push('');
  L.push(`> **File xuất tự động** từ \`03_storyboard.json\` bằng \`studio.mjs export-prompts\` — không sửa tay. Muốn đổi prompt: sửa storyboard rồi xuất lại.`);
  L.push(`> Storyboard: gate **${sb.gate.status}** · timing ${sb.timing_source} · ${sb.width}×${sb.height}`);
  L.push('');
  L.push(`Tổng ${byFile.size} asset cần chuẩn bị: ${Object.entries(counts).map(([k, v]) => `${k} ×${v}`).join(' · ')}`);
  L.push('');
  if (sb.gate.status !== 'approved') { L.push('> ⚠ **Chưa qua chốt G3** — chưa tạo ảnh/video (tốn credit) cho tới khi chủ kênh duyệt storyboard.'); L.push(''); }
  for (const [key, { first: s, scenes }] of byFile) {
    const a = s.asset;
    const span = scenes.map((x) => `${x.scene_id} (${fmtTs(x.start_sec)}, ${x.duration_sec}s)`).join(', ');
    L.push(`## ${scenes.map((x) => x.scene_id).join(' + ')} · ${a.kind} · ${a.generator} · ${a.aspect_ratio}`);
    L.push('');
    L.push(`- **Cảnh:** ${span}`);
    L.push(`- **File đích:** \`${a.file || '(chưa đặt)'}\` · **Trạng thái:** ${a.status}`);
    L.push(`- **Chuyển động trong dựng:** ${s.camera_motion} · **Chữ trên hình (thêm trong Remotion):** ${s.on_screen_text || '—'}`);
    L.push(`- **Lời đọc lúc này:** ${s.voice_text || '—'}`);
    if (a.source_license) L.push(`- **Giấy phép:** ${a.source_license}`);
    L.push('');
    L.push('```text');
    L.push(s.visual_asset_prompt || '');
    L.push('```');
    if (a.negative_prompt) { L.push(''); L.push(`Negative: \`${a.negative_prompt}\``); }
    // clip Veo/Flow: ảnh khung đầu (Claude vẽ sau G3) — chủ kênh dùng làm khung đầu clip; chưa có clip thì bản dựng dùng ảnh này
    const tp = s.template_props || {};
    if (tp.still_file) {
      L.push('');
      L.push(`**Khung đầu (ảnh):** \`${tp.still_file}\` — vẽ trước, dùng làm khung đầu của clip; chưa có clip thì bản dựng dùng ảnh này.`);
      if (tp.still_prompt) { L.push(''); L.push('```text'); L.push(tp.still_prompt); L.push('```'); }
    }
    L.push('');
  }
  // anim_scene: ảnh nhân vật / đồ vật tách lớp (vẽ theo tờ tư thế trên nền một màu rồi tách bằng pipelines/cutout.py)
  const cast = new Map();
  for (const s of sb.scenes) {
    if (s.template_type !== 'anim_scene') continue;
    for (const l of Array.isArray(s.template_props?.layers) ? s.template_props.layers : []) {
      for (const p of [l?.file, l?.file_talk]) {
        if (typeof p !== 'string' || !p) continue;
        if (!cast.has(p)) cast.set(p, []);
        if (!cast.get(p).includes(s.scene_id)) cast.get(p).push(s.scene_id);
      }
    }
  }
  if (cast.size) {
    const castDoc = path.join(path.dirname(file), '03_cast_prompts.md');
    L.push(`## Nhân vật & đồ vật tách lớp (anim_scene) — ${cast.size} ảnh`);
    L.push('');
    L.push(fs.existsSync(castDoc)
      ? '> Prompt các tờ tư thế (vẽ trên nền một màu rồi tách bằng `pipelines/cutout.py`): xem `03_cast_prompts.md`.'
      : '> ⚠ Chưa có `03_cast_prompts.md` (prompt các tờ tư thế).');
    L.push('');
    L.push('| Ảnh | Dùng ở cảnh |');
    L.push('|---|---|');
    for (const [p, ids] of [...cast].sort((x, y) => x[0].localeCompare(y[0]))) L.push(`| \`${p}\` | ${ids.join(', ')} |`);
    L.push('');
  }
  fs.writeFileSync(outP, L.join('\n'), 'utf8');
  ok(`Đã xuất ${byFile.size} prompt${cast.size ? ` + ${cast.size} ảnh tách lớp` : ''} → ${outP}`);
}

function cmdMergePrompts(file, patchP) {
  if (!file || !patchP) die('Cách dùng: merge-prompts <03_storyboard.json> <03_prompt_patch.json>');
  const sb = readJson(file);
  const patch = readJson(patchP);
  const ALLOWED = new Set(['visual_asset_prompt', 'negative_prompt', 'generator']);
  const GEN = ['nano_banana_2', 'veo', 'flow', 'none', 'other'];
  if (sb.gate.status === 'approved') die('Storyboard đã được duyệt (G3) — trả về "review" trước khi sửa prompt.', 1);
  if (patch.episode_id !== sb.episode_id) bad(`patch.episode_id "${patch.episode_id}" ≠ storyboard "${sb.episode_id}"`);
  if (!typeOk(patch.scenes, 'object')) die('patch.scenes phải là object { "S001": { … } }', 1);
  const map = new Map(sb.scenes.map((s) => [s.scene_id, s]));
  for (const [sid, f] of Object.entries(patch.scenes)) {
    if (!map.has(sid)) bad(`${sid}: không có trong storyboard`);
    for (const k of Object.keys(f)) if (!ALLOWED.has(k)) bad(`${sid}: không được sửa trường "${k}" (chỉ: ${[...ALLOWED].join(', ')})`);
    if ('visual_asset_prompt' in f && !(typeof f.visual_asset_prompt === 'string' && f.visual_asset_prompt.trim())) bad(`${sid}: visual_asset_prompt rỗng`);
    if ('generator' in f && !GEN.includes(f.generator)) bad(`${sid}: generator "${f.generator}" không hợp lệ`);
  }
  if (exitCode) { out('→ Không ghi gì. Sửa patch rồi chạy lại.'); return; }
  let n = 0;
  for (const [sid, f] of Object.entries(patch.scenes)) {
    const s = map.get(sid);
    if ('visual_asset_prompt' in f) s.visual_asset_prompt = f.visual_asset_prompt.trim();
    if ('negative_prompt' in f) s.asset.negative_prompt = f.negative_prompt;
    if ('generator' in f) s.asset.generator = f.generator;
    n++;
  }
  const schemaP = path.resolve(path.dirname(file), sb.$schema);
  const schema = readJson(schemaP);
  const errs = [];
  validateSchema(sb, schema, schema, '$', errs);
  if (errs.length) { errs.forEach(bad); out('→ Kết quả gộp không đạt schema — không ghi.'); return; }
  writeJson(file, sb);
  ok(`Đã gộp prompt của ${n} cảnh vào ${file}`);
}

function cmdSeoCheck(file, flags) {
  if (!file) die('Cách dùng: seo-check <04_youtube_seo.md> [--storyboard 03_storyboard.json] [--brief 00_input_brief.md]');
  const md = readText(file);
  const dir = path.dirname(file);
  const briefP = flags.brief || path.join(dir, '00_input_brief.md');
  const sbP = flags.storyboard || path.join(dir, '03_storyboard.json');
  const brief = fs.existsSync(briefP) ? frontmatter(readText(briefP)) || {} : {};
  const kw = brief.main_keyword ? norm(brief.main_keyword) : null;
  const blocks = [...md.matchAll(/```(yt-[a-z-]+)[^\n]*\n([\s\S]*?)```/g)].map((m) => ({ kind: m[1], body: m[2].replace(/\n$/, '') }));
  const of = (k) => blocks.filter((b) => b.kind === k);
  if (/\[ĐIỀN/.test(blocks.map((b) => b.body).join('\n'))) bad('Còn ô [ĐIỀN…] chưa điền trong các khối yt-*');

  out('▶ Tiêu đề');
  const titles = of('yt-title');
  if (titles.length < 3) bad(`Cần 3 phương án tiêu đề (khối \`\`\`yt-title), đang có ${titles.length}`);
  titles.forEach((b, i) => {
    const t = b.body.trim(), L = clen(t);
    if (!L) bad(`Tiêu đề ${i + 1} rỗng`);
    else if (L > 100) bad(`Tiêu đề ${i + 1}: ${L}/100 ký tự — vượt giới hạn YouTube`);
    else if (L > 60) warn(`Tiêu đề ${i + 1}: ${L} ký tự (> 60, có thể bị cắt trên di động)`);
    else ok(`Tiêu đề ${i + 1}: ${L} ký tự`);
    if (kw && L) {
      const pos = norm(t).indexOf(kw);
      if (pos < 0) warn(`Tiêu đề ${i + 1}: không chứa từ khóa chính "${brief.main_keyword}"`);
      else if (pos > clen(t) / 2) warn(`Tiêu đề ${i + 1}: từ khóa chính nằm ở nửa sau`);
    }
  });

  out('▶ Mô tả');
  const descs = of('yt-description');
  if (descs.length !== 1) bad(`Cần đúng 1 khối \`\`\`yt-description, đang có ${descs.length}`);
  let chaptersInDesc = [];
  if (descs[0]) {
    const d = descs[0].body, L = clen(d);
    if (L > 5000) bad(`Mô tả ${L}/5000 ký tự`); else ok(`Mô tả ${L}/5000 ký tự`);
    const head = [...d.normalize('NFC')].slice(0, 150).join('');
    if (kw && !norm(head).includes(kw)) warn(`150 ký tự đầu không chứa từ khóa chính "${brief.main_keyword}"`);
    for (const line of d.split('\n')) {
      const m = line.match(/^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+\S/);
      if (m) chaptersInDesc.push((Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]));
    }
    if (brief.format === 'short') {
      if (chaptersInDesc.length) warn('Shorts không hiển thị chapters — có thể bỏ các mốc giờ khỏi mô tả');
      else ok('Shorts: không cần chapters');
      chaptersInDesc = [];
    } else if (!chaptersInDesc.length) bad('Mô tả chưa có chapters');
    else {
      const chErr = [];
      if (chaptersInDesc[0] !== 0) chErr.push('Chapter đầu tiên phải là 00:00');
      if (chaptersInDesc.length < 3) chErr.push(`Cần ≥ 3 chapters, đang có ${chaptersInDesc.length}`);
      for (let i = 1; i < chaptersInDesc.length; i++) {
        const gap = chaptersInDesc[i] - chaptersInDesc[i - 1];
        if (gap < 10) chErr.push(`Chapter ${fmtTs(chaptersInDesc[i - 1])} chỉ dài ${gap}s (< 10s) hoặc sai thứ tự`);
      }
      chErr.forEach(bad);
      if (!chErr.length) ok(`${chaptersInDesc.length} chapters hợp lệ`);
    }
    const tags = d.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || [];
    if (tags.length > 60) bad(`${tags.length} hashtag (> 60 → YouTube bỏ qua toàn bộ)`);
    else if (tags.length > 15) warn(`${tags.length} hashtag — nên 3–5`);
    else if (!tags.length) warn('Không có hashtag nào');
    else ok(`${tags.length} hashtag · 3 cái đầu: ${tags.slice(0, 3).map((x) => x.trim()).join(' ')}`);
  }
  if (fs.existsSync(sbP) && chaptersInDesc.length) {
    const sb = readJson(sbP);
    const auto = chapterGroups(sb).map((c) => Math.floor(c.start / FPS));
    const missing = chaptersInDesc.filter((s) => !auto.includes(s));
    if (missing.length) warn(`Mốc chapters không khớp ranh giới chương của storyboard: ${missing.map(fmtTs).join(', ')} — dùng đúng kết quả \`studio.mjs chapters\``);
  }

  out('▶ Tags');
  const tb = of('yt-tags');
  if (tb.length !== 1) bad(`Cần đúng 1 khối \`\`\`yt-tags, đang có ${tb.length}`);
  else {
    const tags = tb[0].body.split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
    const total = tags.reduce((a, t) => a + clen(t) + (/\s/.test(t) ? 2 : 0), 0) + Math.max(0, tags.length - 1);
    if (total > 500) bad(`Tags ${total}/500 ký tự (tính cả dấu phẩy và ngoặc kép cho tag có dấu cách)`);
    else ok(`${tags.length} tag · ${total}/500 ký tự`);
  }

  out('▶ Chữ trên thumbnail');
  const th = of('yt-thumb-text');
  if (th.length < 3) warn(`Nên có 3 phương án chữ thumbnail (khối \`\`\`yt-thumb-text), đang có ${th.length}`);
  th.forEach((b, i) => {
    const w = b.body.trim().split(/\s+/).filter(Boolean).length;
    if (w > 5) bad(`Thumbnail ${i + 1}: ${w} từ (> 5)`); else ok(`Thumbnail ${i + 1}: ${w} từ — "${b.body.trim()}"`);
  });
  out(exitCode ? '→ CHƯA ĐẠT' : '→ ĐẠT');
}

function gateOf(epDir, g) {
  const f = GATE_FILES[g];
  if (!f) return { file: '(STATUS.md)', status: '—' };
  const p = path.join(epDir, f);
  if (!fs.existsSync(p)) return { file: f, status: 'missing' };
  if (f.endsWith('.json')) {
    const j = readJson(p);
    return { file: f, status: j.gate?.status ?? 'unknown', by: j.gate?.approved_by, at: j.gate?.approved_at };
  }
  const fm = frontmatter(readText(p)) || {};
  return { file: f, status: fm.gate_status ?? 'unknown', by: fm.approved_by, at: fm.approved_at };
}

function cmdGate(epDir, flags) {
  if (!epDir) die('Cách dùng: gate <thư_mục_tập> [--require G1,G2]');
  if (!fs.existsSync(epDir)) die(`Không có thư mục tập: ${epDir}`);
  for (const g of Object.keys(GATE_FILES)) {
    const s = gateOf(epDir, g);
    const icon = s.status === 'approved' ? '✅' : s.status === 'review' ? '👀' : s.status === 'changes_requested' ? '↩️' : s.status === 'missing' ? '·' : '⏳';
    out(`${icon} ${g}  ${s.status.padEnd(18)} ${s.file}${s.by ? `  — ${s.by} ${s.at || ''}` : ''}`);
  }
  if (flags.require) {
    const need = String(flags.require).split(',').map((x) => x.trim().toUpperCase());
    // Chế độ đơn giản (STUDIO_RULES.md mục 4.1): chốt đã nộp (review) mà chủ kênh đã ủy quyền trước trong
    // autopilot.json thì coi là đạt — sẽ được chủ kênh duyệt gộp ở bước sau. Không áp cho chốt trả về / chưa có.
    const consented = [];
    const missing = need.filter((g) => {
      const s = gateOf(epDir, g);
      if (s.status === 'approved') return false;
      const c = s.status === 'review' ? consentFor(path.resolve(P.ROOT, epDir), g) : null;
      if (c) { consented.push(`${g} (chủ kênh ủy quyền trước ${c.at} — ${c.id})`); return false; }
      return true;
    });
    if (missing.length) { out(`✗ Chốt chưa duyệt: ${missing.join(', ')}`); process.exit(3); }
    for (const c of consented) out(`✓ Ủy quyền trước: ${c}`);
    out(`✓ Đạt: ${need.join(', ')}`);
  }
}

function cmdAssets(epDir, flags) {
  if (!epDir) die('Cách dùng: assets <tập> [--json]');
  const r = assetCheck(path.resolve(P.ROOT, epDir));
  if (!r.storyboard) die('Chưa có 03_storyboard.json');
  if (flags.json) { out(JSON.stringify({ need: r.need, missing: r.missing }, null, 2)); return; }
  out(`Asset storyboard cần: ${r.need.length} · có: ${r.need.length - r.missing.length} · thiếu: ${r.missing.length}`);
  for (const m of r.missing) out(`  ✗ ${m}`);
  if (r.missing.length) process.exitCode = 1; else out('✓ Đủ asset');
}

// ------------------------------------------------------ dự án & đường dẫn ---
// <tập> ở mọi lệnh = mã tập (vd ep10_tran_thu_do) HOẶC đường dẫn thư mục tập.
function epDirArg(arg) {
  if (!arg) return arg; // để lệnh tự in cách dùng
  try { return P.rel(P.resolveEpisode(arg).dir); } catch (e) { die(e.message); }
}
function epFileArg(arg, name) {
  if (!arg) return arg;
  try { return P.rel(P.resolveEpisodeFile(arg, name)); } catch (e) { die(e.message); }
}

function cmdWhere(arg, flags) {
  if (!arg) die('Cách dùng: where <mã_tập> [--project]');
  let hit;
  try { hit = P.resolveEpisode(arg); } catch (e) { die(e.message); }
  if (flags.project) {
    if (!hit.project) die(`${arg} không nằm trong projects/<dự_án>/episodes/`);
    out(P.rel(P.projectDir(hit.project)));
  } else out(P.rel(hit.dir));
}

// Frontmatter brief: đổi giá trị một khóa (giữ chú thích sau "#"), hoặc chèn dòng mới sau một khóa
const fmVal = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' || /^[\p{L}\p{N}_./:-]+$/u.test(String(v)) ? String(v) : JSON.stringify(String(v)));
function fmSet(text, key, value) {
  const re = new RegExp(`^(${key}:[ \\t]*)([^#\\n]*?)([ \\t]*#.*)?$`, 'm');
  if (!re.test(text)) return text;
  return text.replace(re, (_, k, old, c) => {
    const v = fmVal(value);
    if (!c) return k + v;
    const width = old.length + (c.length - c.trimStart().length); // giữ cột chú thích như khuôn
    return k + v + ' '.repeat(Math.max(1, width - v.length)) + c.trimStart();
  });
}
function fmInsertAfter(text, afterKey, line) {
  const re = new RegExp(`^${afterKey}:.*$`, 'm');
  return re.test(text) ? text.replace(re, (m) => m + '\n' + line) : text;
}

// Điền sẵn brief từ hồ sơ dự án + kiểu phim (chủ kênh vẫn sửa được)
function prefillBrief(t, project, pj, formatId, fj) {
  t = fmSet(t, 'format', fj.storyboard_format);
  t = /^format_id:/m.test(t) ? fmSet(t, 'format_id', formatId) : fmInsertAfter(t, 'format', `format_id: ${formatId}`);
  // Ngôn ngữ lời thoại theo hồ sơ kênh (công cụ lồng tiếng, đếm âm tiết, phụ đề, skill 03/06 đọc khóa này)
  const lang = L.projectLanguage(project);
  t = /^language:/m.test(t) ? fmSet(t, 'language', lang) : fmInsertAfter(t, 'format_id', `language: ${lang}`);
  if (fj.duration_sec?.default) t = fmSet(t, 'target_duration_sec', fj.duration_sec.default);
  if (pj.dna_default) t = fmSet(t, 'dna_ref', pj.dna_default);
  if (pj.characters?.length) t = fmInsertAfter(t, 'dna_ref', `char_ref: projects/${project}/${pj.characters[0]}`);
  const v = pj.voice ?? {};
  if (v.mode) t = fmSet(t, 'voice', v.mode);
  if (v.mode === 'tts') {
    const lines = [['tts_provider', v.provider], ['tts_voice_id', v.voice_id], ['tts_voice_name', v.voice_name], ['tts_model', v.model]]
      .filter(([, x]) => x).map(([k, x]) => `${k}: ${fmVal(x)}`);
    // Kênh nhiều vai: dàn giọng cố định của kênh → tts_voices (vai riêng của tập: skill 03 ghi ở frontmatter kịch bản)
    if (v.cast_voices) lines.push(`tts_voices: ${JSON.stringify(String(v.cast_voices))}`);
    if (lines.length) t = fmInsertAfter(t, 'voice', lines.join('\n'));
  }
  if (v.speech_rate_sps) t = fmSet(t, 'speech_rate_sps', v.speech_rate_sps);
  return t;
}

// Tạo tập: chép khuôn _workflows/templates/episode → projects/<dự_án>/episodes/<ep_id>
function cmdNewEp(epId, flags) {
  if (!epId) die('Cách dùng: new-ep <ep_id> [--project <mã_dự_án>] [--format <kiểu_phim>] [--dry]');
  if (!P.EP_ID_RE.test(epId)) die(`Mã tập "${epId}" sai mẫu ^ep[0-9]{2,3}_[a-z0-9_]+$ (chữ thường, không dấu, gạch dưới — vd ep10_tran_thu_do)`);
  const project = flags.project || P.currentProject();
  if (!project) die('Có nhiều dự án mà chưa chọn — ghi --project <mã> hoặc chạy: studio.mjs project <mã>');
  let pdir;
  try { pdir = P.projectDir(project); } catch (e) { die(e.message); }
  const pj = P.loadProject(project);
  if (pj.gate?.status !== 'approved') die(`Dự án ${project} chưa duyệt P0 (hồ sơ dự án, đang: ${pj.gate?.status ?? 'chưa có project.json'}) — chủ kênh duyệt: /approve ${project} P0`, 3);
  if (pj.status === 'archived') die(`Dự án ${project} đã lưu trữ (status: archived) — không tạo tập mới`);
  const dup = P.listEpisodes().find((e) => e.id === epId);
  if (dup) die(`Mã tập ${epId} đã có ở dự án ${dup.project}: ${P.rel(dup.dir)}`);
  const num = epId.match(/^ep(\d+)_/)[1];
  const sameNum = P.listEpisodes(project).filter((e) => e.id.startsWith(`ep${num}_`));
  if (sameNum.length) warn(`Số ep${num} đã được dùng trong ${project}: ${sameNum.map((e) => e.id).join(', ')}`);
  const fmts = pj.formats ?? [];
  const formatId = flags.format || fmts[0];
  if (!formatId) die(`Dự án ${project} chưa khai báo kiểu phim (project.json → formats)`);
  if (!fmts.includes(formatId)) die(`Kiểu phim "${formatId}" không thuộc dự án ${project} — dự án làm: ${fmts.join(', ')} (thêm vào project.json → formats nếu muốn)`);
  let fj;
  try { fj = P.loadFormat(formatId); } catch (e) { die(e.message); }
  if (fj.status === 'deprecated') die(`Kiểu phim ${formatId} đã ngừng dùng (status: deprecated)`);
  const tpl = path.join(P.ROOT, '_workflows', 'templates', 'episode');
  const dest = path.join(pdir, 'episodes', epId);
  if (flags.dry) { out(`(thử) sẽ tạo ${P.rel(dest)} từ ${P.rel(tpl)} · kiểu phim ${formatId} (${fj.name}, ${fj.aspect_ratio})`); return; }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(tpl, dest, { recursive: true });
  for (const d of ['assets/voice', 'assets/broll', 'assets/sfx', 'assets/music', 'assets/thumbnails', 'raw_ref', 'renders']) fs.mkdirSync(path.join(dest, d), { recursive: true });
  const schemaRel = path.relative(dest, path.join(P.ROOT, '_workflows', 'schemas')).split(path.sep).join('/');
  for (const f of fs.readdirSync(dest).filter((x) => /\.(md|json)$/.test(x))) {
    const p = path.join(dest, f);
    let t = fs.readFileSync(p, 'utf8').replaceAll('ep00_template', epId).replaceAll('{{CREATED}}', today());
    t = t.replace(/"\$schema":\s*"[^"]*\/schemas\//, `"$schema": "${schemaRel}/`);
    if (f === '00_input_brief.md') t = prefillBrief(t, project, pj, formatId, fj);
    if (f === '03_storyboard.json') {
      const sb = JSON.parse(t);
      Object.assign(sb, { format: fj.storyboard_format, width: fj.width, height: fj.height, theme: pj.style?.theme || 'default' });
      t = JSON.stringify(sb, null, 2) + '\n';
    }
    fs.writeFileSync(p, t, 'utf8');
  }
  const left = fs.readdirSync(dest).filter((x) => /\.(md|json)$/.test(x)).filter((x) => /ep00_template|\{\{CREATED\}\}/.test(fs.readFileSync(path.join(dest, x), 'utf8')));
  if (left.length) bad(`còn sót chỗ giữ chỗ trong: ${left.join(', ')}`);
  ok(`Đã tạo ${P.rel(dest)} (dự án ${project}${pj.name ? ' — ' + pj.name : ''} · kiểu phim ${formatId})`);
  out(`  Brief đã điền sẵn từ project.json + formats/${formatId}/format.json · luật riêng: ${pj.rules_file ? P.rel(path.join(pdir, pj.rules_file)) : '(dự án không có)'}, formats/${formatId}/${fj.rules_file}`);
  out(`  STATUS của dự án: ${P.rel(P.statusFile(project))}`);
}

function cmdProjects() {
  const cur = P.currentProject();
  const ids = P.listProjects();
  if (!ids.length) { out('Chưa có dự án nào trong projects/ — tạo bằng /new-project'); return; }
  for (const id of ids) {
    const pj = P.loadProject(id);
    const n = P.listEpisodes(id).length;
    out(`${id === cur ? '▶' : ' '} ${id.padEnd(24)} ${String(pj.name ?? '').padEnd(24)} ${n} tập · ${(pj.formats ?? []).join(', ') || '—'}`);
  }
  out(cur ? `Dự án đang chọn: ${cur}` : 'Chưa chọn dự án — chạy: studio.mjs project <mã_dự_án>');
}

// ------------------------------------------------------------- vai trò AI ---
// Dự án của lệnh: --project, hoặc dự án chứa --ep, hoặc dự án đang chọn (có thể null = chỉ xem mặc định của xưởng)
function projectFromFlags(flags) {
  if (flags.project && flags.project !== true) { try { P.projectDir(flags.project); } catch (e) { die(e.message); } return flags.project; }
  if (flags.ep && flags.ep !== true) { try { return P.resolveEpisode(flags.ep).project; } catch (e) { die(e.message); } }
  return P.currentProject();
}
const connLabel = (c) => (c ? `${c.id}${c.model ? ` (${c.model})` : ''}` : '—');

function cmdRoles(flags) {
  const project = projectFromFlags(flags);
  if (flags.role && flags.role !== true) {
    let r;
    try { r = R.resolveRole(flags.role, project); } catch (e) { die(e.message); }
    const cat = R.loadCatalog();
    const errs = [...R.connErrors(r.role, r.primary, cat), ...R.connErrors(r.role, r.backup, cat).map((e) => `dự phòng: ${e}`)];
    if (flags.json) { out(JSON.stringify({ project, ...r, errors: errs }, null, 2)); if (errs.length || !r.primary) exitCode = 1; return; }
    out(`${r.role.id} — ${r.role.name}${project ? ` · dự án ${project}` : ''} (gán theo: ${r.source ?? 'chưa gán'})`);
    out(`  chính:    ${connLabel(r.primary)}${r.primary ? ` — ${r.primary.name ?? ''} [${r.primary.runner ?? '?'}]` : ''}`);
    out(`  dự phòng: ${connLabel(r.backup)}${r.backup ? ` — ${r.backup.name ?? ''} [${r.backup.runner ?? '?'}]` : ''}`);
    if (r.role.skill) out(`  skill:    _workflows/skills/${r.role.skill}.md`);
    errs.forEach(bad);
    if (!r.primary) bad('vai trò chưa được gán');
    return;
  }
  const { cat, cfg, rows, problems } = R.checkAll(project);
  out(`Vai trò${project ? ` — dự án ${project} (ghi đè trong project.json → roles)` : ' — mặc định của xưởng'} · danh mục: _workflows/roles.json · kết nối: studio.config.json`);
  out('');
  out(`${'Vai trò'.padEnd(20)} ${'Chính'.padEnd(18)} ${'Dự phòng'.padEnd(16)} Theo   Khả năng bắt buộc`);
  for (const r of rows) {
    const icon = r.errs.length ? '✗' : r.warns.length ? '⚠' : '✓';
    out(`${icon} ${r.role.id.padEnd(18)} ${connLabel(r.primary).padEnd(18)} ${connLabel(r.backup).padEnd(16)} ${(r.source === 'xưởng' ? 'xưởng' : r.source ? 'dự án' : '—').padEnd(6)} ${(r.role.requires ?? []).join(', ')}`);
    r.errs.forEach((e) => out(`    ✗ ${e}`));
    r.warns.forEach((w) => out(`    ⚠ ${w}`));
  }
  out('');
  out(`Kết nối: ${Object.entries(cfg.connections ?? {}).map(([id, c]) => `${id}${c.enabled === false ? ' (tắt)' : ''}`).join(' · ')}`);
  problems.forEach(bad);
  const nErr = rows.filter((r) => r.errs.length).length + problems.length;
  if (nErr) { out(`→ ${nErr} lỗi cấu hình vai trò`); exitCode = 1; }
  else out(`✓ ${rows.length} vai trò đều được gán cho kết nối đủ khả năng`);
  // Các bước của kiểu phim phải trỏ tới vai trò có thật
  const badSteps = [];
  for (const fid of P.listFormats()) { try { for (const s of P.loadFormat(fid).steps ?? []) for (const k of [s.role, s.alt_role].filter(Boolean)) if (!cat.roles[k]) badSteps.push(`${fid}/${s.id}: ${k}`); } catch {} }
  if (badSteps.length) { bad(`Bước của kiểu phim trỏ vai trò lạ: ${badSteps.join(', ')}`); exitCode = 1; }
}

// Ghi lượt dùng (để theo dõi hạn mức theo vai trò / nhóm hạn mức) — agy_run.sh tự ghi lượt của agy
function cmdLogUsage(role, flags) {
  if (!role || !flags.connection) die('Cách dùng: log-usage <vai_trò> --connection <mã_kết_nối> [--ep <tập>] [--project <mã>] [--units N] [--unit ảnh] [--result ok|loi|het_han_muc] [--title "…"]');
  const cat = R.loadCatalog(), cfg = R.loadConfig();
  if (!cat.roles[role]) die(`Không có vai trò "${role}"`);
  const c = cfg.connections?.[flags.connection];
  if (!c) die(`Không có kết nối "${flags.connection}" trong studio.config.json`);
  const project = projectFromFlags(flags);
  const result = flags.result && flags.result !== true ? String(flags.result) : 'ok';
  if (!['ok', 'loi', 'het_han_muc'].includes(result)) die('--result phải là ok | loi | het_han_muc');
  const rec = {
    kind: flags.connection, role, project: project ?? null, ep: flags.ep && flags.ep !== true ? path.basename(String(flags.ep)) : null,
    title: flags.title && flags.title !== true ? String(flags.title) : `${cat.roles[role].name} — ${c.name}`,
    units: flags.units ? Number(flags.units) : null, unit: flags.unit && flags.unit !== true ? String(flags.unit) : null,
    quota_group: c.quota_group ?? null, result, rc: result === 'ok' ? 0 : result === 'het_han_muc' ? 6 : 1,
  };
  R.logUsage(rec);
  ok(`Đã ghi: ${rec.role} · ${rec.kind}${rec.units ? ` · ${rec.units} ${rec.unit ?? ''}` : ''} · ${rec.result}`);
}

// Tóm tắt lượt dùng trong N giờ gần nhất, theo nhóm hạn mức và vai trò
function cmdUsage(flags) {
  const hours = Number(flags.hours) || 24;
  const since = Date.now() / 1000 - hours * 3600;
  const cfg = R.loadConfig();
  const project = flags.project && flags.project !== true ? flags.project : null;
  const hist = R.readHistory().filter((h) => (h.ended ?? h.started ?? 0) >= since && (!project || h.project === project));
  out(`Lượt dùng ${hours} giờ qua${project ? ` · dự án ${project}` : ''} (.studio/history.jsonl): ${hist.length} lượt`);
  const groups = new Map();
  for (const h of hist) {
    const g = h.quota_group ?? cfg.connections?.[h.kind]?.quota_group ?? h.kind ?? '?';
    const key = `${g}|${h.role ?? '(chưa gắn vai trò)'}`;
    const e = groups.get(key) ?? { n: 0, units: 0, unit: h.unit ?? null, fail: 0, quota: 0 };
    e.n++; e.units += Number(h.units) || 0; if (h.rc && h.rc !== 0) e.fail++; if (h.rc === 6 || h.result === 'het_han_muc') e.quota++;
    groups.set(key, e);
  }
  for (const [key, e] of [...groups.entries()].sort()) {
    const [g, role] = key.split('|');
    out(`  ${g.padEnd(16)} ${role.padEnd(20)} ${String(e.n).padStart(3)} lượt${e.units ? ` · ${e.units} ${e.unit ?? 'đơn vị'}` : ''}${e.fail ? ` · ${e.fail} lỗi` : ''}${e.quota ? ` · ${e.quota} lần hết hạn mức` : ''}`);
  }
  for (const [id, c] of Object.entries(cfg.connections ?? {})) if (c.quota_note && hist.some((h) => h.kind === id)) out(`  ℹ ${id}: ${c.quota_note}`);
}

// lint-core: lõi (và tầng kiểu phim) không được chứa dữ liệu riêng của một kênh — kế hoạch xưởng đa dự án, nguyên tắc 1.
// Dấu vết lấy từ project.json của mọi dự án: tên, mã, mã/tên giọng, tên file nhân vật, link kênh.
const CORE_SCAN = ['STUDIO_RULES.md', '_workflows', 'pipelines', 'studio_remotion/src', 'studio_remotion/scripts', 'formats', 'templates_dna'];
const CORE_SKIP_DIRS = new Set(['node_modules', 'out', 'public', '.remotion', '__pycache__', '.venv', 'plans']); // plans/ = lịch sử quyết định, được nhắc tên kênh
const CORE_EXT = /\.(md|mjs|js|ts|tsx|py|json|sh|ya?ml|txt)$/i;
const LINT_ALLOW = 'lint-core: cho phép'; // ghi trên cùng dòng để bỏ qua có chủ đích (vd ghi chú lịch sử)
const foldVi = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[_\-]+/g, ' ');

function cmdLintCore(flags) {
  const marks = [];
  for (const id of P.listProjects()) {
    const pj = P.loadProject(id);
    const add = (v, why) => { if (v && String(v).trim().length >= 4 && !/^\[ĐIỀN/.test(v)) marks.push({ project: id, raw: String(v).trim(), key: foldVi(String(v).trim()), why }); };
    add(id, 'mã dự án');
    add(pj.name, 'tên kênh');
    add(pj.voice?.voice_id, 'mã giọng');
    add(pj.voice?.voice_name, 'tên giọng');
    add(pj.channel?.youtube_url, 'link kênh');
    for (const c of pj.characters ?? []) add(path.basename(c).replace(/\.[^.]+$/, ''), 'file nhân vật');
  }
  if (!marks.length) { out('Chưa có dự án nào có dấu vết để dò.'); return; }
  out(`Dò ${marks.length} dấu vết của ${new Set(marks.map((m) => m.project)).size} dự án trong: ${CORE_SCAN.join(', ')}`);
  const files = [];
  const walk = (p) => {
    if (!fs.existsSync(p)) return;
    const st = fs.statSync(p);
    if (st.isDirectory()) { for (const e of fs.readdirSync(p)) if (!CORE_SKIP_DIRS.has(e)) walk(path.join(p, e)); }
    else if (CORE_EXT.test(p) && !/package-lock\.json$/.test(p) && st.size < 2_000_000) files.push(p);
  };
  for (const s of CORE_SCAN) walk(path.join(P.ROOT, s));
  let hits = 0;
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      if (line.includes(LINT_ALLOW)) return;
      const fl = foldVi(line);
      for (const m of marks) if (fl.includes(m.key)) {
        hits++;
        if (hits <= Number(flags.max || 80)) out(`  ✗ ${P.rel(f)}:${i + 1}  ${m.why} "${m.raw}" (dự án ${m.project})`);
        break;
      }
    });
  }
  if (hits > Number(flags.max || 80)) out(`  … và ${hits - Number(flags.max || 80)} chỗ khác`);
  if (hits) { out(`→ ${hits} chỗ lõi chứa dữ liệu riêng của dự án — chuyển vào projects/<id>/ (hoặc thay bằng ví dụ chung). Ghi chú lịch sử có chủ đích: thêm "${LINT_ALLOW}" trên dòng đó.`); exitCode = flags.warn ? 0 : 1; }
  else ok(`Lõi sạch (${files.length} file)`);
}

// ------------------------------------------------- dự án mới & trình hướng dẫn ---
const PROJECT_SCHEMA = () => readJson(path.join(P.SCHEMAS_DIR, 'project.schema.json'));
const isBlank = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) || (typeof v === 'string' && /^\[ĐIỀN/.test(v));
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const showVal = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
function deepMerge(base, add) {
  for (const [k, v] of Object.entries(add)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) deepMerge(base[k], v);
    else base[k] = v;
  }
  return base;
}

/** Các trường của trình hướng dẫn, theo x-wizard trong project.schema.json: [{step, title, path, def, required}] */
function wizardFields(schema) {
  const rows = [];
  for (const [k, def] of Object.entries(schema.properties)) {
    if (!def['x-wizard']) continue;
    const { step, title } = def['x-wizard'];
    if (def.type === 'object' && def.properties) {
      for (const [sk, sdef] of Object.entries(def.properties)) rows.push({ step, title, path: `${k}.${sk}`, def: sdef, required: (def.required ?? []).includes(sk), parent: def });
    } else rows.push({ step, title, path: k, def, required: (schema.required ?? []).includes(k) });
  }
  return rows.sort((a, b) => a.step - b.step);
}

function cmdWizard(projectId) {
  const schema = PROJECT_SCHEMA();
  const target = projectId ? P.loadProject(projectId) : null;
  const others = P.listProjects().filter((id) => id !== projectId).map((id) => ({ id, pj: P.loadProject(id) }));
  out(projectId ? `# Hồ sơ dự án ${projectId} — các bước và ô còn trống` : '# Trình hướng dẫn tạo dự án');
  out(`(đọc từ _workflows/schemas/project.schema.json — tool sau này đọc cùng nguồn này)\n`);
  let step = -1;
  const missing = [];
  for (const r of wizardFields(schema)) {
    if (r.step !== step) {
      step = r.step;
      out(`## Bước ${step} — ${r.title}`);
      if (r.parent?.description) out(r.parent.description);
      if (r.parent?.['x-hint']) out(`Gợi ý: ${r.parent['x-hint']}`);
      if (step === 3) {
        out('Kiểu phim có sẵn:');
        for (const id of P.listFormats()) {
          try { const f = P.loadFormat(id); out(`  - \`${id}\` — ${f.name} (${f.aspect_ratio}, ${f.duration_sec.min}–${f.duration_sec.max ?? '∞'} giây, ${f.status}): ${f.description}${f['x-suits'] ? ` Hợp với: ${f['x-suits']}` : ''}${f['x-effort'] ? ` Khối lượng: ${f['x-effort']}` : ''}`); } catch (e) { out(`  - ${id}: ${e.message}`); }
        }
      }
      if (step === 4) {
        const th = JSON.parse(fs.readFileSync(path.join(P.ROOT, 'studio_remotion', 'src', 'lib', 'themes.json'), 'utf8')).themes;
        out(`Theme dựng có sẵn: ${Object.entries(th).map(([k, v]) => `\`${k}\` — ${v.description}`).join(' · ')}`);
      }
      if (step === 7) {
        const dnas = fs.readdirSync(path.join(P.ROOT, 'templates_dna')).filter((f) => /^dna_.*\.json$/.test(f));
        out('DNA có sẵn trong thư viện chung:');
        for (const f of dnas) { const j = readJson(path.join(P.ROOT, 'templates_dna', f)); out(`  - \`templates_dna/${f}\` — ${j.niche ?? ''} (${j.format ?? '?'})`); }
        out('  Hoặc dán link video mẫu để bóc DNA mới (/analyze-sample) — nhớ luật cấm chép lời, footage, nhận diện kênh gốc (STUDIO_RULES.md mục 2).');
      }
      if (step === 8) { out('Vai trò AI: để {} = dùng cách gán mặc định của xưởng (studio.config.json). Muốn gán riêng: mã vai trò → {"primary": kết nối, "backup": kết nối}. Bảng hiện tại:'); for (const r of R.checkAll(null).rows.filter((x) => x.role.kind === 'ai')) out(`  - ${r.role.id} (${r.role.name}): ${connLabel(r.primary)}${r.backup ? ' · dự phòng ' + connLabel(r.backup) : ''} — cần: ${(r.role.requires ?? []).join(', ')}`); }
    }
    const d = r.def;
    out(`- \`${r.path}\`${r.required ? ' (bắt buộc)' : ''}: ${d.description ?? ''}`);
    if (d['x-hint']) out(`    Gợi ý: ${d['x-hint']}`);
    if (d.enum) out(`    Chọn một: ${d.enum.join(' | ')}`);
    if (d.examples?.length) out(`    Ví dụ: ${d.examples.map(showVal).join(' · ')}`);
    for (const o of others) { const v = getPath(o.pj, r.path); if (!isBlank(v)) out(`    Dự án ${o.id}: ${showVal(v).slice(0, 160)}`); }
    if (target) {
      const v = getPath(target, r.path);
      out(`    → Hiện tại: ${isBlank(v) ? '(trống)' : showVal(v).slice(0, 160)}`);
      if (r.required && isBlank(v) && !(Array.isArray(v) && r.path === 'characters')) missing.push(r.path);
    }
  }
  if (target) {
    out(`\nChốt P0: ${target.gate?.status ?? '—'}${target.gate?.approved_at ? ' ' + target.gate.approved_at : ''}`);
    out(missing.length ? `Còn trống (bắt buộc): ${missing.join(', ')}` : '✓ Đủ các ô bắt buộc');
  }
}

// Tạo dự án: chép khuôn _workflows/templates/project → projects/<id>
function cmdNewProject(id, flags) {
  if (!id) die('Cách dùng: new-project <mã_dự_án> --name "<Tên hiển thị>" [--formats a,b] [--from <câu_trả_lời.json>] [--dry]');
  if (!P.PROJECT_ID_RE.test(id)) die(`Mã dự án "${id}" sai mẫu ^[a-z][a-z0-9_]{1,40}$ (chữ thường, không dấu, gạch dưới — vd vu_tru_bao_la)`);
  const dest = path.join(P.PROJECTS_DIR, id);
  if (fs.existsSync(dest)) die(`Đã có thư mục ${P.rel(dest)} — chọn mã khác`);
  const answers = flags.from ? readJson(flags.from) : {};
  const name = flags.name || answers.name;
  if (!name || name === true) die('Thiếu tên hiển thị: --name "<Tên>" (hoặc "name" trong file --from)');
  const formats = flags.formats ? String(flags.formats).split(',').map((x) => x.trim()).filter(Boolean) : answers.formats ?? ['short_giai_thich'];
  const known = P.listFormats();
  const badF = formats.filter((f) => !known.includes(f));
  if (badF.length) die(`Kiểu phim không có: ${badF.join(', ')} — hiện có: ${known.join(', ')}`);
  const tpl = path.join(P.ROOT, '_workflows', 'templates', 'project');
  if (flags.dry) { out(`(thử) sẽ tạo ${P.rel(dest)} từ ${P.rel(tpl)} · "${name}" · kiểu phim ${formats.join(', ')}`); return; }
  fs.cpSync(tpl, dest, { recursive: true });
  fs.mkdirSync(path.join(dest, 'episodes'), { recursive: true });
  const fill = (t) => t.replaceAll('{{PROJECT_ID}}', id).replaceAll('{{NAME}}', name).replaceAll('{{CREATED}}', today());
  for (const f of ['rules.md', 'STATUS.md']) fs.writeFileSync(path.join(dest, f), fill(fs.readFileSync(path.join(dest, f), 'utf8')), 'utf8');
  const pjP = path.join(dest, 'project.json');
  const pj = JSON.parse(fill(fs.readFileSync(pjP, 'utf8')));
  for (const k of ['$schema', 'schema_version', 'project_id', 'gate', 'created']) delete answers[k]; // không cho câu trả lời ghi đè phần do máy giữ
  deepMerge(pj, answers);
  Object.assign(pj, { $schema: P.schemaRef(dest, 'project.schema.json'), project_id: id, name, formats });
  writeJson(pjP, pj);
  const errs = [];
  const schema = PROJECT_SCHEMA();
  validateSchema(pj, schema, schema, '$', errs);
  ok(`Đã tạo ${P.rel(dest)} — "${name}" · kiểu phim ${formats.join(', ')}`);
  if (errs.length) { errs.slice(0, 20).forEach(bad); out('  → sửa project.json cho đạt schema rồi chạy: studio.mjs validate ' + P.rel(pjP)); }
  else ok('project.json đạt schema');
  const blanks = wizardFields(schema).filter((r) => r.required && isBlank(getPath(pj, r.path))).map((r) => r.path);
  if (blanks.length) out(`  Ô bắt buộc còn trống: ${blanks.join(', ')} — xem: studio.mjs wizard ${id}`);
  out(`  Chốt P0: draft — chủ kênh duyệt hồ sơ bằng /approve ${id} P0 trước khi tạo tập đầu tiên.`);
  out(`  Chọn làm dự án đang làm: studio.mjs project ${id}`);
}

function cmdProject(id) {
  if (!id) {
    const cur = P.currentProject();
    out(cur ? `${cur}  →  ${P.rel(P.projectDir(cur))}` : 'Chưa chọn dự án (có nhiều dự án) — chạy: studio.mjs project <mã_dự_án>');
    return;
  }
  try { P.setCurrentProject(id); } catch (e) { die(e.message); }
  out(`✓ Dự án đang chọn: ${id}`);
}

const HELP = `studio.mjs — công cụ dùng chung của xưởng phim (chạy từ thư mục gốc dự án)
<tập> = mã tập (vd ep10_tran_thu_do) hoặc đường dẫn thư mục tập. Mã tập là duy nhất trong cả xưởng.

  Dự án & đường dẫn
  projects                                    Liệt kê dự án con (▶ = đang chọn)
  project [mã_dự_án]                          Xem / chọn dự án đang làm (lưu .studio/current_project)
  where <tập> [--project]                     In thư mục tập (hoặc thư mục dự án chứa tập)
  new-ep <ep_id> [--project <mã>] [--format <kiểu_phim>] [--dry]
                                              Tạo tập từ khuôn _workflows/templates/episode, điền sẵn brief từ project.json + format.json
                                              (cần P0 đã duyệt, mã tập chưa dùng; kiểu phim mặc định = kiểu đầu tiên của dự án)

  new-project <mã> --name "<Tên>" [--formats a,b] [--from câu_trả_lời.json] [--dry]
                                              Tạo dự án từ khuôn _workflows/templates/project (P0 = draft, chờ chủ kênh duyệt)
  wizard [mã_dự_án]                           In các bước hồ sơ dự án kèm gợi ý, ví dụ, kiểu phim, theme, DNA (có mã: ô còn trống)
  Vai trò AI (_workflows/roles.json · studio.config.json · project.json → roles)
  roles [--project <mã> | --ep <tập>]         Bảng gán vai trò → kết nối chính/dự phòng + kiểm khả năng (mã 1 nếu lỗi)
  roles --role <vai_trò> [--ep <tập>] [--json] Ai làm một vai trò (dùng cho role_run.mjs và các lệnh pipeline)
  log-usage <vai_trò> --connection <mã> [--ep <tập>] [--units N --unit ảnh] [--result ok|loi|het_han_muc]
                                              Ghi lượt dùng vào .studio/history.jsonl (agy_run.sh tự ghi lượt của agy)
  usage [--hours 24] [--project <mã>]         Tóm tắt lượt dùng theo nhóm hạn mức và vai trò

  lint-core [--warn] [--max N]                Dò dữ liệu riêng của kênh (tên, mã giọng, nhân vật…) lọt vào lõi/kiểu phim

  Kiểm tra & dựng
  validate <file.json> [...]                  Kiểm JSON theo "$schema" + kiểm ngữ nghĩa (storyboard/DNA/timing)
  gate <tập> [--require G1,G2]                Xem trạng thái chốt duyệt G0–G5 (mã thoát 3 nếu chốt bắt buộc chưa duyệt) — chế độ đơn giản: chốt đang review có ủy quyền trước (autopilot.json) được tính là đạt
  assets <tập> [--json]                       Asset storyboard cần / còn thiếu trên đĩa (mã thoát 1 nếu thiếu)
  estimate-timing <tập> [--rate N]            Ước lượng audio_timing.json từ kịch bản (khi chưa thu âm) [--dry] [--force]
  scaffold-storyboard <tập>                   Dựng khung 03_storyboard.json (1 cảnh/khối) khớp audio_timing.json [--outro-sec N] [--force]
  retime <storyboard|tập>                     Sau khi tách/gộp cảnh: khớp lại khung hình theo audio_timing.json, đánh số lại S001…
  chapters <storyboard|tập> [--json]          Tính chapters YouTube (00:00, ≥ 3 mốc, mỗi chương ≥ 10s)
  export-prompts <storyboard|tập>             Xuất 03_broll_prompts.md để copy vào Nano Banana 2 / Veo / Flow
  merge-prompts <storyboard|tập> <patch.json> Gộp prompt đã tối ưu (từ agy) vào storyboard — chỉ 3 trường được phép
  overlap <kịch_bản.md> <transcript> [--n 8]  Tìm chuỗi ≥ n âm tiết trùng transcript video mẫu (chống đạo lời thoại)
                                              [--lang vi|en] — mặc định theo ngôn ngữ của tập (tiếng Anh: so theo từ, tính âm tiết)
  syllables "<câu>" [--lang en] | <tập>       Đếm âm tiết theo ngôn ngữ (một câu, hoặc từng khối kịch bản của tập)
  syllables --selftest                        So bộ đếm âm tiết bản Node (_workflows/lib/lang.mjs) với bản Python (pipelines/speech_lang.py)
  seo-check <04_youtube_seo.md|tập>           Đếm ký tự tiêu đề/mô tả/tags, kiểm chapters, hashtag, chữ thumbnail
`;

// --------------------------------------------------------------- main ---
const [cmd, ...rest] = process.argv.slice(2);
const { pos, flags } = parseArgs(rest);
switch (cmd) {
  case 'projects': cmdProjects(); break;
  case 'project': cmdProject(pos[0]); break;
  case 'where': cmdWhere(pos[0], flags); break;
  case 'new-ep': cmdNewEp(pos[0], flags); break;
  case 'lint-core': cmdLintCore(flags); break;
  case 'new-project': cmdNewProject(pos[0], flags); break;
  case 'wizard': cmdWizard(pos[0]); break;
  case 'roles': cmdRoles(flags); break;
  case 'log-usage': cmdLogUsage(pos[0], flags); break;
  case 'usage': cmdUsage(flags); break;
  case 'validate': cmdValidate(pos); break;
  case 'gate': cmdGate(epDirArg(pos[0]), flags); break;
  case 'assets': cmdAssets(epDirArg(pos[0]), flags); break;
  case 'estimate-timing': cmdEstimateTiming(epDirArg(pos[0]), flags); break;
  case 'scaffold-storyboard': cmdScaffold(epDirArg(pos[0]), flags); break;
  case 'retime': cmdRetime(epFileArg(pos[0], '03_storyboard.json')); break;
  case 'chapters': cmdChapters(epFileArg(pos[0], '03_storyboard.json'), flags); break;
  case 'export-prompts': cmdExportPrompts(epFileArg(pos[0], '03_storyboard.json'), flags); break;
  case 'merge-prompts': cmdMergePrompts(epFileArg(pos[0], '03_storyboard.json'), pos[1]); break;
  case 'overlap': cmdOverlap(pos[0], pos[1], flags); break;
  case 'syllables': cmdSyllables(pos[0], flags); break;
  case 'seo-check': cmdSeoCheck(epFileArg(pos[0], '04_youtube_seo.md'), flags); break;
  case undefined: case 'help': case '--help': case '-h': out(HELP); break;
  default: die(`Lệnh không rõ: ${cmd}\n\n${HELP}`);
}
process.exit(exitCode);
