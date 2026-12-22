// =============================================================================
// expert.js — CHẾ ĐỘ CHUYÊN GIA của ứng dụng Xưởng Phim: đủ mọi bước, chốt G0–G5, vai trò AI, khóa, việc nền
// Trang: Tổng quan · Dự án · Tạo dự án (trình hướng dẫn) · Tập (các bước + duyệt) ·
//        Vai trò AI · Khóa API · Việc nền · Kiểm tra máy · Hướng dẫn
// =============================================================================
import { main, $, $$, esc, inline, fmtDate, dur, size, foldVi, api, toast, fail, modal, confirmBox, askText, mdRender, live, stopLive } from './core.js';
const GATE_ICON = { approved: '✅ Đã duyệt', review: '👀 Chờ duyệt', draft: '⏳ Nháp', changes_requested: '↩️ Trả về', missing: '· Chưa có', '—': '—', unknown: '? Không rõ' };
const chip = (st, text) => `<span class="chip ${esc(st)}">${esc(text ?? GATE_ICON[st] ?? st)}</span>`;

// ------------------------------------------------------------ khung + điều hướng ---
let S = null; // trạng thái chung (/api/state) cho thanh bên
export async function refreshState() { try { S = await api('/api/state'); renderNav(); } catch { /* máy chủ tắt */ } }
export function renderNav() {
  if (!S) return;
  const h = location.hash || '#/';
  const on = (p) => (h === p || (p !== '#/' && h.startsWith(p)) ? 'on' : '');
  const revCount = S.reviews.filter((r) => r.gate !== 'P0' || r.status === 'review').length;
  const runCount = S.running.length;
  $('#nav').innerHTML = `
    <a href="#/" class="${on('#/') && h === '#/' ? 'on' : ''}"><span>🏠 Tổng quan</span>${revCount ? `<span class="badge" title="Cần bạn duyệt">${revCount}</span>` : ''}</a>
    <div class="sec">Dự án</div>
    ${S.projects.map((p) => `<a class="sub ${on('#/du-an/' + p.id)}" href="#/du-an/${p.id}"><span>${esc(p.name)}</span>${p.p0 !== 'approved' ? '<span class="badge gray">P0</span>' : `<span class="faint small">${p.episodes.length}</span>`}</a>`).join('')}
    <a class="sub ${on('#/tao-du-an')}" href="#/tao-du-an"><span>＋ Tạo dự án</span></a>
    <div class="sec">Xưởng</div>
    <a href="#/vai-tro" class="${on('#/vai-tro')}"><span>🤖 Vai trò AI</span></a>
    <a href="#/khoa" class="${on('#/khoa')}"><span>🔑 Khóa API</span></a>
    <a href="#/viec" class="${on('#/viec')}"><span>⚙️ Việc nền</span>${runCount ? `<span class="badge" style="background:var(--run)">${runCount}</span>` : ''}</a>`;
}
export const ROUTES = [
  [/^#\/?$/, viewHome],
  [/^#\/du-an\/([a-z][a-z0-9_]+)(?:\/([a-z-]+))?$/, viewProject],
  [/^#\/tao-du-an$/, viewWizard],
  [/^#\/tap\/(ep[0-9]{2,3}_[a-z0-9_]+)$/, viewEpisode],
  [/^#\/vai-tro(?:\/([a-z][a-z0-9_]+))?$/, viewRoles],
  [/^#\/khoa$/, viewKeys],
  [/^#\/viec(?:\/([a-z0-9]+))?$/, viewJobs],
  [/^#\/may$/, viewDoctor],
  [/^#\/huong-dan$/, viewHelp],
];

// ---------------------------------------------------------------- Tổng quan ---
async function viewHome() {
  const draw = async () => {
    S = await api('/api/state'); renderNav();
    const now = Date.now();
    const reviews = S.reviews;
    const PN = (id) => (id === '_studio' ? 'Xưởng' : S.projects.find((p) => p.id === id)?.name ?? id);
    main.innerHTML = `
      <div class="page-head"><div><h1>Tổng quan</h1><p class="sub-h">${S.projects.length} dự án · ${S.projects.reduce((n, p) => n + p.episodes.length, 0)} tập · cập nhật ${new Date(S.now).toLocaleTimeString('vi-VN')}</p></div>
        <div class="row"><a class="btn" href="#/huong-dan">Hướng dẫn nhanh</a><a class="btn primary" href="#/tao-du-an">＋ Tạo dự án</a></div></div>
      ${!S.projects.length ? `<div class="card"><h2 style="margin-top:0">Chào mừng đến Xưởng Phim 👋</h2><p>Xưởng chưa có dự án nào. Mỗi dự án là một kênh YouTube: hồ sơ kênh, phong cách, giọng đọc, các tập.</p><ol><li>Vào <a href="#/may">Kiểm tra máy</a> xem đủ công cụ chưa.</li><li>Lưu khóa API ở <a href="#/khoa">Khóa API</a> (nếu dùng API chính thức).</li><li><a href="#/tao-du-an">Tạo dự án đầu tiên</a> — trình hướng dẫn có gợi ý và ví dụ cho từng ô.</li></ol></div>` : ''}
      ${reviews.length ? `<h2>Cần bạn duyệt (${reviews.length})</h2><div class="card">${reviews.map((r) => `<div class="row spread" style="padding:6px 0;border-bottom:1px solid var(--line)"><div>${chip(r.gate === 'P0' ? r.status : 'review', r.gate + ' · ' + r.name)} <b>${esc(r.ep ? r.title || r.ep : r.project_name)}</b> <span class="faint small">${esc(r.ep ? r.project_name + ' · ' + r.ep : 'hồ sơ dự án')}</span></div><a class="btn small" href="${r.ep ? '#/tap/' + r.ep : '#/du-an/' + r.project + '/ho-so'}">Xem & duyệt →</a></div>`).join('')}</div>` : ''}
      ${S.running.length ? `<h2>Đang chạy</h2>${S.running.map((r) => `<div class="card row"><span class="spin"></span><div style="flex:1"><b>${esc(r.title)}</b><div class="faint small">${esc([r.ep, r.role ? 'vai trò ' + r.role : '', r.model].filter(Boolean).join(' · '))}</div></div><b class="small">${dur(now - r.started * 1000)}</b>${r.job ? `<a class="btn small" href="#/viec/${r.job}">Nhật ký</a>` : ''}</div>`).join('')}` : ''}
      ${S.projects.length ? `<h2>Dự án</h2><div class="grid">${S.projects.map((p) => {
        const pend = p.episodes.reduce((n, e) => n + e.gates.filter((g) => g.status === 'review').length, 0);
        return `<div class="card link" onclick="location.hash='#/du-an/${p.id}'"><div class="row spread"><b style="font-size:16px">${esc(p.name)}</b>${chip(p.p0, p.p0 === 'approved' ? 'P0 ✅' : 'P0 ' + (GATE_ICON[p.p0] ?? p.p0))}</div><div class="muted small" style="margin:4px 0 8px">${esc(p.niche || '—')}</div><div class="row small"><span class="chip">${p.episodes.length} tập</span>${pend ? `<span class="chip review">${pend} chờ duyệt</span>` : ''}${p.formats.map((f) => `<span class="chip">${esc(f)}</span>`).join('')}</div></div>`;
      }).join('')}<a class="card add" href="#/tao-du-an">＋ Tạo dự án mới</a></div>` : ''}
      ${S.history.length ? `<h2>Vừa xong</h2><div class="card"><table>${S.history.map((h) => `<tr><td style="width:24px">${h.rc === 0 ? '✓' : '✗'}</td><td>${esc(h.title ?? h.kind)}<div class="faint small">${esc([h.ep, h.role ? 'vai trò ' + h.role : '', h.kind].filter(Boolean).join(' · '))}</div></td><td class="small muted">${h.ended && h.started ? dur((h.ended - h.started) * 1000) : ''}</td><td class="small muted">${fmtDate(h.ended)}</td></tr>`).join('')}</table></div>` : ''}
      <details style="margin-top:22px"><summary>Bảng tác vụ & nhật ký của xưởng</summary>
        <div class="card tbl" style="margin-top:10px"><table><tr><th>ID</th><th>Nơi</th><th>Tác vụ</th><th>Phụ trách</th><th>Trạng thái</th></tr>${[...S.studio.tasks, ...S.projects.flatMap((p) => p.tasks)].map((t) => `<tr><td>${esc(t.id)}</td><td><span class="chip">${esc(PN(t.scope))}</span></td><td>${inline(t.task)}</td><td>${esc(t.owner)}</td><td style="white-space:nowrap">${esc(t.status)}</td></tr>`).join('')}</table></div>
        <div class="card"><ul>${[...S.studio.log, ...S.projects.flatMap((p) => p.log)].sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order).slice(0, 25).map((l) => `<li><span class="chip">${esc(PN(l.scope))}</span> ${inline(l.text)}</li>`).join('')}</ul></div>
      </details>`;
  };
  await draw();
  live(draw, 5000);
}

// -------------------------------------------------------------- trường hồ sơ ---
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); let x = o; for (const k of ks.slice(0, -1)) x = x[k] ??= {}; x[ks.at(-1)] = v; }
const isBlank = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'string' && /^\[ĐIỀN/.test(v));
function fieldsBySchema(schema) {
  const steps = {};
  for (const [k, def] of Object.entries(schema.properties)) {
    const w = def['x-wizard'];
    if (!w) continue;
    const st = (steps[w.step] ??= { step: w.step, title: w.title, desc: '', hint: '', fields: [] });
    if (def.type === 'object' && def.properties && k !== 'roles') {
      st.desc = def.description ?? ''; st.hint = def['x-hint'] ?? '';
      for (const [sk, sd] of Object.entries(def.properties)) st.fields.push({ path: `${k}.${sk}`, def: sd, required: (def.required ?? []).includes(sk) });
    } else st.fields.push({ path: k, def, required: (schema.required ?? []).includes(k) });
  }
  return Object.values(steps).sort((a, b) => a.step - b.step);
}
const typesOf = (d) => (Array.isArray(d.type) ? d.type : d.type ? [d.type] : []);
const LONG = /audience|niche|visual|style_anchor|cta|tone/;
function fieldHtml(f, value, others = [], opts = {}) {
  const d = f.def, id = 'f_' + f.path.replace(/\./g, '__');
  const types = typesOf(d);
  let input;
  if (opts.readonly) input = `<input id="${id}" value="${esc(value ?? '')}" disabled>`;
  else if (d.enum) input = `<select id="${id}" data-path="${f.path}" data-kind="enum">${d.enum.map((x) => `<option ${x === value ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  else if (opts.options) input = `<select id="${id}" data-path="${f.path}" data-kind="${types.includes('null') ? 'nstring' : 'string'}">${opts.options.map(([v, l]) => `<option value="${esc(v)}" ${v === (value ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (types.includes('boolean')) input = `<label class="row"><input type="checkbox" id="${id}" data-path="${f.path}" data-kind="bool" ${value ? 'checked' : ''}> Bật</label>`;
  else if (types.includes('number') || types.includes('integer')) input = `<input type="number" step="any" id="${id}" data-path="${f.path}" data-kind="number" value="${esc(value ?? '')}">`;
  else if (types.includes('array')) input = `<textarea id="${id}" data-path="${f.path}" data-kind="lines" placeholder="Mỗi dòng một mục" style="min-height:70px">${esc((value ?? []).join('\n'))}</textarea>`;
  else if (LONG.test(f.path)) input = `<textarea id="${id}" data-path="${f.path}" data-kind="${types.includes('null') ? 'nstring' : 'string'}" style="min-height:64px">${esc(value ?? '')}</textarea>`;
  else input = `<input id="${id}" data-path="${f.path}" data-kind="${types.includes('null') ? 'nstring' : 'string'}" value="${esc(value ?? '')}">`;
  const ex = (d.examples ?? []).filter((x) => typeof x !== 'object' || Array.isArray(x));
  const blank = typeof value === 'string' && /\[ĐIỀN/.test(value);
  return `<label class="fld"><b>${esc(opts.label ?? f.path.split('.').at(-1))}${f.required ? ' <span class="req">*</span>' : ''} <code class="faint">${esc(f.path)}</code></b>
    <div class="hint">${esc(d.description ?? '')}${d['x-hint'] ? `<br>💡 ${esc(d['x-hint'])}` : ''}</div>
    ${input}${blank ? '<div class="hint" style="color:var(--rev)">Ô này còn chờ điền.</div>' : ''}
    ${!opts.readonly && ex.length ? `<div class="examples">Ví dụ: ${ex.map((x) => `<span class="ex" data-fill="${id}" data-val="${esc(Array.isArray(x) ? x.join('\n') : x)}">${esc(Array.isArray(x) ? x.join(', ') : x)}</span>`).join('')}</div>` : ''}
    ${others.length ? `<div class="examples">${others.map((o) => `<span class="ex" data-fill="${id}" data-val="${esc(Array.isArray(o.v) ? o.v.join('\n') : o.v)}" title="Lấy theo dự án ${esc(o.name)}">${esc(o.name)}: ${esc(String(Array.isArray(o.v) ? o.v.join(', ') : o.v).slice(0, 60))}</span>`).join('')}</div>` : ''}
  </label>`;
}
function readField(el) {
  const k = el.dataset.kind;
  if (k === 'bool') return el.checked;
  if (k === 'number') return el.value === '' ? undefined : Number(el.value);
  if (k === 'lines') return el.value.split('\n').map((s) => s.trim()).filter(Boolean);
  if (k === 'nstring') return el.value.trim() === '' ? null : el.value.trim();
  return el.value.trim();
}
function bindFields(root, target, onChange) {
  root.addEventListener('input', (ev) => { const el = ev.target.closest('[data-path]'); if (!el) return; const v = readField(el); if (v !== undefined) setPath(target, el.dataset.path, v); onChange?.(); });
  root.addEventListener('change', (ev) => { const el = ev.target.closest('[data-path]'); if (!el) return; const v = readField(el); if (v !== undefined) setPath(target, el.dataset.path, v); onChange?.(); });
  root.addEventListener('click', (ev) => { const x = ev.target.closest('.ex[data-fill]'); if (!x) return; const el = document.getElementById(x.dataset.fill); if (!el) return; el.value = x.dataset.val; el.dispatchEvent(new Event('input', { bubbles: true })); });
}

// --------------------------------------------------------------- Tạo dự án ---
const WKEY = 'xuongphim_wizard_v1';
async function viewWizard() {
  const meta = await api('/api/wizard');
  const steps = fieldsBySchema(meta.schema);
  const W = JSON.parse(localStorage.getItem(WKEY) || 'null') ?? { step: 0, a: { channel: { language: 'vi' }, formats: [meta.formats.find((f) => f.status === 'active')?.id].filter(Boolean), style: { theme: 'default', reference_images: [] }, characters: [], voice: { mode: 'tts', provider: 'elevenlabs', speech_rate_sps: 3.8 }, dna_default: null, youtube: { analytics: false, token_file: null }, roles: {} } };
  const save = () => localStorage.setItem(WKEY, JSON.stringify(W));
  const others = (p) => meta.examples.map((e) => ({ name: e.name || e.id, v: getPath(e, p) })).filter((o) => !isBlank(o.v) && typeof o.v !== 'object' || Array.isArray(o.v) && o.v.length);
  const total = steps.length + 1;
  function stepBody(st) {
    const a = W.a;
    const F = (path, opts) => { const f = st.fields.find((x) => x.path === path); return f ? fieldHtml(f, getPath(a, path), opts?.noOthers ? [] : others(path), opts) : ''; };
    switch (st.step) {
      case 1: return `${F('name', { label: 'Tên kênh / dự án', noOthers: true })}${F('project_id', { label: 'Mã dự án (tự gợi ý từ tên)', noOthers: true })}<div class="hint">Mã dùng làm tên thư mục <code>projects/&lt;mã&gt;/</code>, không đổi được sau khi có tập.</div>`;
      case 3: return `<div class="grid">${meta.formats.map((f) => `<label class="opt ${a.formats.includes(f.id) ? 'on' : ''}"><div class="row spread"><b>${esc(f.name)}</b><input type="checkbox" data-format="${f.id}" ${a.formats.includes(f.id) ? 'checked' : ''} ${f.status === 'deprecated' ? 'disabled' : ''}></div><div class="small muted">${esc(f.aspect)} · ${f.duration.min}–${f.duration.max ?? '∞'} giây · ${esc(f.status)}</div><p class="small">${esc(f.description)}</p>${f.suits ? `<div class="small">✔ Hợp với: ${esc(f.suits)}</div>` : ''}${f.effort ? `<div class="small muted">⏱ ${esc(f.effort)}</div>` : ''}</label>`).join('')}</div><div class="hint" style="margin-top:10px">💡 ${esc(meta.schema.properties.formats['x-hint'] ?? '')}</div>`;
      case 4: return `${F('style.visual')}${F('style.theme', { options: meta.themes.map((t) => [t.id, `${t.id} — ${t.description}`]), noOthers: true })}${F('style.style_anchor', { label: 'Chuỗi phong cách (tiếng Anh) gắn vào mọi prompt ảnh' })}<details><summary>Nâng cao: ảnh tham chiếu, trỏ tới kinh thánh nhân vật</summary>${F('style.style_anchor_ref', { noOthers: true })}${F('style.reference_images', { noOthers: true })}</details>`;
      case 5: return `<div class="notice info">Kênh có nhân vật cố định (linh vật, người dẫn) thì nên có <b>kinh thánh nhân vật</b>: mô tả ngoại hình, bảng màu, chuỗi STYLE_ANCHOR và ảnh tham chiếu. Sau khi tạo dự án, nhờ Claude Code: <i>"tạo kinh thánh nhân vật cho dự án ${esc(a.project_id || '…')}"</i> — file nằm trong <code>characters/</code>. Kênh không có nhân vật thì để trống.</div>${F('characters', { label: 'Kinh thánh nhân vật (nếu đã có)', noOthers: true })}`;
      case 6: return `${F('voice.mode', { label: 'Cách lồng tiếng' })}${a.voice?.mode === 'tts' ? `${F('voice.provider')}${F('voice.voice_id', { noOthers: true })}${F('voice.voice_name', { noOthers: true })}${F('voice.model')}<div class="hint">Chưa chọn giọng? Để trống mã giọng — sau này nghe thử bằng <code>uv run pipelines/elevenlabs_tts.py voices</code> / <code>audition</code> rồi điền ở trang Hồ sơ.</div>` : ''}${F('voice.speech_rate_sps', { label: 'Tốc độ đọc (âm tiết/giây)' })}`;
      case 7: return `${F('dna_default', { label: 'DNA nhịp độ mặc định', options: [['', '— Không dùng (mỗi tập tự chọn)'], ...meta.dnas.map((d) => [d.file, `${d.file.replace('templates_dna/', '')} — ${d.niche} (${d.format})`])], noOthers: true })}<div class="notice info small">Muốn học nhịp từ một video mẫu? Sau khi tạo tập, dán link vào brief (<code>mode: A</code>, <code>sample_url</code>) rồi bấm "Bóc DNA video mẫu". Luật: chỉ học <b>cách làm</b> — cấm chép lời, footage, nhận diện của kênh gốc.</div>`;
      case 8: return `<div class="notice info">Dự án mới dùng <b>cách gán vai trò AI mặc định của xưởng</b> (vd nghiên cứu → Antigravity, biên kịch → Claude Code). Muốn dự án này dùng model khác cho vai trò nào, vào <b>Vai trò AI</b> sau khi tạo — chỉ kết nối đủ khả năng mới chọn được.</div>`;
      case 9: return `${F('youtube.analytics', { label: 'Đọc số liệu kênh YouTube (chỉ đọc)', noOthers: true })}<div class="hint">Cần đăng nhập Google một lần: <code>uv run pipelines/yt_analytics.py auth</code> (khóa lưu trong <code>.secrets/</code>).</div>`;
      case 10: return `<div class="notice info">Dự án có file <code>rules.md</code> riêng — luật chỉ được <b>thêm hoặc siết</b> luật chung (vd "không bàn chính trị đương đại", "mỗi Short ≤ 60 giây"). Khuôn có sẵn hướng dẫn, gợi ý và ví dụ; sửa ở tab <b>Luật riêng</b> của dự án sau khi tạo.</div>`;
      default: return st.fields.map((f) => F(f.path)).join('');
    }
  }
  function draw() {
    const st = steps[W.step];
    main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Tạo dự án</div><h1>Tạo dự án mới</h1><p class="sub-h">Mỗi dự án là một kênh. Điền dần từng bước — bản nháp tự lưu trên trình duyệt, đóng trang không mất.</p>
      <div class="wiz-steps">${[...steps.map((s, i) => `<span data-go="${i}" class="${i === W.step ? 'on' : i < W.step ? 'done' : ''}">${s.step}. ${esc(s.title)}</span>`), `<span data-go="${steps.length}" class="${W.step === steps.length ? 'on' : ''}">✓ Xem lại & tạo</span>`].join('')}</div>
      <div class="card" id="wbody">${st ? `<h2 style="margin-top:0">Bước ${st.step}/${total - 1} — ${esc(st.title)}</h2>${st.desc ? `<p class="muted">${esc(st.desc)}</p>` : ''}${st.hint ? `<div class="hint">💡 ${esc(st.hint)}</div>` : ''}${stepBody(st)}` : reviewHtml()}</div>
      <div class="row spread" style="margin-top:14px"><div class="row"><button id="wback" ${W.step === 0 ? 'disabled' : ''}>← Quay lại</button><button id="wreset" class="danger small">Làm lại từ đầu</button></div>${st ? '<button id="wnext" class="primary">Tiếp →</button>' : '<button id="wcreate" class="primary">Tạo dự án</button>'}</div>`;
    const body = $('#wbody');
    bindFields(body, W.a, () => {
      if (W.step === 0) { const idEl = $('#f_project_id'); if (idEl && !W.idTouched) { W.a.project_id = foldVi(W.a.name).slice(0, 40); idEl.value = W.a.project_id; } }
      save();
    });
    $('#f_project_id')?.addEventListener('input', () => { W.idTouched = true; save(); });
    $$('[data-format]', body).forEach((c) => c.addEventListener('change', () => { W.a.formats = $$('[data-format]', body).filter((x) => x.checked).map((x) => x.dataset.format); save(); draw(); }));
    $('#f_voice__mode')?.addEventListener('change', () => { if (W.a.voice.mode === 'human') Object.assign(W.a.voice, { provider: null, voice_id: null, voice_name: null, model: null }); save(); draw(); });
    $$('[data-go]').forEach((s) => s.addEventListener('click', () => { W.step = Number(s.dataset.go); save(); draw(); }));
    $('#wback').onclick = () => { W.step = Math.max(0, W.step - 1); save(); draw(); };
    $('#wreset').onclick = async () => { if (await confirmBox('Làm lại từ đầu?', ['Xóa bản nháp trình hướng dẫn trên trình duyệt này.'], 'Xóa nháp')) { localStorage.removeItem(WKEY); viewWizard(); } };
    if ($('#wnext')) $('#wnext').onclick = () => {
      const miss = st.fields.filter((f) => f.required && f.path !== 'characters' && f.path !== 'roles' && isBlank(getPath(W.a, f.path)) && !(st.step === 3));
      if (st.step === 1 && W.a.project_id && !/^[a-z][a-z0-9_]{1,40}$/.test(W.a.project_id)) return toast('Mã dự án: chữ thường không dấu, số, gạch dưới, bắt đầu bằng chữ', 'bad');
      if (st.step === 1 && meta.projects.includes(W.a.project_id)) return toast(`Đã có dự án mã "${W.a.project_id}" — chọn mã khác`, 'bad');
      if (st.step === 3 && !W.a.formats.length) return toast('Chọn ít nhất một kiểu phim', 'bad');
      if (miss.length) return toast(`Còn trống: ${miss.map((f) => f.path).join(', ')} — điền hoặc bấm một ví dụ (có thể ghi "[ĐIỀN]" để điền sau)`, 'bad');
      W.step++; save(); draw();
    };
    if ($('#wcreate')) $('#wcreate').onclick = async () => {
      const a = structuredClone(W.a);
      for (const k of ['speech_rate_sps']) if (a.voice && a.voice[k] === undefined) delete a.voice[k];
      try {
        const v = await api('/api/project/validate', { data: { ...a, $schema: 'x', schema_version: '1.0', status: 'active', gate: { gate: 'P0', status: 'draft', approved_by: null, approved_at: null, notes: '' }, rules_file: 'rules.md' } });
        const errs = v.errors.filter((e) => !/\$schema/.test(e));
        if (errs.length && !(await confirmBox('Hồ sơ còn lỗi', errs.slice(0, 10), 'Vẫn tạo (sửa sau)'))) return;
        const r = await api('/api/project/create', { id: a.project_id, name: a.name, formats: a.formats, answers: a });
        localStorage.removeItem(WKEY);
        toast(`Đã tạo dự án ${a.name}. Xem lại hồ sơ rồi duyệt P0 để tạo tập.`, 'ok');
        await refreshState();
        location.hash = `#/du-an/${r.id}/ho-so`;
      } catch (e) { fail(e); }
    };
  }
  function reviewHtml() {
    const a = W.a;
    const rows = steps.flatMap((s) => s.fields).filter((f) => !['roles', 'rules_file'].includes(f.path)).map((f) => { const v = getPath(a, f.path); return `<div>${esc(f.path)}${f.required ? ' <span class="req">*</span>' : ''}</div><div>${isBlank(v) ? '<span class="faint">(trống)</span>' : esc(Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'bật' : 'tắt') : v)}</div>`; }).join('');
    return `<h2 style="margin-top:0">Xem lại</h2><div class="kv">${rows}</div><div class="notice info" style="margin-top:14px">Bấm <b>Tạo dự án</b>: xưởng tạo thư mục <code>projects/${esc(a.project_id || '…')}/</code> (hồ sơ, luật riêng, bảng tiến độ). Hồ sơ ở trạng thái <b>nháp</b> — bạn duyệt <b>P0</b> ở trang dự án rồi mới tạo tập được.</div>`;
  }
  draw();
}

// ------------------------------------------------------------------ Dự án ---
async function viewProject(id, tab = 'tap') {
  const d = await api(`/api/project?id=${id}`);
  const pj = d.project;
  const p0 = pj.gate?.status ?? 'missing';
  const tabs = [['tap', `Các tập (${d.episodes.length})`], ['ho-so', 'Hồ sơ kênh'], ['luat', 'Luật riêng'], ['nhat-ky', 'Nhật ký']];
  main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Dự án</div>
    <div class="page-head"><div><h1>${esc(pj.name || id)}</h1><div class="row small"><code>${esc(id)}</code>${chip(p0, 'P0 hồ sơ: ' + (GATE_ICON[p0] ?? p0))}${d.formats.map((f) => `<span class="chip">${esc(f.name)} · ${esc(f.aspect)}</span>`).join('')}${S?.current === id ? '<span class="chip running">dự án đang chọn</span>' : ''}</div></div>
      <div class="row">${S?.current !== id ? '<button id="psel" class="small">Chọn làm dự án đang làm</button>' : ''}<a class="btn small" href="#/vai-tro/${id}">Vai trò AI của dự án</a></div></div>
    ${p0 !== 'approved' ? `<div class="notice"><b>Hồ sơ dự án chờ bạn duyệt (P0).</b> Xem lại tab Hồ sơ kênh${d.blanks.length ? ` — còn ${d.blanks.length} ô [ĐIỀN]` : ''}${d.errors.length ? ` — <span style="color:var(--bad)">${d.errors.length} lỗi kiểm tra</span>` : ''}. Chưa duyệt P0 thì chưa tạo tập được.<div class="row" style="margin-top:8px"><button class="ok" id="p0ok">Duyệt P0</button><button class="danger" id="p0back">Trả về…</button></div></div>` : d.blanks.length ? `<div class="notice small">Còn ${d.blanks.length} ô chờ điền trong hồ sơ: ${d.blanks.map((b) => `<code>${esc(b)}</code>`).join(' ')} — sửa ở tab Hồ sơ kênh (sửa hồ sơ đã duyệt sẽ đưa P0 về chờ duyệt lại).</div>` : ''}
    <div class="tabs">${tabs.map(([k, v]) => `<a href="#/du-an/${id}/${k}" class="${k === tab ? 'on' : ''}">${esc(v)}</a>`).join('')}</div><div id="ptab"></div>`;
  $('#psel')?.addEventListener('click', async () => { try { await api('/api/project/select', { id }); await refreshState(); toast('Đã chọn làm dự án đang làm', 'ok'); viewProject(id, tab); } catch (e) { fail(e); } });
  const p0do = async (action) => {
    let note = '';
    if (action === 'return') { note = await askText('Trả về hồ sơ dự án', 'Ghi lý do / cần sửa gì'); if (!note) return; }
    let r = await api('/api/project/p0', { id, action, note });
    if (r.needConfirm) { if (!(await confirmBox('Kiểm tra trước khi duyệt P0', r.warnings, 'Vẫn duyệt'))) return; r = await api('/api/project/p0', { id, action, note, confirm: true }); }
    if (!r.ok) return toast(r.error, 'bad');
    toast(r.done.join(' · '), 'ok'); await refreshState(); viewProject(id, tab);
  };
  $('#p0ok')?.addEventListener('click', () => p0do('approve').catch(fail));
  $('#p0back')?.addEventListener('click', () => p0do('return').catch(fail));
  const box = $('#ptab');
  if (tab === 'tap') {
    const nums = d.episodes.map((e) => Number(e.id.match(/^ep(\d+)/)[1]));
    const next = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0');
    box.innerHTML = `${d.episodes.length ? d.episodes.map((e) => `<div class="card link" onclick="location.hash='#/tap/${e.id}'"><div class="row spread"><div><b>${esc(e.title || e.id)}</b><div class="faint small"><code>${esc(e.id)}</code> · ${esc(e.format_id ?? e.format ?? '')} · chế độ ${esc(e.mode ?? '?')}${e.target ? ` · ~${esc(e.target)} giây` : ''}</div></div><div class="small muted" style="text-align:right">${e.row ? `${esc(e.row.status)} · ${esc(e.row.stage)}<br><b>${esc(e.row.owner)}</b>` : ''}</div></div><div class="gates">${e.gates.map((g) => `<div class="g ${esc(g.status)}"><b>${g.gate} · ${esc(g.name)}</b>${GATE_ICON[g.status] ?? esc(g.status)}</div>`).join('')}</div></div>`).join('') : '<div class="card empty">Chưa có tập nào.</div>'}
      <h2>Tạo tập mới</h2><div class="card">${p0 !== 'approved' ? '<div class="muted">Duyệt P0 hồ sơ dự án trước.</div>' : `<div class="grid" style="grid-template-columns:2fr 1.4fr 1fr"><label class="fld" style="margin:0"><b>Tên tạm / chủ đề</b><input id="etitle" placeholder="vd Lỗ đen nuốt ánh sáng thế nào?"></label><label class="fld" style="margin:0"><b>Mã tập</b><input id="eid" value="ep${next}_"></label><label class="fld" style="margin:0"><b>Kiểu phim</b><select id="efmt">${d.formats.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></label></div><div class="row spread" style="margin-top:10px"><span class="hint">Mã tập duy nhất trong cả xưởng: <code>epNN_ten_khong_dau</code>. Brief được điền sẵn từ hồ sơ kênh + kiểu phim.</span><button class="primary" id="ecreate">Tạo tập</button></div>`}</div>`;
    const t = $('#etitle'), eid = $('#eid');
    let touched = false;
    t?.addEventListener('input', () => { if (!touched) eid.value = `ep${next}_${foldVi(t.value).slice(0, 36)}`.replace(/_$/, ''); });
    eid?.addEventListener('input', () => { touched = true; });
    $('#ecreate')?.addEventListener('click', async () => {
      try { const r = await api('/api/episode/create', { project: id, ep_id: eid.value.trim(), title: t.value.trim(), format: $('#efmt').value }); toast(`Đã tạo ${r.ep} (${r.task}) — điền brief rồi duyệt G0`, 'ok'); await refreshState(); location.hash = `#/tap/${r.ep}`; } catch (e) { fail(e); }
    });
  } else if (tab === 'ho-so') {
    const meta = await api('/api/wizard');
    const steps = fieldsBySchema(meta.schema).filter((s) => ![3, 8, 10].includes(s.step));
    const draft = structuredClone(pj);
    box.innerHTML = `${d.errors.length ? `<div class="notice bad"><b>Hồ sơ chưa đạt kiểm tra:</b>${d.errors.map((e) => `<div class="small">${esc(e)}</div>`).join('')}</div>` : ''}
      <div class="card" id="pform">${steps.map((s) => `<h2 style="margin-top:${s.step === 1 ? 0 : 22}px">${s.step}. ${esc(s.title)}</h2>${s.desc ? `<div class="hint">${esc(s.desc)}</div>` : ''}${s.fields.map((f) => fieldHtml(f, getPath(draft, f.path), [], { readonly: f.path === 'project_id', ...(f.path === 'style.theme' ? { options: meta.themes.map((t) => [t.id, `${t.id} — ${t.description}`]) } : {}), ...(f.path === 'dna_default' ? { options: [['', '— Không dùng'], ...meta.dnas.map((x) => [x.file, x.file.replace('templates_dna/', '')])] } : {}) })).join('')}`).join('')}
      <h2>Kiểu phim</h2><div class="row">${meta.formats.map((f) => `<label class="opt row ${draft.formats?.includes(f.id) ? 'on' : ''}"><input type="checkbox" data-pformat="${f.id}" ${draft.formats?.includes(f.id) ? 'checked' : ''}> ${esc(f.name)}</label>`).join('')}</div></div>
      <div class="row spread" style="margin-top:12px"><span class="hint">${p0 === 'approved' ? '⚠ Hồ sơ đã duyệt — lưu thay đổi sẽ đưa P0 về chờ duyệt lại.' : 'Lưu xong, duyệt P0 ở khung phía trên.'}</span><button class="primary" id="psave">Lưu hồ sơ</button></div>`;
    bindFields($('#pform'), draft);
    $$('[data-pformat]').forEach((c) => c.addEventListener('change', () => { draft.formats = $$('[data-pformat]').filter((x) => x.checked).map((x) => x.dataset.pformat); }));
    $('#psave').onclick = async () => { try { const r = await api('/api/project/save', { id, data: draft }); toast(r.reset ? 'Đã lưu — P0 về chờ duyệt lại' : 'Đã lưu hồ sơ', 'ok'); await refreshState(); viewProject(id, 'ho-so'); } catch (e) { fail(e); } };
  } else if (tab === 'luat') {
    box.innerHTML = `<div class="card"><p class="hint">Luật riêng của dự án chỉ được <b>thêm hoặc siết</b> luật chung của xưởng (STUDIO_RULES.md) và luật kiểu phim — không được nới. Agent đọc file này mỗi khi làm tập của dự án.</p><textarea class="code" id="rules">${esc(d.rules)}</textarea><div class="row spread" style="margin-top:10px"><span class="hint">projects/${esc(id)}/${esc(pj.rules_file || 'rules.md')}</span><button class="primary" id="rsave">Lưu luật riêng</button></div></div>`;
    $('#rsave').onclick = async () => { try { await api('/api/project/rules', { id, text: $('#rules').value }); toast('Đã lưu luật riêng', 'ok'); } catch (e) { fail(e); } };
  } else {
    box.innerHTML = `<div class="card"><ul>${d.log.map((l) => `<li>${inline(l.text)}</li>`).join('') || '<li class="muted">Chưa có nhật ký</li>'}</ul></div>`;
  }
}

// --------------------------------------------------------------------- Tập ---
async function viewEpisode(ep) {
  let e;
  const draw = async () => {
    e = await api(`/api/episode?ep=${ep}`);
    const jobs = (await api('/api/jobs')).filter((j) => j.ep === ep).slice(0, 6);
    const running = jobs.filter((j) => j.status === 'running' || j.status === 'queued');
    const b = e.brief;
    main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › <a href="#/du-an/${e.project}">${esc(e.project_name)}</a> › ${esc(ep)}</div>
      <div class="page-head"><div><h1>${esc(e.row ? e.row.task.replace(ep, '').replace(/^\s*[—–-]\s*/, '') || ep : b.topic || ep)}</h1>
        <div class="row small"><code>${esc(ep)}</code>${e.format ? `<span class="chip">${esc(e.format.name)} · ${esc(e.format.aspect)}</span>` : ''}<span class="chip">chế độ ${esc(b.mode ?? '?')}</span>${b.target_duration_sec ? `<span class="chip">~${esc(b.target_duration_sec)} giây</span>` : ''}${e.row ? `<span class="chip">${esc(e.row.status)} · ${esc(e.row.owner)}</span>` : ''}</div></div>
        <div class="row"><button id="evalid" class="small">Kiểm file JSON</button><button id="efree" class="small primary">Nhờ Claude Code…</button></div></div>
      ${e.row?.note ? `<div class="notice info small">→ ${inline(e.row.note.slice(0, 600))}${e.row.note.length > 600 ? '…' : ''}</div>` : ''}
      ${running.length ? running.map((j) => `<div class="card row"><span class="spin"></span><b style="flex:1">${esc(j.title)}</b><a class="btn small" href="#/viec/${j.id}">Xem nhật ký</a></div>`).join('') : ''}
      <div class="gates">${e.gates.map((g) => `<div class="g ${esc(g.status)}"><b>${g.gate} · ${esc(g.name)}</b>${GATE_ICON[g.status] ?? esc(g.status)}</div>`).join('')}</div>
      <h2>Các bước</h2><div class="card steps">${e.steps.map((s, i) => stepHtml(s, i)).join('')}</div>
      <h2>File của tập</h2><div class="card">${e.files.map((f) => `<div class="row spread" style="padding:4px 0"><a href="#" data-view="${esc(f.name)}">${esc(f.name)}</a><span class="faint small">${size(f.size)} · ${new Date(f.mtime).toLocaleString('vi-VN')}</span></div>`).join('') || '<div class="muted">Chưa có file</div>'}</div>
      ${e.renders.length ? `<h2>Bản dựng</h2><div class="card">${e.renders.map((f) => `<div class="row spread" style="padding:4px 0"><a href="#" data-media="${esc(f.path)}">${esc(f.name)}</a><span class="faint small">${size(f.size)} · ${new Date(f.mtime).toLocaleString('vi-VN')}</span></div>`).join('')}</div>` : ''}
      ${e.broll.length ? `<h2>B-roll (${e.broll.length})</h2><div class="thumbs ${e.format?.aspect === '16:9' ? 'wide' : ''}">${e.broll.filter((f) => /\.(png|jpe?g|webp)$/i.test(f.name)).slice(0, 48).map((f) => `<a href="#" data-media="${esc(f.path)}" title="${esc(f.name)}"><img loading="lazy" src="/media?ep=${ep}&f=${encodeURIComponent(f.path)}"></a>`).join('')}</div>` : ''}
      ${jobs.length ? `<h2>Việc gần đây của tập</h2><div class="card"><table>${jobs.map((j) => `<tr><td>${j.status === 'running' ? '<span class="spin"></span>' : j.rc === 0 ? '✓' : j.status === 'queued' ? '…' : '✗'}</td><td><a href="#/viec/${j.id}">${esc(j.title)}</a></td><td class="small muted">${fmtDate(j.created)}</td></tr>`).join('')}</table></div>` : ''}`;
    bindEpisode();
  };
  function stepHtml(s, i) {
    const st = s.gate_status && s.gate_status !== 'missing' && s.gate_status !== '—' ? s.gate_status : s.done ? 'done' : '';
    const dotCls = st === 'approved' || st === 'done' ? 'done' : st;
    const canReview = s.gate && ['review', 'draft', 'changes_requested', 'approved'].includes(s.gate_status) || (s.gate === 'G4' && e.renders.some((r) => /\.mp4$/.test(r.name)));
    return `<div class="step"><div class="dot ${esc(dotCls)}">${st === 'approved' || st === 'done' ? '✓' : i + 1}</div>
      <div><b>${esc(s.title)}</b> ${s.gate ? chip(s.gate_status ?? 'missing', `${s.gate} · ${GATE_ICON[s.gate_status] ?? s.gate_status ?? ''}`) : ''}
        <div class="small muted">Vai trò <code>${esc(s.role)}</code>${s.conn ? ` → ${esc(s.conn.name)}${s.conn.backup ? ` (dự phòng: ${esc(s.conn.backup)})` : ''}` : ''} · đầu ra <code>${esc(s.output)}</code></div>
        ${s.note ? `<div class="small faint">${esc(s.note)}</div>` : ''}
        ${s.actions.filter((a) => a.blocked).map((a) => `<div class="small faint">⛔ ${esc(a.label)}: ${esc(a.blocked)}</div>`).join('')}
        ${s.actions.filter((a) => a.hint).map((a) => `<div class="small faint">💡 ${esc(a.hint)}</div>`).join('')}</div>
      <div class="acts">${s.actions.map((a) => `<button class="small" data-act="${a.id}" data-kind="${a.kind}" data-step="${i}" ${a.blocked ? 'disabled' : ''} title="${esc(a.kind === 'claude' || a.kind === 'claude_free' ? 'Claude Code chạy nền' : '')}">${a.kind === 'claude' || a.kind === 'claude_free' ? '🤖 ' : a.kind === 'job' ? '⚙️ ' : ''}${esc(a.label)}</button>`).join('')}
        ${s.gate_file && s.gate_status !== 'missing' && s.gate !== 'G0' ? `<button class="small" data-view="${esc(s.gate_file)}">Xem</button>` : ''}
        ${canReview ? `<button class="small ${s.gate_status === 'review' ? 'ok' : ''}" data-review="${s.gate}">${s.gate_status === 'approved' ? 'Duyệt lại / trả về' : 'Duyệt…'}</button>` : ''}</div></div>`;
  }
  function bindEpisode() {
    $$('[data-view]').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); viewFile(a.dataset.view).catch(fail); }));
    $$('[data-media]').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); viewMedia(a.dataset.media); }));
    $$('[data-review]').forEach((b) => b.addEventListener('click', () => reviewGate(b.dataset.review).catch(fail)));
    $$('[data-act]').forEach((b) => b.addEventListener('click', () => runAction(b.dataset.act, b.dataset.kind, e.steps[Number(b.dataset.step)]).catch(fail)));
    $('#efree').onclick = () => runAction('free', 'claude_free', { actions: [{ id: 'free', preset: '' }] }).catch(fail);
    $('#evalid').onclick = async () => { const r = await api('/api/episode/validate', { ep }); modal(r.ok ? 'Kiểm tra: ĐẠT' : 'Kiểm tra: có lỗi', `<pre>${esc(r.out)}</pre>`); };
  }
  async function viewFile(name) {
    const f = await api(`/api/episode/file?ep=${ep}&name=${encodeURIComponent(name)}`);
    const body = /\.md$/.test(name) ? mdRender(f.text) : `<pre>${esc(/\.json$/.test(name) ? (() => { try { return JSON.stringify(JSON.parse(f.text), null, 2); } catch { return f.text; } })() : f.text)}</pre>`;
    const r = await modal(name, body, { wide: true, actions: f.editable ? [{ label: 'Sửa file', value: 'edit' }] : [] });
    if (r === 'edit') editFile(name, f.text);
  }
  async function editFile(name, text) {
    await modal(`Sửa ${name}`, `<div class="hint">Sửa nội dung, giữ phần <code>---</code> ở đầu. Các trường duyệt (gate_status, approved_by, approved_at) giữ nguyên — file đã duyệt mà sửa thì tự về <b>chờ duyệt</b> cùng các chốt phía sau (luật 4).</div><textarea class="code" id="edt">${esc(text)}</textarea>`, { wide: true, actions: [{ label: 'Lưu', cls: 'primary', run: async (bg) => { const r = await api('/api/episode/file', { ep, name, content: $('#edt', bg).value }); toast(r.reset?.length ? `Đã lưu — ${r.reset.join(', ')} về chờ duyệt` : 'Đã lưu', 'ok'); draw(); } }] });
  }
  function viewMedia(p) {
    const src = `/media?ep=${ep}&f=${encodeURIComponent(p)}`;
    modal(p.split('/').pop(), /\.(mp4|webm|mov)$/i.test(p) ? `<video src="${src}" controls autoplay></video>` : /\.(mp3|wav|m4a)$/i.test(p) ? `<audio src="${src}" controls autoplay style="width:100%"></audio>` : `<img src="${src}" style="max-width:100%;max-height:75vh;display:block;margin:auto;border-radius:8px">`, { wide: true });
  }
  async function runAction(id, kind, step) {
    if (kind === 'edit') { const a = step.actions.find((x) => x.id === id); const f = await api(`/api/episode/file?ep=${ep}&name=${a.file}`); return editFile(a.file, f.text); }
    let body = { ep, action: id };
    if (kind === 'claude_free') {
      const preset = step.actions.find((x) => x.id === id)?.preset ?? '';
      const text = await askText('Nhờ Claude Code (chạy nền)', 'Việc cần làm cho tập này', preset);
      if (!text) return;
      body.text = text;
    } else if (kind === 'claude') {
      const ok = await modal('Chạy bằng Claude Code (nền)?', `<p>Claude Code sẽ chạy lệnh của bước này trong nền, theo đúng quy trình xưởng (đọc skill, giao vai trò, cập nhật STATUS.md). Tới chốt cần bạn duyệt thì dừng.</p><p class="hint">Dùng hạn mức gói Claude của bạn. Một số bước cần quyền chạy lệnh — thao tác nào bị chặn sẽ ghi trong nhật ký; khi đó mở Claude Code và gõ lệnh tương ứng.</p>`, { actions: [{ label: 'Chạy', cls: 'primary', value: true }] });
      if (!ok) return;
    }
    const r = await api('/api/jobs', body);
    toast(`Đã bắt đầu: ${r.title}`, 'ok');
    location.hash = `#/viec/${r.id}`;
  }
  async function reviewGate(gate) {
    const g = e.gates.find((x) => x.gate === gate);
    let content = '';
    if (g.file) { const f = await api(`/api/episode/file?ep=${ep}&name=${g.file}`); content = /\.md$/.test(g.file) ? mdRender(f.text) : storyboardSummary(f.text); }
    const mp4s = e.renders.filter((r) => /\.(mp4|webm|mov)$/i.test(r.name));
    const extra = gate === 'G4'
      ? `<label class="fld"><b>Bản dựng bạn đã xem</b><select id="rv_render">${mp4s.map((r) => `<option>${esc(r.name)}</option>`).join('')}</select></label><video id="rv_video" controls style="width:100%" src="${mp4s[0] ? `/media?ep=${ep}&f=renders/${encodeURIComponent(mp4s[0].name)}` : ''}"></video>`
      : gate === 'G5' ? `<div class="row"><label class="fld" style="flex:1"><b>Tiêu đề chọn</b><select id="rv_t"><option value="">(giữ như file)</option><option>1</option><option>2</option><option>3</option></select></label><label class="fld" style="flex:1"><b>Thumbnail chọn</b><select id="rv_th"><option value="">(giữ như file)</option><option>1</option><option>2</option><option>3</option></select></label></div>` : '';
    const html = `<div class="row small">${chip(g.status)}${g.by ? `<span class="faint">${esc(g.by)} ${esc(g.at ?? '')}</span>` : ''}</div>${g.notes ? `<div class="notice small">${esc(g.notes)}</div>` : ''}
      <div style="max-height:46vh;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px 12px;margin:10px 0">${content || '<div class="muted">Chốt này không có file — duyệt theo bản dựng.</div>'}</div>${extra}
      <label class="fld"><b>Ghi chú của bạn</b> <span class="hint">(bắt buộc khi trả về — agent đọc để sửa)</span><textarea id="rv_note" style="min-height:70px"></textarea></label>`;
    const submit = async (action, bg) => {
      const req = { ep, gate, action, note: $('#rv_note', bg).value.trim() };
      if (gate === 'G4') req.render_file = $('#rv_render', bg)?.value;
      if (gate === 'G5') { const t = $('#rv_t', bg).value, th = $('#rv_th', bg).value; if (t || th) req.choices = { ...(t ? { chosen_title: Number(t) } : {}), ...(th ? { chosen_thumbnail: Number(th) } : {}) }; }
      let r = await api('/api/episode/gate', req);
      if (r.needConfirm) { if (!(await confirmBox(`Kiểm tra trước khi ${action === 'return' ? 'trả về' : 'duyệt'} ${gate}`, r.warnings, action === 'return' ? 'Vẫn trả về' : 'Vẫn duyệt'))) return false; r = await api('/api/episode/gate', { ...req, confirm: true }); }
      if (!r.ok) { toast(r.error, 'bad'); return false; }
      toast(r.done.join(' · ') + (r.warnings?.length ? '\n' + r.warnings.join('\n') : ''), 'ok');
      await refreshState(); draw();
    };
    const bgP = modal(`${gate} · ${g.name} — ${ep}`, html, { wide: true, actions: [{ label: 'Trả về', cls: 'danger', run: (bg) => submit('return', bg) }, { label: 'Duyệt ✓', cls: 'ok', run: (bg) => submit('approve', bg) }] });
    setTimeout(() => { const sel = $('#rv_render'); if (sel) sel.onchange = () => { $('#rv_video').src = `/media?ep=${ep}&f=renders/${encodeURIComponent(sel.value)}`; }; }, 50);
    await bgP;
  }
  function storyboardSummary(text) {
    try {
      const sb = JSON.parse(text);
      const sc = sb.scenes ?? [];
      return `<div class="kv"><div>Khổ</div><div>${esc(sb.width)}×${esc(sb.height)} · ${esc(sb.format)}</div><div>Thời lượng</div><div>${esc(sb.audio?.total_frames ?? '?')} khung (${((sb.audio?.total_frames ?? 0) / 30).toFixed(1)} giây) · timing: ${esc(sb.timing_source ?? '?')}</div><div>Số cảnh</div><div>${sc.length}</div></div><div class="tbl" style="margin-top:8px"><table><tr><th>Cảnh</th><th>Giây</th><th>Lời</th><th>Hình</th></tr>${sc.slice(0, 120).map((s) => `<tr><td>${esc(s.id ?? s.scene_id ?? '')}</td><td>${esc(s.start_sec ?? '')}</td><td class="small">${esc(String(s.voice_text ?? s.text ?? s.vo ?? '').slice(0, 140))}</td><td class="small">${esc(String(s.visual?.description ?? s.visual_desc ?? s.template ?? s.visual?.template ?? '').slice(0, 120))}</td></tr>`).join('')}</table></div>`;
    } catch { return `<pre>${esc(text.slice(0, 20000))}</pre>`; }
  }
  await draw();
  live(draw, 6000);
}

// --------------------------------------------------------------- Vai trò AI ---
async function viewRoles(project) {
  const v = await api(`/api/roles${project ? `?project=${project}` : ''}`);
  const usage = await api('/api/usage');
  const conns = v.connections;
  const capable = (role) => conns.filter((c) => c.enabled && role.requires.every((x) => c.capabilities.includes(x)) && (role.kind === 'human') === (c.kind === 'human'));
  const pname = (id) => S?.projects.find((p) => p.id === id)?.name ?? id;
  main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Vai trò AI</div>
    <div class="page-head"><div><h1>Vai trò AI</h1><p class="sub-h">Mỗi công đoạn là một <b>vai trò</b>; bạn chọn <b>kết nối</b> (công cụ/model) làm chính và dự phòng. Hết hạn mức hoặc lỗi → tự chuyển sang dự phòng. Chỉ kết nối đủ khả năng mới hiện trong danh sách.</p></div>
      <div><select id="rscope"><option value="">Mặc định của cả xưởng</option>${(S?.projects ?? []).map((p) => `<option value="${p.id}" ${p.id === project ? 'selected' : ''}>Riêng dự án: ${esc(p.name)}</option>`).join('')}</select></div></div>
    ${v.problems.length ? `<div class="notice bad">${v.problems.map((p) => `<div>${esc(p)}</div>`).join('')}</div>` : ''}
    ${project ? `<div class="notice info small">Đang xem cách gán của dự án <b>${esc(pname(project))}</b>. Dòng "theo xưởng" dùng mặc định; đổi ở đây chỉ áp cho dự án này.</div>` : ''}
    <div class="card tbl"><table><tr><th>Vai trò</th><th>Cần</th><th>Kết nối chính</th><th>Dự phòng</th><th>Model</th><th></th></tr>
    ${v.roles.map((r) => { const opts = capable(r); return `<tr data-role="${r.id}"><td><b>${esc(r.name)}</b><div class="faint small"><code>${r.id}</code> · ${r.kind === 'human' ? 'người' : 'AI'}${r.review_of ? ` · soát ${esc(r.review_of)}` : ''} · ${esc(r.source ?? 'chưa gán')}${r.override ? ' (riêng)' : ''}</div>${r.errs.map((x) => `<div class="small" style="color:var(--bad)">✗ ${esc(x)}</div>`).join('')}${r.warns.map((x) => `<div class="small" style="color:var(--rev)">⚠ ${esc(x)}</div>`).join('')}</td>
      <td class="small">${r.requires.map((x) => `<span class="chip" title="${esc(v.capabilities[x]?.name ?? x)}">${esc(v.capabilities[x]?.name ?? x)}</span>`).join(' ')}</td>
      <td><select data-f="primary">${opts.map((c) => `<option value="${c.id}" ${c.id === r.primary?.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}${r.primary && !opts.some((c) => c.id === r.primary.id) ? `<option value="${r.primary.id}" selected>${esc(r.primary.id)} (không hợp lệ)</option>` : ''}</select></td>
      <td><select data-f="backup"><option value="">— không —</option>${opts.map((c) => `<option value="${c.id}" ${c.id === r.backup?.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></td>
      <td><input data-f="model" value="${esc(r.primary?.model ?? '')}" placeholder="mặc định" style="width:130px"></td>
      <td style="white-space:nowrap"><button class="small" data-save>Lưu</button>${project && r.override ? ' <button class="small danger" data-clear>Bỏ riêng</button>' : ''}</td></tr>`; }).join('')}</table></div>
    <h2>Kết nối</h2><p class="hint">Kết nối = công cụ/model xưởng gọi được. Kết nối <b>API chính thức</b> dùng khóa của bạn (trang Khóa API), tính tiền theo tài khoản API — khác gói thuê bao Claude/Gemini/ChatGPT.</p>
    <div class="grid">${conns.map((c) => `<div class="card" data-conn="${c.id}"><div class="row spread"><b>${esc(c.name)}</b><label class="row small"><input type="checkbox" data-cf="enabled" ${c.enabled ? 'checked' : ''}> bật</label></div>
      <div class="faint small"><code>${c.id}</code> · ${esc(c.kind)} · chạy bằng ${esc(c.runner)}${c.provider ? ` · ${esc(c.provider)}` : ''}</div>
      <div class="row small" style="margin:6px 0">${c.capabilities.map((x) => `<span class="chip">${esc(v.capabilities[x]?.name ?? x)}</span>`).join('')}</div>
      ${c.key ? `<div class="small">Khóa <code>${esc(c.key)}</code>: ${c.key_saved ? '<span style="color:var(--ok)">đã lưu</span>' : '<a href="#/khoa">chưa lưu → lưu khóa</a>'}</div>` : ''}
      ${c.runner === 'api' ? `<label class="fld" style="margin:8px 0 4px"><b class="small">Model văn bản</b><input data-cf="default_model" list="ml_${c.id}" value="${esc(c.default_model ?? '')}" placeholder="bấm Kiểm tra để lấy danh sách"></label>${c.capabilities.includes('sinh_anh') ? `<label class="fld" style="margin:4px 0"><b class="small">Model tạo ảnh</b><input data-cf="image_model" list="ml_${c.id}" value="${esc(c.image_model ?? '')}" placeholder="tùy chọn"></label>` : ''}<label class="row small"><input type="checkbox" data-cf="web_search" ${c.web_search ? 'checked' : ''}> cho phép tìm web</label><datalist id="ml_${c.id}"></datalist>` : ''}
      ${c.quota_note ? `<div class="small faint" style="margin-top:6px">${esc(c.quota_note)}</div>` : ''}
      <div class="row" style="margin-top:10px"><button class="small" data-test>Kiểm tra</button><button class="small primary" data-csave>Lưu</button><span class="small muted" data-msg></span></div></div>`).join('')}</div>
    <h2>Lượt dùng theo nhóm hạn mức</h2><div class="card tbl">${usage.length ? `<table><tr><th>Nhóm</th><th>Lượt</th><th>Lỗi</th><th>Token vào/ra</th><th>Ảnh</th><th>Chi phí (USD)</th><th>Gần nhất</th></tr>${usage.map((u) => `<tr><td>${esc(u.group)}</td><td>${u.runs}</td><td>${u.fails}</td><td>${u.tokens_in || u.tokens_out ? `${u.tokens_in.toLocaleString('vi-VN')} / ${u.tokens_out.toLocaleString('vi-VN')}` : '—'}</td><td>${u.units || '—'}</td><td>${u.cost_usd ? u.cost_usd.toFixed(2) : '—'}</td><td class="small muted">${fmtDate(u.last)}</td></tr>`).join('')}</table>` : '<div class="muted">Chưa có lượt nào</div>'}</div>`;
  $('#rscope').onchange = (ev) => { location.hash = ev.target.value ? `#/vai-tro/${ev.target.value}` : '#/vai-tro'; };
  $$('tr[data-role]').forEach((tr) => {
    const role = tr.dataset.role;
    $('[data-save]', tr).onclick = async () => { try { await api('/api/roles/assign', { project: project || null, role, primary: $('[data-f=primary]', tr).value, backup: $('[data-f=backup]', tr).value || null, model: $('[data-f=model]', tr).value.trim() || null }); toast(`Đã lưu vai trò ${role}`, 'ok'); viewRoles(project); } catch (e) { fail(e); } };
    $('[data-clear]', tr)?.addEventListener('click', async () => { try { await api('/api/roles/assign', { project, role, clear: true }); toast('Đã bỏ cách gán riêng', 'ok'); viewRoles(project); } catch (e) { fail(e); } });
  });
  $$('[data-conn]').forEach((card) => {
    const id = card.dataset.conn, msg = $('[data-msg]', card);
    $('[data-test]', card).onclick = async () => {
      msg.textContent = 'Đang kiểm…';
      try { const r = await api('/api/connections/test', { id }); msg.textContent = r.message; msg.style.color = r.ok ? 'var(--ok)' : 'var(--bad)'; if (r.models) $(`#ml_${id}`).innerHTML = r.models.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}${m.image ? ' (ảnh)' : ''}</option>`).join(''); } catch (e) { msg.textContent = e.message; msg.style.color = 'var(--bad)'; }
    };
    $('[data-csave]', card).onclick = async () => {
      const b = { id, enabled: $('[data-cf=enabled]', card).checked };
      for (const k of ['default_model', 'image_model']) { const el = $(`[data-cf=${k}]`, card); if (el) b[k] = el.value.trim(); }
      const ws = $('[data-cf=web_search]', card); if (ws) b.web_search = ws.checked;
      try { await api('/api/connections/update', b); toast(`Đã lưu kết nối ${id}`, 'ok'); viewRoles(project); } catch (e) { fail(e); }
    };
  });
}

// --------------------------------------------------------------- Khóa API ---
async function viewKeys() {
  const keys = await api('/api/keys');
  main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Khóa API</div><h1>Khóa API</h1>
    <p class="sub-h">Khóa của <b>chính bạn</b> cho các API chính thức. Lưu trong <code>.secrets/vault.json</code>, mã hóa bằng tài khoản Windows (DPAPI) — chỉ tài khoản này trên máy này mở được. Ứng dụng <b>không bao giờ hiển thị lại</b> khóa; agent AI không đọc thư mục <code>.secrets/</code>.</p>
    ${keys.map((k) => `<div class="card" data-key="${esc(k.key)}"><div class="row spread"><div><b>${esc(k.name)}</b> <code class="faint">${esc(k.key)}</code><div class="small">${k.saved ? `<span style="color:var(--ok)">✓ đã lưu ${k.set_at ? new Date(k.set_at).toLocaleString('vi-VN') : ''}</span> · bảo vệ: ${esc(k.protector === 'dpapi' ? 'mã hóa Windows' : k.protector)}` : k.env ? '<span style="color:var(--ok)">✓ có trong biến môi trường của máy</span>' : '<span class="muted">chưa lưu</span>'}${k.url ? ` · <a href="${esc(k.url)}" target="_blank" rel="noopener">lấy khóa ở đâu?</a>` : ''}</div></div>${k.saved ? '<button class="small danger" data-del>Xóa</button>' : ''}</div>
      <div class="row" style="margin-top:10px"><input type="password" autocomplete="off" placeholder="${k.saved ? 'Dán khóa mới để thay' : 'Dán khóa vào đây'}" data-val style="flex:1"><button class="primary small" data-set>Lưu khóa</button></div></div>`).join('')}
    <details style="margin-top:16px"><summary>Thêm khóa khác</summary><div class="card row" style="margin-top:8px"><input id="nk" placeholder="TÊN_KHÓA (chữ hoa, gạch dưới)" style="width:260px"><input id="nv" type="password" placeholder="giá trị" style="flex:1"><button id="nadd" class="small primary">Lưu</button></div></details>`;
  $$('[data-key]').forEach((card) => {
    const key = card.dataset.key;
    $('[data-set]', card).onclick = async () => { const v = $('[data-val]', card).value; try { await api('/api/keys/set', { key, value: v }); toast(`Đã lưu ${key}`, 'ok'); viewKeys(); } catch (e) { fail(e); } };
    $('[data-del]', card)?.addEventListener('click', async () => { if (!(await confirmBox(`Xóa ${key}?`, ['Các kết nối dùng khóa này sẽ không chạy được cho tới khi lưu lại.'], 'Xóa'))) return; try { await api('/api/keys/delete', { key }); toast('Đã xóa', 'ok'); viewKeys(); } catch (e) { fail(e); } });
  });
  $('#nadd').onclick = async () => { try { await api('/api/keys/set', { key: $('#nk').value.trim(), value: $('#nv').value }); toast('Đã lưu', 'ok'); viewKeys(); } catch (e) { fail(e); } };
}

// ---------------------------------------------------------------- Việc nền ---
async function viewJobs(id) {
  const jobs = await api('/api/jobs');
  main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Việc nền</div><h1>Việc nền</h1><p class="sub-h">Việc chạy tách khỏi ứng dụng — đóng ứng dụng thì việc vẫn chạy tiếp.</p>
    <div class="grid" style="grid-template-columns:minmax(260px,340px) 1fr;align-items:start"><div class="card" style="padding:6px 8px">${jobs.map((j) => `<a href="#/viec/${j.id}" class="row" style="padding:7px 8px;border-radius:8px;color:var(--fg);text-decoration:none;${j.id === id ? 'background:var(--chip)' : ''}">${j.status === 'running' ? '<span class="spin"></span>' : `<span style="width:16px">${j.rc === 0 ? '✓' : j.status === 'queued' ? '…' : '✗'}</span>`}<span style="flex:1"><span class="small">${esc(j.title)}</span><br><span class="faint small">${fmtDate(j.created)}${j.ep ? ' · ' + esc(j.ep) : ''}</span></span></a>`).join('') || '<div class="empty">Chưa có việc nào — chạy từ trang của một tập.</div>'}</div>
    <div id="jlog">${id ? '' : '<div class="card empty">Chọn một việc để xem nhật ký</div>'}</div></div>`;
  if (!id) return;
  let from = 0, text = '';
  const box = $('#jlog');
  const tick = async () => {
    const r = await api(`/api/jobs/log?id=${id}&from=${from}`);
    text += r.text; from = r.size;
    const j = jobs.find((x) => x.id === id) ?? {};
    box.innerHTML = `<div class="card"><div class="row spread"><div><b>${esc(r.title)}</b><div class="small">${r.status === 'running' ? chip('running', 'đang chạy') : r.status === 'done' ? chip('approved', 'xong') : r.status === 'queued' ? chip('draft', 'chờ chạy') : chip('changes_requested', `lỗi (mã ${r.rc})`)}${j.ep ? ` <a href="#/tap/${j.ep}">→ về tập ${esc(j.ep)}</a>` : ''}</div></div>${r.status === 'running' ? '<button class="small danger" id="jstop">Dừng</button>' : ''}</div><pre class="log" id="logpre">${esc(text) || 'Đang khởi động…'}</pre></div>`;
    const pre = $('#logpre'); pre.scrollTop = pre.scrollHeight;
    $('#jstop')?.addEventListener('click', async () => { if (!(await confirmBox('Dừng việc này?', ['Việc đang làm dở có thể để lại file chưa xong.'], 'Dừng'))) return; try { await api('/api/jobs/stop', { id }); toast('Đã dừng', 'ok'); } catch (e) { fail(e); } });
    if (r.status !== 'running' && r.status !== 'queued') { stopLive(); refreshState(); }
  };
  await tick();
  live(tick, 2000);
}

// ------------------------------------------------------------ Kiểm tra máy ---
async function viewDoctor() {
  const d = await api('/api/doctor');
  main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Kiểm tra máy</div><h1>Kiểm tra máy</h1><p class="sub-h">${esc(d.app.name)} ${esc(d.app.version)} · thư mục xưởng <code>${esc(d.root)}</code></p>
    <div class="card tbl"><table><tr><th></th><th>Công cụ</th><th>Cần cho</th><th>Phiên bản / đường dẫn</th></tr>${d.rows.map((r) => `<tr><td>${r.ok ? '✅' : r.need.startsWith('bắt buộc') ? '❌' : '⚪'}</td><td><b>${esc(r.name)}</b></td><td class="small">${esc(r.need)}</td><td class="small">${r.ok ? `${esc(r.version ?? '')}<div class="faint">${esc(r.path ?? '')}</div>` : `<span style="color:var(--bad)">chưa có</span> — ${esc(r.hint)}`}</td></tr>`).join('')}</table></div>
    <div class="notice info small">Thiếu thư viện dựng? Chạy trong thư mục xưởng: <code>node _workflows/bin/setup.mjs --install</code>. Tạo lối tắt trên màn hình: <code>node _workflows/bin/setup.mjs --shortcut</code>.</div>`;
}

// ---------------------------------------------------------------- Hướng dẫn ---
function viewHelp() {
  main.innerHTML = `<div class="crumbs"><a href="#/">Tổng quan</a> › Hướng dẫn</div><h1>Hướng dẫn nhanh</h1><p class="sub-h">Xưởng phim bán tự động: AI làm nháp và việc cơ học, <b>bạn duyệt ở mọi chốt</b>.</p>
  <div class="card md">
    <h3>1. Chuẩn bị (một lần)</h3><ul><li><a href="#/may">Kiểm tra máy</a>: đủ Node, Git Bash, uv, ffmpeg, Claude Code.</li><li>Dùng API chính thức (Gemini/OpenAI/Claude/ElevenLabs)? Lưu khóa ở <a href="#/khoa">Khóa API</a>, rồi vào <a href="#/vai-tro">Vai trò AI</a> → kết nối → <b>Kiểm tra</b> → chọn model → bật.</li></ul>
    <h3>2. Tạo dự án (một kênh)</h3><p><a href="#/tao-du-an">Tạo dự án</a>: 10 bước có giải thích, gợi ý, ví dụ bấm-là-điền. Xong thì xem lại tab <b>Hồ sơ kênh</b> và bấm <b>Duyệt P0</b>.</p>
    <h3>3. Làm một tập</h3><ol><li>Trang dự án → <b>Tạo tập</b>. Brief được điền sẵn từ hồ sơ kênh; bấm <b>Sửa brief</b> ghi chủ đề, từ khóa → <b>Duyệt G0</b>.</li><li><b>Chạy nghiên cứu</b> (hoặc bóc DNA video mẫu) → đọc hồ sơ → <b>Duyệt G1</b>.</li><li><b>Viết kịch bản</b> (AI soát trước) → <b>Duyệt G2</b>.</li><li><b>Tạo giọng TTS</b> (hoặc tự thu rồi <b>Đồng bộ âm thanh</b>).</li><li><b>Dựng storyboard</b> → <b>Duyệt G3</b> trước khi tốn hạn mức ảnh.</li><li>Tạo ảnh/clip B-roll → <b>Ảnh kiểm</b>, <b>Bản nháp</b> → xem ngay trong ứng dụng → <b>Duyệt G4</b> → <b>Bản cuối + master</b>.</li><li><b>Làm gói SEO</b> → chọn tiêu đề, thumbnail → <b>Duyệt G5</b> → tự upload, lên lịch.</li></ol>
    <h3>Nút 🤖 chạy gì?</h3><p>Claude Code chạy nền theo đúng lệnh của xưởng (/research, /make-script…), dùng gói Claude của bạn. Nó tự giao việc cho vai trò đã gán (vd nghiên cứu → Antigravity hoặc API), kiểm kết quả, cập nhật STATUS.md và dừng ở chốt duyệt. Nhật ký xem ở <a href="#/viec">Việc nền</a>. Thao tác nào bị chặn quyền → mở Claude Code và gõ lệnh tương ứng.</p>
    <h3>Nút ⚙️ chạy gì?</h3><p>Việc cơ học không cần AI: dựng video bằng Remotion, giọng ElevenLabs, đồng bộ âm thanh.</p>
    <h3>Chốt duyệt</h3><p>P0 hồ sơ dự án · G0 Brief · G1 Nghiên cứu · G2 Kịch bản · G3 Storyboard · G4 Bản dựng · G5 Xuất bản. Chỉ bạn bấm Duyệt. Sửa một file đã duyệt → tự về <b>chờ duyệt</b> cùng các chốt phía sau.</p>
    <h3>Vẫn dùng được Claude Code như cũ</h3><p>Mọi lệnh <code>/new-ep</code>, <code>/research</code>, <code>/approve</code>… trong Claude Code vẫn chạy; ứng dụng chỉ đọc/ghi chung các file đó.</p>
  </div>`;
}
