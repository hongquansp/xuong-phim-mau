// =============================================================================
// autopilot.mjs — CHẾ ĐỘ ĐƠN GIẢN của ứng dụng Xưởng Phim (STUDIO_RULES.md mục 4.1)
//
// Người dùng chỉ thấy 4 bước: Ý tưởng → Kịch bản → Bản nháp → Xuất bản.
//   • Gửi ý tưởng   = chủ kênh duyệt G0 + ỦY QUYỀN TRƯỚC "kich_ban": tự tìm hiểu chủ đề rồi viết kịch bản
//                     (G1 được duyệt gộp khi chủ kênh duyệt kịch bản)
//   • Duyệt kịch bản = chủ kênh duyệt G1 + G2 + ủy quyền trước "ban_nhap": tự lồng tiếng, lên phân cảnh,
//                     vẽ ảnh (tốn hạn mức) và dựng bản nháp (G3 được duyệt gộp khi chủ kênh duyệt bản nháp)
//   • Xuất bản      = chủ kênh duyệt (lại nếu cần) G1–G3 + G4 (bản nháp đã xem) → bản cuối + master,
//                     gói SEO, 3 ảnh bìa
//   • Chốt gói đăng = chủ kênh chọn tiêu đề + ảnh bìa → duyệt G5
// Mọi chữ ký duyệt đi qua gates.decide() — CHỈ gọi từ thao tác của chủ kênh trên giao diện.
// Ủy quyền trước ghi trong <tập>/autopilot.json; `studio.mjs gate --require` coi chốt đang "review"
// mà có ủy quyền phủ là đạt (để lệnh của bước sau chạy được). Agent không bao giờ sửa autopilot.json.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import * as P from './paths.mjs';
import * as G from './gates.mjs';
import * as R from './roles.mjs';
import * as T from './tools.mjs';
import * as J from './jobs.mjs';
import * as L from './lang.mjs';

export const AUTO_FILE = 'autopilot.json';
const read = G.readText;
const writeJ = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8');
const mtime = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };
const nowIso = () => new Date().toISOString().slice(0, 19);
const err = J.userError;

export const CONSENTS = {
  kich_ban: { covers: ['G1'], text: 'Gửi ý tưởng: cho phép xưởng tự tìm hiểu chủ đề rồi viết kịch bản — hồ sơ nghiên cứu (G1) được duyệt gộp khi chủ kênh duyệt kịch bản.' },
  ban_nhap: { covers: ['G3'], text: 'Duyệt kịch bản: cho phép xưởng tự lồng tiếng, lên phân cảnh, vẽ ảnh minh họa (tốn hạn mức tạo ảnh) và dựng bản nháp — phân cảnh (G3) được duyệt gộp khi chủ kênh duyệt bản nháp.' },
};

// ------------------------------------------------------------ autopilot.json ---
export function readAuto(dir) { try { return JSON.parse(read(path.join(dir, AUTO_FILE))); } catch { return null; } }
function writeAuto(dir, a) { writeJ(path.join(dir, AUTO_FILE), a); }
function patchAuto(dir, fn) { const a = readAuto(dir) ?? { mode: 'don_gian', created: nowIso(), consents: [], requests: [] }; fn(a); writeAuto(dir, a); return a; }
function addConsent(dir, id) {
  return patchAuto(dir, (a) => {
    a.consents = (a.consents ?? []).filter((c) => c.id !== id);
    a.consents.push({ id, covers: CONSENTS[id].covers, by: 'Chủ kênh', at: nowIso(), via: 'ứng dụng Xưởng Phim (chế độ đơn giản)', text: CONSENTS[id].text });
  });
}
/** Ủy quyền trước phủ chốt `gate` (chỉ có hiệu lực khi chốt đang review — đã nộp, chờ duyệt gộp). */
export function consentFor(dir, gate) {
  const a = readAuto(dir);
  return (a?.consents ?? []).find((c) => (c.covers ?? []).includes(gate)) ?? null;
}

// ------------------------------------------------------------- dữ kiện tập ---
const MEDIA_IMG = /\.(png|jpe?g|webp)$/i;
function walkAssets(dir) {
  const root = path.join(dir, 'assets');
  const out = [];
  (function walk(d) { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out.push('assets/' + path.relative(root, p).split(path.sep).join('/')); } })(root);
  return out;
}
/** Asset storyboard cần (trừ text_only) và những cái còn thiếu trên đĩa. */
export function assetCheck(dir) {
  let sb = null;
  try { sb = JSON.parse(read(path.join(dir, '03_storyboard.json'))); } catch { return { storyboard: false, need: [], missing: [], have: walkAssets(dir) }; }
  const have = walkAssets(dir);
  const hs = new Set(have);
  const need = [...new Set((sb.scenes ?? []).filter((s) => s.asset && s.asset.kind !== 'text_only' && s.asset.file).map((s) => s.asset.file))];
  return { storyboard: true, need, missing: need.filter((f) => !hs.has(f)), have, sb };
}
function listDir(dir, sub, re) {
  const d = path.join(dir, sub);
  try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isFile() && re.test(e.name)).map((e) => ({ name: e.name, path: `${sub}/${e.name}`, mtime: mtime(path.join(d, e.name)), size: fs.statSync(path.join(d, e.name)).size })); } catch { return []; }
}

function facts(dir, ep) {
  const gates = Object.fromEntries(G.episodeGates(dir).map((g) => [g.gate, g]));
  const fp = (n) => path.join(dir, n);
  const brief = G.frontmatter(read(fp(G.GATE_FILES.G0))) || {};
  let timing = null;
  try { timing = JSON.parse(read(fp('audio_timing.json'))); } catch { /* chưa có */ }
  const ac = assetCheck(dir);
  const sb = ac.sb ?? null;
  const broll = listDir(dir, 'assets/broll', MEDIA_IMG).sort((a, b) => b.mtime - a.mtime);
  const needBroll = ac.need.filter((f) => f.startsWith('assets/broll/'));
  const renders = listDir(dir, 'renders', /\.(mp4|jpe?g|png)$/i);
  const num = (re) => (r) => Number(r.name.match(re)?.[1] ?? 0);
  const reD = new RegExp(`^${ep}_draft_v(\\d+)\\.mp4$`), reF = new RegExp(`^${ep}_v(\\d+)\\.mp4$`), reM = new RegExp(`^${ep}_v(\\d+)_master\\.mp4$`);
  const drafts = renders.filter((r) => reD.test(r.name)).sort((a, b) => num(reD)(b) - num(reD)(a));
  const finals = renders.filter((r) => reF.test(r.name)).sort((a, b) => num(reF)(b) - num(reF)(a));
  const masters = renders.filter((r) => reM.test(r.name)).sort((a, b) => num(reM)(b) - num(reM)(a));
  const thumbs = listDir(dir, 'renders/thumbs', /^thumb_[1-3]\.jpg$/).sort((a, b) => a.name.localeCompare(b.name));
  const legacyThumb = renders.filter((r) => /_thumb\.(jpe?g|png)$/i.test(r.name));
  const voice = listDir(dir, 'assets/voice', /\.(wav|mp3|m4a|flac|ogg|aac)$/i);
  return {
    gates, brief, timing, sb, ac, broll, needBroll, drafts, finals, masters, thumbs, legacyThumb, voice,
    m: { script: mtime(fp('02_script_voice.md')), timing: mtime(fp('audio_timing.json')), sb: mtime(fp('03_storyboard.json')), seo: mtime(fp('04_youtube_seo.md')), broll: broll[0]?.mtime ?? 0 },
  };
}
const st = (f, g) => f.gates[g]?.status ?? 'missing';
const submitted = (s) => s === 'review' || s === 'approved';

// ------------------------------------------------------------ các bước ---
export const STEP_LABEL = {
  research: 'Tìm hiểu chủ đề', analyze_sample: 'Học cách làm của video mẫu', make_script: 'Viết kịch bản', revise_script: 'Sửa kịch bản theo yêu cầu',
  voice: 'Lồng tiếng', storyboard: 'Lên phân cảnh', images: 'Vẽ ảnh minh họa', render_draft: 'Dựng bản nháp', revise_draft: 'Sửa theo yêu cầu của bạn',
  render_final: 'Dựng bản cuối, chuẩn âm lượng', seo: 'Viết tiêu đề và mô tả', thumbs: 'Làm ảnh bìa', revise_publish: 'Sửa gói đăng theo yêu cầu',
};
const STAGE_NAME = { idea: 'Ý tưởng', script: 'Kịch bản', draft: 'Bản nháp', publish: 'Xuất bản', done: 'Hoàn tất' };
export const STAGES = ['idea', 'script', 'draft', 'publish', 'done'];

function voiceMode(project) { try { return P.loadProject(project).voice?.mode === 'tts' ? 'tts' : 'human'; } catch { return 'tts'; } }

/** Các bước của một chặng + đã xong chưa (đọc từ file thật). */
function stageSteps(stage, f, ctx) {
  const latestDraft = f.drafts[0];
  const steps = [];
  const add = (id, done, extra = {}) => steps.push({ id, label: STEP_LABEL[id], done: !!done, ...extra });
  if (stage === 'script') {
    add(f.brief.mode === 'A' ? 'analyze_sample' : 'research', submitted(st(f, 'G1')));
    add('make_script', submitted(st(f, 'G2')));
  } else if (stage === 'draft') {
    const voiceOk = !!f.timing && f.m.timing >= f.m.script - 2000;
    add('voice', voiceOk, { detail: f.timing ? `${Math.round((f.sb?.audio?.total_frames ?? f.timing.total_frames ?? 0) / 30) || ''}` : null });
    add('storyboard', !!f.sb && f.sb.timing_source === 'measured' && f.m.sb >= f.m.timing - 2000, { detail: f.sb ? `${f.sb.scenes?.length ?? 0} cảnh` : null });
    const haveN = f.needBroll.length - f.ac.missing.filter((x) => x.startsWith('assets/broll/')).length;
    add('images', !!f.sb && f.ac.missing.length === 0, { progress: f.needBroll.length ? { done: haveN, total: f.needBroll.length } : null });
    add('render_draft', !!latestDraft && latestDraft.mtime >= Math.max(f.m.sb, f.m.broll) - 2000);
  } else if (stage === 'publish') {
    add('render_final', !!f.masters[0] && (!latestDraft || f.masters[0].mtime >= latestDraft.mtime));
    add('seo', submitted(st(f, 'G5')));
    add('thumbs', f.thumbs.length >= 3 && Math.min(...f.thumbs.map((t) => t.mtime)) >= f.m.seo - 2000);
  }
  void ctx;
  return steps;
}

function renderProgress(jobId) {
  const tail = J.logTail(jobId, 6000);
  const ms = [...tail.matchAll(/(Rendered|Rendering frames|Rendering|Encoded|Encoding|Stitching)[^\d\n]{0,40}?(\d+)\s*\/\s*(\d+)/g)];
  const m = ms.at(-1);
  if (!m) return null;
  const done = Number(m[2]), total = Number(m[3]);
  return total ? { done, total, phase: /Encod|Stitch/.test(m[1]) ? 'Mã hóa video' : 'Dựng khung hình' } : null;
}

// --------------------------------------------------------------- trạng thái ---
// Video làm ở chế độ chuyên gia / trước khi có ứng dụng: suy chặng từ chốt (G4 cũ có thể không có dấu trong STATUS)
function stageFromGates(f, published) {
  if (published || st(f, 'G5') === 'approved') return 'done';
  if (st(f, 'G0') !== 'approved') return 'idea';
  if (st(f, 'G2') !== 'approved') return 'script';
  if (st(f, 'G4') === 'approved' || (st(f, 'G4') === '—' && f.masters.length)) return 'publish';
  return 'draft';
}

/** Chặng hiện tại: chặng ghi trong autopilot.json, nhưng không lùi sau chặng mà các chốt đã duyệt cho phép —
 *  chủ kênh duyệt ở chế độ chuyên gia, bằng /approve hay bằng lời qua Claude thì video vẫn tiến đúng chặng
 *  (agent không sửa autopilot.json). */
function currentStage(auto, f, published) {
  const byGates = stageFromGates(f, published);
  const stage = !auto?.stage || !STAGES.includes(auto.stage) ? byGates : STAGES[Math.max(STAGES.indexOf(auto.stage), STAGES.indexOf(byGates))];
  return reopenedAfterPublish(stage, f, published) ? 'draft' : stage;
}

/** Chặng Xuất bản chỉ đứng được khi G1–G3 đều đã duyệt. Kịch bản/phân cảnh bị sửa lại sau lần bấm "Xuất bản"
 *  (chốt về review — STUDIO_RULES mục 4, quy tắc 4) → video quay về chặng Bản nháp: chủ kênh xem bản nháp dựng từ
 *  phân cảnh mới rồi bấm Xuất bản lại (duyệt gộp G1–G3 + G4), thay vì nút chạy tiếp dựng bản cuối rồi bị chặn. */
function reopenedAfterPublish(stage, f, published) {
  return stage === 'publish' && !published && ['G1', 'G2', 'G3'].some((g) => st(f, g) !== 'approved');
}

/**
 * Trạng thái một tập theo cách nhìn của người dùng thường.
 * status: running | review | need_voice | failed | ready | done | idea
 */
export function simpleState(epArg, { light = false } = {}) {
  const hit = P.resolveEpisode(epArg);
  const dir = hit.dir, ep = hit.id, project = hit.project;
  const f = facts(dir, ep);
  const auto = readAuto(dir);
  const published = publishedOf(project, ep);
  const stage = currentStage(auto, f, published);
  // đã từng ở chặng Xuất bản nhưng phân cảnh/kịch bản sửa lại sau đó → giao diện nói rõ vì sao phải xem bản nháp lần nữa
  const reopened = stage === 'draft' && (auto?.stage === 'publish' || st(f, 'G4') === 'approved');
  const jobs = J.listJobs(30, { ep, full: true });
  const running = jobs.find((j) => j.status === 'running' || j.status === 'queued') ?? null;
  const lastStageJob = jobs.find((j) => j.pipeline?.stage === stage) ?? null;
  const steps = stageSteps(stage, f, { project });
  // việc đang chạy của chặng → đánh dấu bước đang chạy; bước sửa theo yêu cầu hiện thêm ở đầu
  let runStep = null;
  if (running?.pipeline?.stage === stage) {
    const cur = running.steps?.[running.step ?? 0];
    runStep = cur?.id ?? null;
    if (runStep && !steps.some((s) => s.id === runStep)) steps.unshift({ id: runStep, label: STEP_LABEL[runStep] ?? cur.title, done: false });
    for (const s of steps) if (s.id === runStep) { s.running = true; s.started = cur.started; }
    // bước đã chạy xong trong việc này nhưng file chưa phản ánh → vẫn coi là xong
    for (const js of running.steps ?? []) if (js.status === 'done') { const s = steps.find((x) => x.id === js.id); if (s && !s.running) s.done = true; }
    if (['render_draft', 'render_final'].includes(runStep)) { const p = renderProgress(running.id); if (p) steps.find((s) => s.id === runStep).progress = p; }
  }
  const allDone = steps.length > 0 && steps.every((s) => s.done);
  let status;
  let failure = null;
  if (stage === 'idea') status = 'idea';
  else if (stage === 'done') status = 'done';
  else if (running) status = 'running';
  else if (stage === 'draft' && voiceMode(project) === 'human' && !f.voice.length) status = 'need_voice';
  else if (allDone) status = 'review';
  else if (lastStageJob && lastStageJob.status === 'failed') {
    status = 'failed';
    const fs_ = (lastStageJob.steps ?? []).find((s) => s.status === 'failed');
    failure = { job: lastStageJob.id, step: fs_?.id ?? null, label: fs_ ? (STEP_LABEL[fs_.id] ?? fs_.title) : lastStageJob.title, rc: lastStageJob.rc, note: lastStageJob.note ?? null, tail: light ? '' : J.logTail(lastStageJob.id, 2500).split('\n').filter((l) => l.trim()).slice(-14).join('\n') };
  } else status = 'ready';
  const topic = String(f.brief.topic ?? '').trim();
  const title = displayTitle(dir, ep, f) || topic || ep;
  const out = {
    id: ep, project, title, topic, stage, stage_name: STAGE_NAME[stage], status, steps, failure,
    running: running ? { id: running.id, title: running.title, pipeline: running.pipeline ?? null, started: running.started ?? running.created } : null,
    cover: coverOf(f), format: f.sb?.format ?? f.brief.format ?? null, aspect: f.sb ? `${f.sb.width}:${f.sb.height}` : null,
    duration_sec: f.sb?.audio?.total_frames ? Math.round(f.sb.audio.total_frames / 30) : null,
    updated: Math.max(f.m.script, f.m.sb, f.m.seo, f.m.broll, ...f.drafts.map((d) => d.mtime), ...f.masters.map((d) => d.mtime)) || null,
    simple: !!auto, published, reopened,
  };
  if (light) return out;
  // ---- kết quả để người dùng xem ----
  out.idea = auto?.idea ?? null;
  out.requests = auto?.requests ?? [];
  out.consents = auto?.consents ?? [];
  out.gates = Object.values(f.gates).map((g) => ({ gate: g.gate, name: g.name, status: g.status }));
  out.voice_mode = voiceMode(project);
  try { out.project_name = P.loadProject(project).name || project; } catch { out.project_name = project; }
  out.results = {
    research: submitted(st(f, 'G1')) ? G.GATE_FILES.G1 : null,
    script: submitted(st(f, 'G2')) ? scriptView(read(path.join(dir, G.GATE_FILES.G2)), L.episodeLanguage(dir)) : null,
    script_status: st(f, 'G2'),
    voice_files: f.voice.length,
    images: f.broll.filter((b) => !b.path.includes('/_goc/')).slice(0, 80).map((b) => ({ path: b.path, mtime: b.mtime })),
    images_total: f.needBroll.length,
    draft: f.drafts[0] ? { path: f.drafts[0].path, name: f.drafts[0].name, mtime: f.drafts[0].mtime, size: f.drafts[0].size } : null,
    master: f.masters[0] ? { path: f.masters[0].path, name: f.masters[0].name, size: f.masters[0].size, mtime: f.masters[0].mtime } : f.finals[0] ? { path: f.finals[0].path, name: f.finals[0].name, size: f.finals[0].size, mtime: f.finals[0].mtime } : null,
    thumbs: f.thumbs.length ? f.thumbs.map((t) => ({ path: t.path, mtime: t.mtime })) : f.legacyThumb.map((t) => ({ path: t.path, mtime: t.mtime })),
    seo: submitted(st(f, 'G5')) ? seoView(read(path.join(dir, G.GATE_FILES.G5))) : null,
    srt: listDir(dir, 'renders', /\.srt$/i)[0]?.path ?? null,
  };
  out.thumb_bg = auto?.thumbs_bg ?? {};
  out.youtube_url = auto?.youtube_url ?? null;
  return out;
}
/** Tên ngắn để hiện: tiêu đề YouTube đã chốt → tên trong kịch bản → (rỗng: dùng chủ đề trong brief). */
function displayTitle(dir, ep, f) {
  if (st(f, 'G5') === 'approved') {
    const v = seoView(read(path.join(dir, G.GATE_FILES.G5)));
    const t = v.titles[(v.chosen_title || 1) - 1];
    if (t) return t;
  }
  if (f.m.script) {
    const h = read(path.join(dir, G.GATE_FILES.G2)).match(/^#\s+(.+)$/m)?.[1] ?? '';
    const t = scriptTitle(h, ep);
    if (t) return t;
  }
  const topic = String(f.brief.topic ?? '').trim();
  return topic.length > 90 ? topic.slice(0, 87).replace(/\s+\S*$/, '') + '…' : topic;
}
const scriptTitle = (h1, ep) => String(h1).replace(/^Kịch bản thu âm\s*[—-]\s*/i, '').replace(new RegExp(`^${ep}\\s*[·:—-]\\s*`), '').replace(/^ep\d+_[a-z0-9_]+\s*[·:—-]?\s*/, '').trim();
function coverOf(f) {
  if (f.thumbs[0]) return f.thumbs[0].path;
  if (f.legacyThumb[0]) return f.legacyThumb[0].path;
  const first = f.sb?.scenes?.find((s) => s.asset?.file && MEDIA_IMG.test(s.asset.file) && f.ac.have.includes(s.asset.file));
  if (first) return first.asset.file;
  return f.broll.find((b) => !b.path.includes('/_goc/'))?.path ?? null;
}
function publishedOf(project, ep) {
  try {
    const row = read(P.statusFile(project)).split('\n').find((l) => /^\|\s*T-\d+/.test(l) && l.includes(ep));
    return !!row && /Đã đăng/i.test(row);
  } catch { return false; }
}

/** Kịch bản dạng dễ đọc: lời hứa + các đoạn thoại theo chương (bỏ cột kỹ thuật). */
export function scriptView(md, lang = 'vi') {
  const body = md.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const fm = G.frontmatter(md) || {};
  const rows = [];
  let cols = null;
  for (const line of body.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('|')) { cols = null; continue; }
    const cells = t.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.some((c) => /^thoại đọc/i.test(c))) { cols = { id: cells.findIndex((c) => /^id$/i.test(c)), ch: cells.findIndex((c) => /^chương/i.test(c)), voice: cells.findIndex((c) => /^thoại/i.test(c)), visual: cells.findIndex((c) => /hình/i.test(c)), ost: cells.findIndex((c) => /^chữ/i.test(c)), role: cells.findIndex((c) => /^vai$/i.test(c)), vi: cells.findIndex((c) => /^dịch/i.test(c)) }; continue; }
    if (!cols || !/^B\d{2,3}$/.test(cells[cols.id] ?? '')) continue;
    rows.push({ id: cells[cols.id], chapter: cols.ch >= 0 ? cells[cols.ch] : '', voice: cells[cols.voice] ?? '', visual: cols.visual >= 0 ? cells[cols.visual] : '', onscreen: cols.ost >= 0 && cells[cols.ost] !== '—' ? cells[cols.ost] : '', role: cols.role >= 0 ? cells[cols.role] : '', vi: cols.vi >= 0 ? cells[cols.vi] : '' });
  }
  const sec = (name) => { const m = body.match(new RegExp(`^##\\s+${name}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'm')); return m ? m[1].trim() : ''; };
  const words = rows.reduce((n, r) => n + r.voice.split(/\s+/).filter(Boolean).length, 0);
  // tiếng Việt: mỗi chữ một âm tiết (giữ cách tính cũ); ngôn ngữ khác đếm âm tiết như studio.mjs estimate-timing
  const syl = lang === 'vi' ? words : rows.reduce((n, r) => n + L.syllableCount(r.voice, lang), 0);
  const title = scriptTitle(body.match(/^#\s+(.+)$/m)?.[1] ?? '', '');
  // phần Lời hứa của skill 03 có cả ghi chú kỹ thuật (DNA, nhịp, giọng) → người dùng thường chỉ cần lời hứa + thông điệp
  const pr = sec('Lời hứa');
  const pick = (re) => (pr.split('\n').map((l) => l.match(/^\s*[-*]\s+\*\*([^*]+?):?\*\*:?\s*(.+)$/)).find((m) => m && re.test(m[1]))?.[2] ?? '').trim();
  const promiseShort = pick(/lời hứa/i) || pr.replace(/^\s*[-*]\s+/gm, '').split('\n')[0].replace(/\*\*/g, '').slice(0, 400);
  return { title, promise: promiseShort, message: pick(/thông điệp/i), promise_full: pr, rows, words, lang, est_sec: Math.round(syl / (Number(fm.speech_rate_sps) || 3.8)), status: fm.gate_status ?? null, notes: fm.gate_notes ?? '' };
}

/** Gói đăng rút gọn: 3 tiêu đề, 3 chữ ảnh bìa, mô tả, tags, bình luận ghim, lưu ý khi đăng. */
export function seoView(md) {
  const fm = G.frontmatter(md) || {};
  const blocks = (name) => [...md.matchAll(new RegExp('```' + name + '\\n([\\s\\S]*?)```', 'g'))].map((m) => m[1].trim());
  const sec = (re) => { const m = md.match(new RegExp(`^##\\s+\\d*\\.?\\s*${re}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'm')); return m ? m[1].trim() : ''; };
  const desc = blocks('yt-description')[0] ?? '';
  // Kênh không nói tiếng Việt: dòng "- Dịch: …" ngay dưới mỗi khối yt-… là bản dịch cho chủ kênh (skill 06) — hiện kèm, không chép lên YouTube
  const DICH = /^\s*[-*]\s*(?:\*\*)?Dịch:?(?:\*\*)?:?\s*/i;
  const trans = (name) => [...md.matchAll(new RegExp('```' + name + '\\n[\\s\\S]*?```((?:\\n[ \\t]*(?:[-*][ \\t]*(?:\\*\\*)?Dịch[^\\n]*)?)*)', 'g'))]
    .map((m) => m[1].split('\n').filter((l) => DICH.test(l)).map((l) => l.replace(DICH, '').trim()).join('\n'));
  const pinnedAll = sec('Bình luận ghim').replace(/^>\s?/gm, '');
  return {
    titles: blocks('yt-title'), thumb_texts: blocks('yt-thumb-text'), description: desc, tags: blocks('yt-tags')[0] ?? '',
    titles_vi: trans('yt-title'), thumb_texts_vi: trans('yt-thumb-text'), description_vi: trans('yt-description')[0] ?? '', tags_vi: trans('yt-tags')[0] ?? '',
    hashtags: (desc.match(/#[\p{L}\p{N}_]+/gu) ?? []).slice(0, 15),
    pinned: pinnedAll.split('\n').filter((l) => !DICH.test(l)).join('\n').trim(),
    pinned_vi: pinnedAll.split('\n').filter((l) => DICH.test(l)).map((l) => l.replace(DICH, '').trim()).join('\n'),
    compliance: sec('Tuân thủ'),
    chosen_title: Number(fm.chosen_title) || null, chosen_thumbnail: Number(fm.chosen_thumbnail) || null, status: fm.gate_status ?? null,
  };
}

// ------------------------------------------------------------ dựng việc ---
const CLAUDE_EXTRA = (ep) => `CHẾ ĐỘ ĐƠN GIẢN (ứng dụng Xưởng Phim) cho tập ${ep}: chủ kênh không theo dõi chi tiết kỹ thuật. Làm TRỌN bước được giao theo đúng lệnh/skill của xưởng; không hỏi lại — chỗ cần quyết thì chọn phương án hợp lý nhất theo hồ sơ kênh (project.json), brief và luật, ghi rõ giả định vào file kết quả. Ủy quyền trước của chủ kênh nằm trong ${AUTO_FILE} của tập (STUDIO_RULES.md mục 4.1) — lệnh \`node _workflows/bin/studio.mjs gate <tập> --require …\` tự tính các chốt được ủy quyền. Không tự đặt approved, không sửa ${AUTO_FILE}.`;

function claudeStep(id, prompt, ep, cfg, role) {
  const c = J.claudeCommand(prompt, cfg, CLAUDE_EXTRA(ep));
  return { id, title: STEP_LABEL[id] ?? id, cmd: c.cmd, args: c.args, format: c.format, role };
}
function imagesPrompt(ep, dir, f) {
  const w = f.sb?.width, h = f.sb?.height;
  const c = consentFor(dir, 'G3');
  return `Tạo đủ ảnh minh họa (B-roll) cho tập ${ep} để dựng bản nháp.
Chủ kênh đã bấm "Duyệt kịch bản" trên ứng dụng lúc ${c?.at ?? '?'} — ủy quyền trước bước sản xuất (STUDIO_RULES.md mục 4.1): được tạo ảnh khi G3 đang chờ duyệt; G3 sẽ được chủ kênh duyệt gộp khi xem bản nháp.
1. Danh sách ảnh còn thiếu: \`node _workflows/bin/studio.mjs assets ${ep}\`.
2. Vẽ theo prompt trong 03_broll_prompts.md, giao vai trò tao_anh theo cách gán hiện tại (\`node _workflows/bin/role_run.mjs tao_anh --ep ${ep}\`; hết hạn mức — mã 6 — thì dự phòng; Codex: \`node _workflows/bin/codex_image.mjs --ep ${ep} --out <file> -i <ảnh tham chiếu>…\`, prompt qua stdin). Giữ nhất quán nhân vật/phong cách theo luật dự án (ảnh tham chiếu).
   Nhân vật tách lớp (assets/cast/*.png của cảnh anim_scene): lớp có trong thư viện tư thế dùng chung của dự án (kinh thánh nhân vật — mục ảnh tham chiếu) thì chép sang, không vẽ lại; tư thế/nhân vật mới vẽ theo 03_cast_prompts.md trên nền magenta, tách bằng \`uv run pipelines/cutout.py <ảnh gốc> --out assets/cast --split --parts <N>\` rồi đổi tên đúng như storyboard ghi.
3. Lưu đúng tên file mà storyboard ghi (assets/broll/…), khổ ${w ?? '?'}×${h ?? '?'}; ảnh gốc giữ ở assets/broll/_goc/. Mở xem từng ảnh: sai rõ (chữ lạ, sai nhân vật, máu, người thật, logo) thì vẽ lại một lần; KHÔNG vẽ lại chỉ vì thẩm mỹ.
4. Cảnh cần clip video (ai_video) mà xưởng không có công cụ tạo video tự động → dùng ảnh tĩnh thay (sửa asset trong storyboard cho khớp, giữ timing).
5. Xong khi \`node _workflows/bin/studio.mjs assets ${ep}\` báo không còn thiếu. Ghi số ảnh đã vẽ (log-usage), cập nhật STATUS.md. Không dựng video — ứng dụng tự dựng bản nháp ngay sau bước này.`;
}

function stageJobSteps(stage, hit, f, cfg, opts = {}) {
  const ep = hit.id, dir = hit.dir;
  const uv = T.findTool('uv') || 'uv';
  const node = process.execPath;
  const todo = stageSteps(stage, f, {}).filter((s) => !s.done).map((s) => s.id);
  const has = (id) => opts.all || todo.includes(id);
  const steps = [];
  if (stage === 'script') {
    if (has('analyze_sample') && f.brief.mode === 'A') steps.push(claudeStep('analyze_sample', `/analyze-sample ${f.brief.sample_url} ${ep}`, ep, cfg, 'phan_tich_mau'));
    if (has('research') && f.brief.mode !== 'A') steps.push(claudeStep('research', `/research ${ep}`, ep, cfg, 'nghien_cuu'));
    if (has('make_script')) steps.push(claudeStep('make_script', `/make-script ${ep}`, ep, cfg, 'bien_kich'));
  } else if (stage === 'draft') {
    if (has('voice')) {
      if (voiceMode(hit.project) === 'tts') steps.push({ id: 'voice', title: 'Lồng tiếng AI (ElevenLabs)', cmd: uv, args: ['run', 'pipelines/elevenlabs_tts.py', 'synth', '--ep', ep], env_keys: ['ELEVENLABS_API_KEY'], role: 'giong_doc' });
      steps.push({ id: 'voice', title: 'Đồng bộ giọng với kịch bản', cmd: uv, args: ['run', 'pipelines/audio_sync.py', '--ep', ep], role: 'giong_doc' });
    }
    if (has('voice') || has('storyboard')) steps.push(claudeStep('storyboard', `/build-storyboard ${ep}`, ep, cfg, 'dung_storyboard'));
    if (has('voice') || has('storyboard') || has('images')) steps.push(claudeStep('images', imagesPrompt(ep, dir, f), ep, cfg, 'tao_anh'));
    steps.push({ id: 'render_draft', title: 'Dựng bản nháp', cmd: node, args: ['scripts/render.mjs', ep], cwd: 'studio_remotion', role: 'dung_video' });
  } else if (stage === 'publish') {
    if (has('render_final')) steps.push({ id: 'render_final', title: 'Dựng bản cuối + master -14 LUFS', cmd: node, args: ['scripts/render.mjs', ep, '--final'], cwd: 'studio_remotion', role: 'dung_video' });
    if (has('seo')) steps.push(claudeStep('seo', `/pack-seo ${ep}`, ep, cfg, 'seo'));
    if (has('seo') || has('thumbs')) steps.push({ id: 'thumbs', title: 'Làm 3 ảnh bìa', cmd: node, args: ['scripts/render.mjs', ep, '--thumbs'], cwd: 'studio_remotion', role: 'dung_video' });
  }
  return steps;
}

function launchStage(hit, stage, steps, title) {
  const busy = J.busyFor(hit.id);
  if (busy) throw err(`Video này đang có việc chạy (${busy.title}) — chờ xong hoặc dừng việc đó trước`);
  if (!steps.length) throw err('Không còn bước nào cần chạy');
  return J.launch({ kind: 'pipeline', title, ep: hit.id, project: hit.project, pipeline: { stage, mode: 'don_gian' }, steps });
}

/** Chạy (tiếp) chặng hiện tại: chỉ các bước chưa xong. */
export function resume(epArg) {
  const hit = P.resolveEpisode(epArg);
  const s = simpleState(hit.id, { light: true });
  if (!['script', 'draft', 'publish'].includes(s.stage)) throw err('Video không ở chặng chạy được');
  if (s.status === 'running') throw err('Đang chạy rồi');
  if (s.status === 'need_voice') throw err('Cần tải file thu âm lên trước');
  if (s.status === 'review') throw err('Chặng này đã xong — xem kết quả và duyệt, hoặc yêu cầu sửa');
  // Bấm "Tiếp tục" = chủ kênh cho phép xưởng tự làm các bước còn lại của chặng (video tạo ở chế độ chuyên gia chưa có ủy quyền)
  if (s.stage === 'script' && !consentFor(hit.dir, 'G1')) addConsent(hit.dir, 'kich_ban');
  if (s.stage === 'draft' && !consentFor(hit.dir, 'G3') && G.readGate(hit.dir, 'G3').status !== 'approved') addConsent(hit.dir, 'ban_nhap');
  patchAuto(hit.dir, (a) => { a.stage = s.stage; a.mode = 'don_gian'; });
  const f = facts(hit.dir, hit.id);
  const steps = stageJobSteps(s.stage, hit, f, R.loadConfig());
  return launchStage(hit, s.stage, steps, `${STAGE_NAME[s.stage]} — ${s.title}`);
}

// ------------------------------------------------- thao tác của người dùng ---
function decideOrThrow(req) {
  const r = G.decide({ ...req, confirm: true });
  if (!r.ok) throw err(`${req.gate}: ${r.error}`);
  return r;
}
const NOTE = (what) => `Duyệt gộp ở chế độ đơn giản: chủ kênh bấm "${what}" trên ứng dụng Xưởng Phim (${nowIso().replace('T', ' ')}).`;

const slugOf = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
export function suggestEpId(project, idea) {
  const nums = P.listEpisodes(project).map((e) => Number(e.id.match(/^ep(\d+)/)?.[1] ?? 0));
  const n = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0');
  const words = slugOf(idea).split('_').filter(Boolean).slice(0, 6).join('_').slice(0, 36).replace(/_$/, '') || 'video';
  let id = `ep${n}_${words}`, k = 2;
  while ((() => { try { P.findEpisode(id); return true; } catch { return false; } })()) id = `ep${n}_${words}_${k++}`;
  return id;
}
function shortTitle(idea) {
  const first = String(idea).trim().split(/(?<=[.?!])\s|\n/)[0].trim();
  return (first.length > 90 ? first.slice(0, 87).replace(/\s+\S*$/, '') + '…' : first).replace(/[|]/g, '/');
}

/**
 * Gửi ý tưởng (thao tác của chủ kênh): tạo tập, điền brief, duyệt G0, ủy quyền "kich_ban", chạy chặng kịch bản.
 * @param deps.createEpisode hàm tạo tập của máy chủ (studio new-ep + dòng STATUS)
 */
export function submitIdea({ project, idea, format, duration, sample_url, title }, deps) {
  const pj = P.loadProject(project);
  if (pj.gate?.status !== 'approved') throw err('Kênh chưa xác nhận hồ sơ — mở trang kênh và bấm "Xác nhận hồ sơ kênh"');
  const text = String(idea ?? '').trim();
  if (text.length < 8) throw err('Viết ý tưởng rõ hơn một chút (ít nhất một câu)');
  const fmt = format && (pj.formats ?? []).includes(format) ? format : (pj.formats ?? [])[0];
  if (!fmt) throw err('Kênh chưa có kiểu phim');
  const fj = P.loadFormat(fmt);
  const url = String(sample_url ?? '').trim();
  if (url && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(url)) throw err('Link video mẫu phải là link YouTube (https://…)');
  const dur = Number(duration) || fj.duration_sec?.default || (fj.storyboard_format === 'short' ? 60 : 420);
  if (fj.duration_sec?.max && dur > fj.duration_sec.max) throw err(`${fj.name} dài tối đa ${fj.duration_sec.max} giây`);
  const name = String(title ?? '').trim() || shortTitle(text);
  const ep = suggestEpId(project, name);
  deps.createEpisode({ project, ep_id: ep, title: name, format: fmt });
  const hit = P.resolveEpisode(ep);
  const bf = path.join(hit.dir, G.GATE_FILES.G0);
  let b = read(bf);
  b = G.fmSet(b, 'topic', name);
  b = G.fmSet(b, 'mode', url ? 'A' : 'B');
  b = G.fmSet(b, 'sample_url', url || null);
  b = G.fmSet(b, 'target_duration_sec', dur);
  b = G.fmSet(b, 'format', fj.storyboard_format);
  const one = text.replace(/\r?\n+/g, ' ').replace(/\|/g, '/');
  b = b.replace(/^(- \*\*Ý tưởng \/ câu hỏi trung tâm:\*\*) .*$/m, `$1 ${one}`);
  if (url) { b = b.replace(/^(- \*\*Link:\*\*) .*$/m, `$1 ${url}`); b = b.replace(/^(- \*\*Chủ đề của MÌNH sẽ kể bằng cấu trúc đó:\*\*) .*$/m, `$1 ${one}`); }
  b = b.replace(/(## 8\. Câu hỏi mở[^\n]*\n)/, `$1\n- Tạo bằng **chế độ đơn giản** của ứng dụng (${nowIso().slice(0, 10)}): chủ kênh chỉ gửi ý tưởng ở mục 2. Các mục còn [ĐIỀN] — AI tự chọn theo hồ sơ kênh (project.json) và ghi rõ giả định.\n`);
  fs.writeFileSync(bf, b, 'utf8');
  decideOrThrow({ ep, gate: 'G0', action: 'approve', note: `Chủ kênh gửi ý tưởng trên ứng dụng Xưởng Phim (chế độ đơn giản): "${one.slice(0, 300)}"` });
  patchAuto(hit.dir, (a) => { Object.assign(a, { mode: 'don_gian', stage: 'script', idea: text, created: a.created ?? nowIso() }); });
  addConsent(hit.dir, 'kich_ban');
  const f = facts(hit.dir, ep);
  const job = launchStage(hit, 'script', stageJobSteps('script', hit, f, R.loadConfig()), `Kịch bản — ${name}`);
  return { ok: true, ep, job: job.id };
}

/** Chủ kênh duyệt kịch bản → G1 + G2, ủy quyền "ban_nhap", chạy chặng bản nháp. */
export function approveScript(epArg) {
  const hit = P.resolveEpisode(epArg);
  const f = facts(hit.dir, hit.id);
  if (J.busyFor(hit.id)) throw err('Đang có việc chạy cho video này — chờ xong đã');
  if (!submitted(st(f, 'G2'))) throw err('Kịch bản chưa viết xong');
  if (!submitted(st(f, 'G1'))) throw err('Hồ sơ nghiên cứu chưa xong');
  const done = [];
  if (st(f, 'G1') !== 'approved') { decideOrThrow({ ep: hit.id, gate: 'G1', action: 'approve', note: NOTE('Duyệt kịch bản') }); done.push('G1'); }
  if (st(f, 'G2') !== 'approved') { decideOrThrow({ ep: hit.id, gate: 'G2', action: 'approve', note: NOTE('Duyệt kịch bản') }); done.push('G2'); }
  addConsent(hit.dir, 'ban_nhap');
  patchAuto(hit.dir, (a) => { a.stage = 'draft'; a.mode = 'don_gian'; });
  if (voiceMode(hit.project) === 'human' && !facts(hit.dir, hit.id).voice.length) return { ok: true, done, need_voice: true };
  const g = facts(hit.dir, hit.id);
  const job = launchStage(hit, 'draft', stageJobSteps('draft', hit, g, R.loadConfig()), `Bản nháp — ${displayTitle(hit.dir, hit.id, g) || hit.id}`);
  return { ok: true, done, job: job.id };
}

/** Chủ kênh duyệt bản nháp, bấm Xuất bản → G1–G3 (nếu chưa) + G4, chạy chặng xuất bản. */
export function publish(epArg) {
  const hit = P.resolveEpisode(epArg);
  if (J.busyFor(hit.id)) throw err('Đang có việc chạy cho video này — chờ xong đã');
  const f = facts(hit.dir, hit.id);
  const draft = f.drafts[0];
  if (!draft) throw err('Chưa có bản nháp');
  const done = [];
  for (const g of ['G1', 'G2', 'G3']) {
    const s = st(f, g);
    if (s === 'approved') continue;
    if (s === 'missing') throw err(`Thiếu ${G.GATE_FILES[g]}`);
    decideOrThrow({ ep: hit.id, gate: g, action: 'approve', note: NOTE('Xuất bản') + (g === 'G3' ? ' Chủ kênh đã xem bản nháp dựng từ phân cảnh này.' : '') });
    done.push(g);
  }
  decideOrThrow({ ep: hit.id, gate: 'G4', action: 'approve', render_file: draft.name, note: NOTE('Xuất bản') });
  done.push('G4');
  patchAuto(hit.dir, (a) => { a.stage = 'publish'; a.mode = 'don_gian'; });
  const g = facts(hit.dir, hit.id);
  const job = launchStage(hit, 'publish', stageJobSteps('publish', hit, g, R.loadConfig()), `Xuất bản — ${displayTitle(hit.dir, hit.id, g) || hit.id}`);
  return { ok: true, done, job: job.id };
}

/** Chủ kênh chọn tiêu đề + ảnh bìa → duyệt G5. */
export function finalize(epArg, { title, thumbnail }) {
  const hit = P.resolveEpisode(epArg);
  if (J.busyFor(hit.id)) throw err('Đang có việc chạy cho video này — chờ xong đã');
  const t = Number(title), th = Number(thumbnail);
  if (![1, 2, 3].includes(t) || ![1, 2, 3].includes(th)) throw err('Chọn một tiêu đề và một ảnh bìa');
  decideOrThrow({ ep: hit.id, gate: 'G5', action: 'approve', choices: { chosen_title: t, chosen_thumbnail: th }, note: `Chủ kênh chọn tiêu đề ${t} + ảnh bìa ${th} và chốt gói đăng trên ứng dụng Xưởng Phim (chế độ đơn giản).` });
  patchAuto(hit.dir, (a) => { a.stage = 'done'; a.finalized_at = nowIso(); });
  return { ok: true };
}

/** Chủ kênh yêu cầu sửa (kịch bản / bản nháp / gói đăng) bằng lời. */
export function revise(epArg, { stage, text }) {
  const hit = P.resolveEpisode(epArg);
  const ask = String(text ?? '').trim();
  if (ask.length < 4) throw err('Ghi rõ bạn muốn sửa gì');
  if (J.busyFor(hit.id)) throw err('Đang có việc chạy cho video này — chờ xong đã');
  const f = facts(hit.dir, hit.id);
  const cfg = R.loadConfig();
  const ep = hit.id;
  const cur = currentStage(readAuto(hit.dir), f, publishedOf(hit.project, ep));
  if (stage !== cur) throw err(`Video đang ở chặng "${STAGE_NAME[cur]}"`);
  patchAuto(hit.dir, (a) => { (a.requests ??= []).push({ at: nowIso(), stage, text: ask }); });
  const quote = ask.replace(/\s+/g, ' ');
  if (stage === 'script') {
    if (st(f, 'G2') === 'missing') throw err('Chưa có kịch bản để sửa');
    const r = G.decide({ ep, gate: 'G2', action: 'return', note: ask, confirm: true });
    if (!r.ok) throw err(r.error);
    const steps = [claudeStep('revise_script', `Chủ kênh đọc kịch bản tập ${ep} và yêu cầu sửa: «${quote}».
Sửa 02_script_voice.md theo đúng yêu cầu (skill 03 — đọc lại toàn bộ file skill; giữ mọi luật, lời hứa ở hook; mọi số liệu vẫn phải truy được về 01_research_or_dna.md — cần số liệu mới thì bổ sung nghiên cứu và bảng số liệu trước). Soát lại toàn bài, đặt gate_status: review, cập nhật STATUS.md. Không tự duyệt.`, ep, cfg, 'bien_kich')];
    return { ok: true, job: launchStage(hit, 'script', steps, `Sửa kịch bản — ${displayTitle(hit.dir, ep, f) || ep}`).id };
  }
  if (stage === 'draft') {
    const draft = f.drafts[0]?.name ?? '(chưa có)';
    const steps = [
      claudeStep('revise_draft', `Chủ kênh xem bản nháp renders/${draft} của tập ${ep} và yêu cầu sửa: «${quote}».
Chủ kênh đã ủy quyền chặng bản nháp (autopilot.json, STUDIO_RULES.md mục 4.1) — yêu cầu này là chỉ thị của chủ kênh. Xác định cần sửa ở đâu rồi sửa đúng chỗ theo skill tương ứng (đọc lại file skill):
- lời thoại → sửa 02_script_voice.md (về review), tạo lại giọng: \`uv run pipelines/elevenlabs_tts.py synth --ep ${ep}\` (kênh tự thu thì báo cần thu lại các khối đã đổi) rồi \`uv run pipelines/audio_sync.py --ep ${ep}\`, và khớp lại storyboard;
- phân cảnh / chữ trên màn hình / nhịp / chuyển cảnh → sửa 03_storyboard.json (validate);
- ảnh minh họa → vẽ lại đúng ảnh cần đổi (vai trò tao_anh, như bước vẽ ảnh);
- màu, font, kiểu dựng → theme/tham số dựng của tập.
File đã duyệt mà sửa thì đặt về review (luật 4). Không dựng video — ứng dụng tự dựng bản nháp mới ngay sau bước này. Cập nhật STATUS.md.`, ep, cfg, 'dung_video'),
      { id: 'render_draft', title: 'Dựng lại bản nháp', cmd: process.execPath, args: ['scripts/render.mjs', ep], cwd: 'studio_remotion', role: 'dung_video' },
    ];
    return { ok: true, job: launchStage(hit, 'draft', steps, `Sửa bản nháp — ${displayTitle(hit.dir, ep, f) || ep}`).id };
  }
  if (stage === 'publish') {
    const steps = [
      claudeStep('revise_publish', `Chủ kênh xem gói đăng (04_youtube_seo.md) và 3 ảnh bìa của tập ${ep}, yêu cầu sửa: «${quote}».
Sửa 04_youtube_seo.md theo yêu cầu (skill 06 — giữ nguyên tên các khối yt-title ×3, yt-thumb-text ×3, yt-description, yt-tags; chữ ảnh bìa ≤ 5 từ), chạy \`node _workflows/bin/studio.mjs seo-check ${ep}\` phải ĐẠT, đặt gate_status: review, cập nhật STATUS.md. Không dựng ảnh bìa — ứng dụng tự làm lại ngay sau bước này.`, ep, cfg, 'seo'),
      { id: 'thumbs', title: 'Làm lại 3 ảnh bìa', cmd: process.execPath, args: ['scripts/render.mjs', ep, '--thumbs'], cwd: 'studio_remotion', role: 'dung_video' },
    ];
    return { ok: true, job: launchStage(hit, 'publish', steps, `Sửa gói đăng — ${displayTitle(hit.dir, ep, f) || ep}`).id };
  }
  throw err('Chặng này không sửa được bằng lời');
}

/** Đổi ảnh nền của ảnh bìa số n rồi dựng lại riêng ảnh đó. */
export function setThumbBg(epArg, { n, image }) {
  const hit = P.resolveEpisode(epArg);
  const k = Number(n);
  if (![1, 2, 3].includes(k)) throw err('Ảnh bìa số 1–3');
  const img = String(image ?? '');
  if (!/^assets\/broll\/[^/]+\.(png|jpe?g|webp)$/i.test(img) || !fs.existsSync(path.join(hit.dir, img))) throw err('Chọn một ảnh minh họa của video');
  if (J.busyFor(hit.id)) throw err('Đang có việc chạy cho video này — chờ xong đã');
  patchAuto(hit.dir, (a) => { a.thumbs_bg = { ...(a.thumbs_bg ?? {}), [k]: img }; });
  return { ok: true, job: J.launch({ kind: 'pipeline', title: `Làm lại ảnh bìa ${k}`, ep: hit.id, project: hit.project, pipeline: { stage: 'publish', mode: 'don_gian' }, steps: [{ id: 'thumbs', title: `Làm lại ảnh bìa ${k}`, cmd: process.execPath, args: ['scripts/render.mjs', hit.id, '--thumbs', '--only', String(k)], cwd: 'studio_remotion', role: 'dung_video' }] }).id };
}

/** Chủ kênh đánh dấu đã đăng (không phải chốt duyệt — chỉ cập nhật bảng tiến độ). */
export function markPublished(epArg, { url }) {
  const hit = P.resolveEpisode(epArg);
  const f = P.statusFile(hit.project);
  const md = read(f);
  const lines = md.split('\n');
  const i = lines.findIndex((l) => /^\|\s*T-\d+/.test(l) && l.includes(hit.id));
  const link = String(url ?? '').trim();
  if (link && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(link)) throw err('Link phải là link YouTube');
  if (i >= 0) {
    const c = lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((x) => x.trim());
    while (c.length < 7) c.push('');
    c[2] = 'Đã đăng'; c[3] = 'Chủ kênh'; c[4] = '✅ Xong'; c[5] = G.today(); c[6] = `Đã đăng${link ? ` ${link}` : ''} · ${c[6]}`;
    lines[i] = `| ${c.join(' | ')} |`;
  }
  const h = lines.findIndex((l) => /^## Nhật ký/.test(l));
  if (h >= 0) { let k = h + 1; while (k < lines.length && !/^- /.test(lines[k]) && !/^## /.test(lines[k])) k++; lines.splice(k, 0, `- ${G.today()} · Chủ kênh (ứng dụng Xưởng Phim) · Đã đăng \`${hit.id}\`${link ? ` — ${link}` : ''}.`); }
  fs.writeFileSync(f, lines.join('\n'), 'utf8');
  patchAuto(hit.dir, (a) => { a.published_at = nowIso(); if (link) a.youtube_url = link; });
  return { ok: true };
}
// Tải file thu âm (kênh tự thu): máy chủ ghi thẳng xuống đĩa theo luồng — uploadVoice() trong server.mjs
