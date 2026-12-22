// =============================================================================
// simple.js — CHẾ ĐỘ ĐƠN GIẢN của ứng dụng Xưởng Phim (người dùng thường)
//   Kênh của tôi → Video: Ý tưởng → Kịch bản → Bản nháp → Xuất bản → Tài khoản AI · Tạo kênh · Trợ giúp
//   Mỗi nút của người dùng = duyệt gộp + ủy quyền trước chặng tiếp theo (STUDIO_RULES.md mục 4.1).
//   Máy chủ: /api/simple/* (server.mjs) · logic chặng: _workflows/lib/autopilot.mjs
// =============================================================================
import { main, $, $$, esc, dur, ago, clock, size, media, icon, api, upload, toast, fail, copyText, modal, confirmBox, askText, mdRender, live } from './core.js';

// ------------------------------------------------------------------ dùng chung ---
const STAGE_IDX = { idea: 0, script: 1, draft: 2, publish: 3, done: 4 };
const STAGE_STEPS = [
  { id: 'idea', label: 'Ý tưởng', icon: 'bulb' },
  { id: 'script', label: 'Kịch bản', icon: 'pen' },
  { id: 'draft', label: 'Bản nháp', icon: 'play' },
  { id: 'publish', label: 'Xuất bản', icon: 'send' },
];
const REVIEW_LABEL = { script: 'Kịch bản chờ bạn đọc', draft: 'Bản nháp chờ bạn xem', publish: 'Gói đăng đã sẵn sàng' };
function statusOf(v) {
  const step = v.step ?? v.steps?.find((s) => s.running)?.label;
  if (v.status === 'running') return { label: step ? `Đang ${step.toLowerCase()}` : `Đang làm ${String(v.stage_name ?? '').toLowerCase()}`, cls: 'run' };
  if (v.status === 'review') return { label: REVIEW_LABEL[v.stage] ?? 'Chờ bạn xem', cls: 'rev' };
  if (v.status === 'need_voice') return { label: 'Cần file thu âm', cls: 'rev' };
  if (v.status === 'failed') return { label: 'Gặp lỗi — cần thử lại', cls: 'bad' };
  if (v.status === 'ready') return { label: 'Tạm dừng', cls: 'idle' };
  if (v.status === 'done') return v.published ? { label: 'Đã đăng', cls: 'ok' } : { label: 'Hoàn tất', cls: 'ok' };
  return { label: 'Ý tưởng', cls: 'idle' };
}
const pill = (v) => { const s = statusOf(v); return `<span class="pill ${s.cls}">${s.cls === 'run' ? '<i class="pulse"></i>' : ''}${esc(s.label)}</span>`; };
const coverHtml = (ep, p, bust) => (p ? `<div class="cover" style="--cv:url('${media(ep, p, bust)}')"><img loading="lazy" src="${media(ep, p, bust)}" alt=""></div>` : `<div class="cover empty">${icon('film')}</div>`);
const prog4 = (stage) => { const i = STAGE_IDX[stage] ?? 0; return `<div class="prog4" title="${esc(STAGE_STEPS[Math.min(i, 3)].label)}">${[0, 1, 2, 3].map((k) => `<i class="${k < i || stage === 'done' ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>`; };
const fmtLen = (sec) => (sec ? (sec < 120 ? `${sec} giây` : `${Math.round(sec / 60)} phút`) : '');
function videoCard(v) {
  return `<a class="vcard" href="#/video/${v.id}">${coverHtml(v.id, v.cover, v.updated)}<div class="vbody">${pill(v)}<b class="vtitle">${esc(v.title)}</b>${prog4(v.stage)}<div class="faint small">${esc([fmtLen(v.duration_sec), v.updated ? ago(v.updated / 1000) : ''].filter(Boolean).join(' · '))}</div></div></a>`;
}
function rowItem(v, ch) {
  return `<a class="ritem" href="#/video/${v.id}"><div class="rthumb">${v.cover ? `<img loading="lazy" src="${media(v.id, v.cover)}" alt="">` : icon('film')}</div><div class="rmain"><b>${esc(v.title)}</b><div class="small muted">${ch ? `${esc(ch)} · ` : ''}${esc(statusOf(v).label)}${v.status === 'running' && (v.started ?? v.running?.started) ? ` · ${dur(Date.now() - (v.started ?? v.running.started) * 1000)}` : ''}</div></div>${pill(v)}${icon('next', 'chev')}</a>`;
}
const head = (title, sub, actions = '', crumbs = '') => `<div class="phead">${crumbs ? `<div class="crumbs">${crumbs}</div>` : ''}<div class="phead-row"><div><h1>${title}</h1>${sub ? `<p class="lead">${sub}</p>` : ''}</div><div class="row">${actions}</div></div></div>`;

// thanh trên cùng
let topState = null;
export async function refreshTop() { try { topState = await api('/api/simple/home'); renderTop(); } catch { /* máy chủ tắt */ } }
export function renderTop() {
  const h = location.hash || '#/';
  const on = (re) => (re.test(h) ? 'on' : '');
  const run = topState ? topState.projects.reduce((n, p) => n + p.counts.running, 0) : 0;
  const wait = topState ? topState.projects.reduce((n, p) => n + p.counts.waiting + p.counts.failed, 0) : 0;
  $('#topnav').innerHTML = `
    <a href="#/" class="${on(/^#\/?$|^#\/kenh|^#\/video|^#\/tao-kenh/)}">${icon('home')}<span>Kênh của tôi</span>${wait ? `<span class="badge" title="Video cần bạn xem">${wait}</span>` : ''}</a>
    <a href="#/tai-khoan" class="${on(/^#\/tai-khoan/)}">${icon('user')}<span>Tài khoản AI</span>${topState && !topState.setup.ready ? '<span class="badge warn" title="Chưa cài đặt xong">!</span>' : ''}</a>
    <a href="#/tro-giup" class="${on(/^#\/tro-giup/)}">${icon('help')}<span>Trợ giúp</span></a>
    ${run ? `<span class="runchip" title="Video đang được làm">${'<i class="pulse"></i>'}${run} video đang làm</span>` : ''}`;
}
export const ROUTES = [
  [/^#\/?$/, viewHome],
  [/^#\/kenh\/([a-z][a-z0-9_]+)$/, viewChannel],
  [/^#\/video\/(ep[0-9]{2,3}_[a-z0-9_]+)$/, viewVideo],
  [/^#\/tai-khoan$/, viewAccounts],
  [/^#\/tao-kenh$/, viewCreate],
  [/^#\/tro-giup$/, viewHelp],
];

// ------------------------------------------------------------- Kênh của tôi ---
async function viewHome() {
  const draw = async () => {
    const d = topState = await api('/api/simple/home');
    renderTop();
    const attention = d.projects.flatMap((p) => p.active.filter((v) => v.status !== 'running' && v.status !== 'ready').map((v) => ({ ...v, ch: p.name })));
    const running = d.projects.flatMap((p) => p.active.filter((v) => v.status === 'running' || v.status === 'ready').map((v) => ({ ...v, ch: p.name })));
    const okN = d.setup.items.filter((x) => x.ok).length;
    const busyIds = new Set([...attention, ...running].map((v) => v.id));
    const recent = d.projects.flatMap((p) => p.recent ?? []).filter((v) => !busyIds.has(v.id)).sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0)).slice(0, 4);
    main.innerHTML = `
      ${head('Kênh của tôi', d.projects.length ? 'Chọn kênh để làm video mới, hoặc mở video đang chờ bạn.' : '', d.projects.length ? `<a class="btn" href="#/tao-kenh">${icon('plus')}Tạo kênh</a>` : '')}
      ${!d.setup.ready ? `<div class="setup card"><div class="setup-head"><div class="ring" style="--p:${Math.round((okN / d.setup.items.length) * 100)}"><span>${okN}/${d.setup.items.length}</span></div><div><h3>Hoàn tất cài đặt</h3><p class="muted small">Xưởng cần các tài khoản AI dưới đây để tự làm video.</p></div><a class="btn primary" href="#/tai-khoan">Mở Tài khoản AI</a></div>
        <ul class="checks">${d.setup.items.map((x) => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? icon('check') : '<i class="ring-s"></i>'}<span>${esc(x.label)}${x.ok ? '' : `<small>${esc(x.hint)}</small>`}</span></li>`).join('')}</ul></div>` : ''}
      ${!d.projects.length ? `<div class="hero card"><div class="hero-art">${icon('film')}</div><h2>Chào mừng đến Xưởng Phim</h2><p class="muted">Mỗi kênh YouTube là một <b>kênh</b> trong xưởng: chủ đề, khán giả, phong cách hình, giọng đọc. Tạo kênh xong, bạn chỉ cần gửi ý tưởng — xưởng viết kịch bản, dựng bản nháp để bạn xem.</p><a class="btn primary lg" href="#/tao-kenh">${icon('plus')}Tạo kênh đầu tiên</a></div>` : ''}
      ${attention.length ? `<section><h2 class="sec-h">Cần bạn xem <span class="count">${attention.length}</span></h2><div class="rlist card">${attention.map((v) => rowItem(v, d.projects.length > 1 ? v.ch : '')).join('')}</div></section>` : ''}
      ${running.length ? `<section><h2 class="sec-h">Đang làm <span class="count">${running.length}</span></h2><div class="rlist card">${running.map((v) => rowItem(v, d.projects.length > 1 ? v.ch : '')).join('')}</div></section>` : ''}
      ${recent.length ? `<section><div class="row spread"><h2 class="sec-h">Video gần đây</h2>${d.projects.length === 1 ? `<a class="small" href="#/kenh/${d.projects[0].id}">Xem tất cả →</a>` : ''}</div><div class="vgrid">${recent.map(videoCard).join('')}</div></section>` : ''}
      ${d.projects.length ? `<section><h2 class="sec-h">Kênh</h2><div class="cgrid">${d.projects.map((p) => `
        <div class="ccard card">
          <a class="ccover" href="#/kenh/${p.id}">${p.cover ? `<img loading="lazy" src="${media(p.cover.ep, p.cover.path)}" alt="">` : icon('tv')}</a>
          <div class="cbody"><a href="#/kenh/${p.id}" class="ctitle">${esc(p.name)}</a><div class="muted small clamp2">${esc(p.niche || '')}</div>
            <div class="row small cstats"><span>${p.counts.total} video</span>${p.counts.done ? `<span>${p.counts.done} hoàn tất</span>` : ''}${p.counts.running ? `<span class="t-run">${p.counts.running} đang làm</span>` : ''}${p.counts.waiting ? `<span class="t-rev">${p.counts.waiting} chờ bạn</span>` : ''}</div>
            ${p.p0 !== 'approved' ? `<a class="btn small" href="#/kenh/${p.id}">Xác nhận hồ sơ kênh</a>` : `<button class="btn primary small" data-new="${p.id}">${icon('plus')}Video mới</button>`}</div>
        </div>`).join('')}<a class="ccard add card" href="#/tao-kenh">${icon('plus')}<span>Tạo kênh mới</span></a></div></section>` : ''}`;
    $$('[data-new]').forEach((b) => (b.onclick = () => newVideo(b.dataset.new)));
  };
  await draw();
  live(draw, 8000);
}

// ------------------------------------------------------------------- Kênh ---
async function viewChannel(id) {
  const draw = async () => {
    const c = await api(`/api/simple/project?id=${id}`);
    const need = c.episodes.filter((v) => ['review', 'need_voice', 'failed'].includes(v.status));
    const doing = c.episodes.filter((v) => ['running', 'ready'].includes(v.status));
    const fmts = c.formats.filter((f) => !f.missing).map((f) => f.name).join(' · ');
    main.innerHTML = `
      ${head(esc(c.name), esc(c.niche || ''), `<button class="btn" id="profile">${icon('eye')}Hồ sơ kênh</button>${c.p0 === 'approved' ? `<button class="btn primary" id="newv">${icon('plus')}Video mới</button>` : ''}`, '<a href="#/">Kênh của tôi</a>')}
      <div class="meta-row">${fmts ? `<span>${icon('film')}${esc(fmts)}</span>` : ''}<span>${icon('mic')}${c.voice_mode === 'tts' ? `Giọng AI${c.voice_name ? ` · ${esc(c.voice_name)}` : ''}` : 'Tự thu âm'}</span><span>${icon('list')}${c.episodes.length} video</span></div>
      ${c.p0 !== 'approved' ? `<div class="callout warn">${icon('alert')}<div><b>Hồ sơ kênh chưa được xác nhận</b><p>Xem lại chủ đề, khán giả, phong cách và giọng đọc của kênh rồi bấm xác nhận — sau đó mới làm video được.</p></div><button class="btn primary" id="p0">Xem & xác nhận</button></div>` : ''}
      ${need.length ? `<section><h2 class="sec-h">Cần bạn xem <span class="count">${need.length}</span></h2><div class="rlist card">${need.map((v) => rowItem(v)).join('')}</div></section>` : ''}
      ${doing.length ? `<section><h2 class="sec-h">Đang làm <span class="count">${doing.length}</span></h2><div class="rlist card">${doing.map((v) => rowItem(v)).join('')}</div></section>` : ''}
      <section><h2 class="sec-h">Tất cả video</h2>
        ${c.episodes.length ? `<div class="vgrid">${c.p0 === 'approved' ? `<button class="vcard add" id="newv2">${icon('plus')}<b>Video mới</b><span class="small muted">Gửi một ý tưởng</span></button>` : ''}${c.episodes.map(videoCard).join('')}</div>`
          : `<div class="hero card slim">${icon('bulb', 'big')}<h3>Chưa có video nào</h3><p class="muted">Gửi ý tưởng đầu tiên — xưởng tìm hiểu chủ đề và viết kịch bản cho bạn đọc.</p>${c.p0 === 'approved' ? `<button class="btn primary lg" id="newv3">${icon('plus')}Video mới</button>` : ''}</div>`}
      </section>`;
    for (const b of ['#newv', '#newv2', '#newv3']) { const el = $(b); if (el) el.onclick = () => newVideo(id, c); }
    $('#profile').onclick = () => showProfile(c, false);
    if ($('#p0')) $('#p0').onclick = () => showProfile(c, true);
  };
  await draw();
  live(draw, 8000);
}

function profileHtml(c) {
  const ch = c.profile.channel ?? {}, st = c.profile.style ?? {}, vo = c.profile.voice ?? {};
  const val = (x) => (x == null || x === '' || /^\[ĐIỀN/.test(String(x)) ? '<span class="faint">— chưa có (AI tự chọn theo chủ đề)</span>' : esc(x));
  return `<div class="kv2">
    <div>Tên kênh</div><div><b>${esc(c.name)}</b></div>
    <div>Ngôn ngữ video</div><div>${langName(ch.language)}${ch.language === 'en' ? ' <span class="faint small">— lời, phụ đề, tiêu đề tiếng Anh</span>' : ''}</div>
    <div>Chủ đề</div><div>${val(ch.niche)}</div>
    <div>Khán giả</div><div>${val(ch.audience)}</div>
    <div>Giọng điệu</div><div>${val(ch.tone)}</div>
    <div>Xưng hô</div><div>${val(ch.address)}</div>
    <div>Kiểu video</div><div>${c.formats.map((f) => esc(f.name)).join(', ')}</div>
    <div>Phong cách hình</div><div>${val(st.visual)}</div>
    <div>Bảng màu</div><div>${val(st.theme)}</div>
    <div>Giọng đọc</div><div>${vo.mode === 'tts' ? `Giọng AI (ElevenLabs)${vo.voice_name ? ` — ${esc(vo.voice_name)}` : ''}` : 'Tự thu âm'}</div>
  </div>`;
}
async function showProfile(c, confirmP0) {
  const html = `${profileHtml(c)}<p class="small muted" style="margin-top:14px">Muốn sửa chi tiết? Bật <b>Chế độ chuyên gia</b> (góc trên bên phải) → kênh → tab Hồ sơ kênh.</p>${confirmP0 ? '<div class="callout info small">Bấm <b>Xác nhận hồ sơ</b> = bạn duyệt hồ sơ kênh (chốt P0). Mọi video của kênh sẽ theo hồ sơ này.</div>' : ''}`;
  const ok = await modal(`Hồ sơ kênh — ${c.name}`, html, { actions: confirmP0 ? [{ label: 'Xác nhận hồ sơ', cls: 'primary', icon: 'check', run: async () => { await api('/api/project/p0', { id: c.id, action: 'approve', confirm: true, note: 'Chủ kênh xem hồ sơ và bấm "Xác nhận hồ sơ" ở chế độ đơn giản của ứng dụng Xưởng Phim.' }); return true; } }] : [] });
  if (ok && confirmP0) { toast('Đã xác nhận hồ sơ kênh — giờ có thể làm video', 'ok'); viewChannel(c.id); }
}

// ------------------------------------------------------------- Video mới ---
const IDEA_EXAMPLES = ['Vì sao người Việt ăn Tết theo âm lịch?', 'Chuyện gì xảy ra nếu Trái Đất ngừng quay?', 'Trận Bạch Đằng 938: Ngô Quyền thắng bằng cách nào?', '5 thói quen tiền bạc giúp người trẻ tiết kiệm'];
async function newVideo(projectId, c) {
  c = c ?? await api(`/api/simple/project?id=${projectId}`);
  const fmts = c.formats.filter((f) => !f.missing && f.status !== 'draft');
  let fmt = fmts[0]?.id;
  const durs = (f) => (f?.kind === 'short' ? [30, 45, 60, 90] : [180, 300, 480, 720]);
  const durLabel = (s) => (s < 120 ? `${s} giây` : `${s / 60} phút`);
  const fmtOf = (id) => fmts.find((f) => f.id === id);
  let dsec = fmtOf(fmt)?.duration?.default ?? durs(fmtOf(fmt))[2];
  const html = `
    <label class="fld big"><b>Ý tưởng của bạn</b><div class="hint">Một câu hỏi, một chủ đề hay một câu chuyện — viết tự nhiên như kể cho bạn bè.</div>
      <textarea id="idea" rows="4" placeholder="Ví dụ: ${esc(IDEA_EXAMPLES[0])}"></textarea>
      <div class="examples">${IDEA_EXAMPLES.map((x) => `<span class="ex">${esc(x)}</span>`).join('')}</div></label>
    ${fmts.length > 1 ? `<div class="fld"><b>Kiểu video</b><div class="opts2" id="fmts">${fmts.map((f) => `<button type="button" class="opt ${f.id === fmt ? 'on' : ''}" data-f="${f.id}"><b>${esc(f.name)}</b><span class="small muted">${f.aspect === '9:16' ? 'Dọc 9:16 — Shorts, TikTok, Reels' : 'Ngang 16:9 — video YouTube thường'}</span></button>`).join('')}</div></div>` : ''}
    <div class="fld"><b>Độ dài</b><div class="chips" id="durs"></div></div>
    <details class="adv"><summary>Tùy chọn thêm</summary>
      <label class="fld"><b>Tên tạm của video</b><div class="hint">Bỏ trống thì lấy câu đầu của ý tưởng. Tiêu đề đăng YouTube sẽ được gợi ý sau.</div><input id="vtitle" maxlength="90"></label>
      <label class="fld"><b>Học theo một video mẫu (không bắt buộc)</b><div class="hint">Dán link YouTube của một video bạn thích: xưởng chỉ học <i>cách làm</i> (nhịp, cấu trúc, mở đầu) — không chép lời, hình hay nhạc.</div><input id="vsample" placeholder="https://www.youtube.com/watch?v=…"></label>
    </details>
    <div class="callout info small">${icon('spark')}<div>Bấm <b>Gửi ý tưởng</b>: xưởng tự tìm hiểu chủ đề, kiểm chứng số liệu rồi viết kịch bản (thường 10–25 phút). Bạn sẽ <b>đọc kịch bản trước</b> khi xưởng làm video.</div></div>`;
  const res = await modal('Video mới', html, {
    wide: true, closeLabel: 'Thôi',
    actions: [{ label: 'Gửi ý tưởng', cls: 'primary', icon: 'send', run: async (bg) => {
      const idea = $('#idea', bg).value.trim();
      if (idea.length < 8) { toast('Viết ý tưởng rõ hơn một chút (ít nhất một câu)', 'bad'); return false; }
      return api('/api/simple/idea', { project: c.id, idea, format: fmt, duration: dsec, title: $('#vtitle', bg).value.trim() || undefined, sample_url: $('#vsample', bg).value.trim() || undefined });
    } }],
    onOpen: (bg) => {
      const drawDurs = () => {
        const f = fmtOf(fmt);
        const opts = durs(f).filter((s) => !f?.duration?.max || s <= f.duration.max);
        if (!opts.includes(dsec)) dsec = opts.includes(f?.duration?.default) ? f.duration.default : opts[Math.min(2, opts.length - 1)];
        $('#durs', bg).innerHTML = opts.map((s) => `<button type="button" class="chip-btn ${s === dsec ? 'on' : ''}" data-d="${s}">${durLabel(s)}</button>`).join('');
      };
      drawDurs();
      bg.addEventListener('click', (e) => {
        const ex = e.target.closest('.ex'); if (ex) { $('#idea', bg).value = ex.textContent; $('#idea', bg).focus(); }
        const fb = e.target.closest('[data-f]'); if (fb) { fmt = fb.dataset.f; $$('#fmts .opt', bg).forEach((x) => x.classList.toggle('on', x === fb)); drawDurs(); }
        const db = e.target.closest('[data-d]'); if (db) { dsec = Number(db.dataset.d); drawDurs(); }
      });
    },
  });
  if (res?.ep) { toast('Đã gửi ý tưởng — xưởng bắt đầu viết kịch bản', 'ok'); location.hash = `#/video/${res.ep}`; }
}

// ------------------------------------------------------------------- Video ---
const ETA = { script: 'Thường mất 10–25 phút.', draft: 'Thường mất 30–90 phút — vẽ ảnh minh họa lâu nhất.', publish: 'Thường mất 10–20 phút.' };
const STAGE_DOING = { script: 'viết kịch bản', draft: 'làm bản nháp', publish: 'chuẩn bị xuất bản' };
const FAIL_HINT = {
  research: 'Bước tìm hiểu chủ đề bị dừng — thường do AI hết lượt dùng hoặc mất mạng. Thử lại sau ít phút; vẫn lỗi thì kiểm tra trang Tài khoản AI.',
  analyze_sample: 'Không học được video mẫu — link có thể sai, video bị chặn hoặc AI hết lượt dùng.',
  make_script: 'Bước viết kịch bản bị dừng — thường do Claude hết lượt dùng trong giờ này. Thử lại sau ít phút.',
  revise_script: 'Chưa sửa xong kịch bản — thử lại sau ít phút.',
  voice: 'Lồng tiếng không thành công — kiểm tra khóa ElevenLabs và số ký tự còn lại của gói ở trang Tài khoản AI.',
  storyboard: 'Bước lên phân cảnh bị dừng — thử lại; xưởng làm tiếp từ chỗ dừng.',
  images: 'Vẽ ảnh chưa xong — thường do hết hạn mức vẽ ảnh (Gemini khoảng 15 ảnh mỗi 5 giờ). Đợi vài giờ rồi thử lại, hoặc thêm ChatGPT làm dự phòng ở Tài khoản AI. Ảnh đã vẽ được giữ lại.',
  render_draft: 'Dựng video lỗi — bấm Thử lại; vẫn lỗi thì mở chi tiết kỹ thuật hoặc chế độ chuyên gia.',
  revise_draft: 'Chưa sửa xong theo yêu cầu — thử lại sau ít phút.',
  render_final: 'Dựng bản cuối lỗi — bấm Thử lại.',
  seo: 'Bước viết tiêu đề & mô tả bị dừng — thường do AI hết lượt dùng. Thử lại sau ít phút.',
  thumbs: 'Làm ảnh bìa lỗi — bấm Thử lại.',
  revise_publish: 'Chưa sửa xong gói đăng — thử lại sau ít phút.',
};

function stepper(v) {
  const i = STAGE_IDX[v.stage] ?? 0;
  return `<ol class="stepper">${STAGE_STEPS.map((s, k) => {
    const cls = v.stage === 'done' || k < i ? 'done' : k === i ? (v.status === 'running' ? 'cur run' : v.status === 'failed' ? 'cur bad' : 'cur') : '';
    return `<li class="${cls}"><span class="sd">${cls.startsWith('done') ? icon('check') : icon(s.icon)}</span><span class="sl">${s.label}</span></li>`;
  }).join('')}<li class="${v.stage === 'done' ? 'done' : ''}"><span class="sd">${icon(v.stage === 'done' ? 'check' : 'film')}</span><span class="sl">${v.published ? 'Đã đăng' : 'Hoàn tất'}</span></li></ol>`;
}

/** Video đã qua "Xuất bản" nhưng kịch bản/phân cảnh được sửa lại sau đó → phải xem bản nháp mới và Xuất bản lại. */
function reopenedNote(v) {
  if (!v.reopened) return '';
  return `<div class="callout warn">${icon('alert')}<div><b>Phân cảnh đã được sửa sau lần bạn bấm Xuất bản</b><p>Lần duyệt trước áp cho bản cũ. Xem bản nháp dựng từ phân cảnh mới; ưng thì bấm <b>Xuất bản</b> lần nữa để xưởng làm bản cuối.</p></div></div>`;
}

function stepList(v) {
  return `<ol class="tl">${v.steps.map((s) => {
    const cls = s.done ? 'done' : s.running ? 'run' : '';
    const p = s.progress;
    const pct = p && p.total ? Math.round((p.done / p.total) * 100) : null;
    const detail = s.running && s.started ? `Đã ${dur(Date.now() - s.started * 1000)}` : s.done ? 'Xong' : 'Chờ';
    const pdesc = p ? (s.id === 'images' ? `${p.done}/${p.total} ảnh` : `${p.phase ?? ''} ${pct}%`) : '';
    return `<li class="${cls}"><span class="tl-dot">${s.done ? icon('check') : s.running ? '<span class="spin"></span>' : ''}</span><div class="tl-main"><b>${esc(s.label)}</b>${p && (s.running || !s.done) ? `<div class="bar"><i style="width:${pct}%"></i></div><div class="small muted">${esc(pdesc)}</div>` : ''}</div><span class="small faint">${esc(detail)}</span></li>`;
  }).join('')}</ol>`;
}

function lightbox(src) { modal('', `<img class="lightbox" src="${src}" alt="">`, { wide: true, closeLabel: '' }); }

async function showLog(jobId, title = 'Chi tiết kỹ thuật') {
  let from = 0;
  await modal(title, '<p class="small muted">Nhật ký máy ghi khi làm video — dành cho người rành kỹ thuật. Bạn không cần đọc để dùng xưởng.</p><pre class="log" id="logp">Đang tải…</pre>', {
    wide: true,
    onOpen: (bg) => {
      const pre = $('#logp', bg);
      let first = true;
      const pull = async () => {
        if (!document.body.contains(bg)) return clearInterval(t);
        try {
          const r = await api(`/api/jobs/log?id=${jobId}&from=${from}`);
          if (first) { pre.textContent = ''; first = false; }
          if (r.text) { const atEnd = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 30; pre.textContent += r.text; from = r.size; if (atEnd) pre.scrollTop = pre.scrollHeight; }
          if (r.status !== 'running' && r.status !== 'queued') clearInterval(t);
        } catch (e) { pre.textContent += `\n[${e.message}]`; clearInterval(t); }
      };
      const t = setInterval(pull, 2000);
      pull();
    },
  });
}

function scriptReader(s, { showVisual = false } = {}) {
  if (!s) return '<div class="empty">Chưa có kịch bản.</div>';
  const chapters = [];
  for (const r of s.rows) { const last = chapters.at(-1); if (!last || (r.chapter && r.chapter !== last.name)) chapters.push({ name: r.chapter || '', rows: [r] }); else last.rows.push(r); }
  return `<article class="script ${showVisual ? 'show-vis' : ''}">
    ${s.title ? `<h2 class="script-title">${esc(s.title)}</h2>` : ''}
    <div class="script-meta"><span>${icon('mic')}~${clock(s.est_sec)} khi đọc</span><span>${icon('list')}${s.rows.length} đoạn</span><span>${s.words} ${s.lang && s.lang !== 'vi' ? 'từ' : 'chữ'}</span></div>
    ${s.promise ? `<div class="promise"><span>Xem xong, người xem sẽ</span><p>${esc(s.promise.replace(/[*][*]/g, ''))}</p>${s.message ? `<span>Thông điệp chính</span><p>${esc(s.message.replace(/[*][*]/g, ''))}</p>` : ''}</div>` : ''}
    ${chapters.map((c) => `<section class="chap">${c.name ? `<h3>${esc(c.name)}</h3>` : ''}${c.rows.map((r) => `<div class="line"><p>${r.role && !/^(người dẫn|narrator)/i.test(r.role) ? `<b>${esc(r.role)}:</b> ` : ''}${esc(r.voice)}</p>${r.vi && r.vi !== '—' ? `<span class="dich">Dịch: ${esc(r.vi)}</span>` : ''}${r.onscreen ? `<span class="ost">Chữ trên hình: ${esc(r.onscreen)}</span>` : ''}${r.visual ? `<div class="vis">${icon('image')}${esc(r.visual)}</div>` : ''}</div>`).join('')}</section>`).join('')}
  </article>`;
}
async function showScript(v) { await modal('Kịch bản', scriptReader(v.results.script), { wide: true }); }
async function showDraft(v) { const d = v.results.draft; await modal('Bản nháp', d ? `<video class="player" controls autoplay src="${media(v.id, d.path, d.mtime)}"></video>` : 'Chưa có bản nháp', { wide: true }); }

async function viewVideo(ep) {
  let v = await api(`/api/simple/episode?ep=${ep}`);
  let panelKey = '';
  let interval = 0;
  const shown = new Set();
  main.innerHTML = '<div id="vhead"></div><div class="vlayout"><div id="vpanel"></div><aside id="vside"></aside></div>';

  const paintHead = () => {
    const meta = [v.format === 'short' ? 'Short dọc 9:16' : v.format === 'long' ? 'Video ngang 16:9' : '', fmtLen(v.duration_sec)].filter(Boolean).join(' · ');
    $('#vhead').innerHTML = `${head(esc(v.title), esc(meta), '', `<a href="#/">Kênh của tôi</a> › <a href="#/kenh/${v.project}">${esc(v.project_name ?? 'Kênh')}</a>`)}${stepper(v)}`;
  };
  const paintSide = () => {
    const r = v.results ?? {};
    const links = [
      r.script ? `<button class="linkbtn" data-a="script">${icon('pen')}Xem kịch bản</button>` : '',
      r.draft && v.stage !== 'draft' ? `<button class="linkbtn" data-a="draft">${icon('play')}Xem bản nháp</button>` : '',
      r.draft || r.master ? `<button class="linkbtn" data-a="folder">${icon('folder')}Mở thư mục video</button>` : '',
      v.running ? `<button class="linkbtn" data-a="log">${icon('list')}Chi tiết kỹ thuật</button>` : '',
    ].filter(Boolean).join('');
    $('#vside').innerHTML = `
      ${v.idea ? `<div class="card side"><h4>Ý tưởng ban đầu</h4><p class="small">${esc(v.idea)}</p></div>` : v.topic && v.topic !== v.title ? `<div class="card side"><h4>Chủ đề</h4><p class="small">${esc(v.topic)}</p></div>` : ''}
      ${links ? `<div class="card side"><h4>Kết quả</h4>${links}</div>` : ''}
      ${v.requests?.length ? `<div class="card side"><h4>Bạn đã yêu cầu sửa</h4><ul class="reqs">${v.requests.slice().reverse().map((q) => `<li><span class="faint small">${esc(String(q.at).replace('T', ' ').slice(0, 16))} · ${esc({ script: 'kịch bản', draft: 'bản nháp', publish: 'gói đăng' }[q.stage] ?? q.stage)}</span><div class="small">${esc(q.text)}</div></li>`).join('')}</ul></div>` : ''}`;
  };

  const act = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast(okMsg, 'ok'); await refresh(true); return r; } catch (e) { fail(e); return null; } };
  const resume = () => act(() => api('/api/simple/resume', { ep }), 'Xưởng làm tiếp rồi');
  const revise = async (stage, what, placeholder) => {
    const text = await askText(`Yêu cầu sửa ${what}`, 'Bạn muốn sửa gì?', '', { placeholder, okLabel: 'Gửi yêu cầu', hint: 'Viết tự nhiên, càng cụ thể càng tốt. Xưởng sửa xong sẽ báo bạn xem lại.' });
    if (text) await act(() => api('/api/simple/revise', { ep, stage, text }), 'Đã gửi yêu cầu — xưởng đang sửa');
  };

  const panels = {
    running() {
      return `<div class="card panel">
        <div class="panel-head"><span class="spin lg"></span><div><h2>Xưởng đang ${STAGE_DOING[v.stage] ?? 'làm'}</h2><p class="muted small">${ETA[v.stage] ?? ''} Có thể đóng cửa sổ này — xưởng vẫn làm tiếp (để máy bật).</p></div>
          <div class="row"><button class="btn ghost" data-a="log">${icon('list')}Chi tiết</button><button class="btn danger ghost" data-a="stop">${icon('stop')}Dừng</button></div></div>
        <div id="vsteps">${stepList(v)}</div>
        <div id="galwrap" ${v.results.images.length ? '' : 'hidden'}><h3 class="sub3">Ảnh minh họa <span id="galn" class="faint"></span></h3><div class="gallery ${v.format === 'short' ? 'tall' : ''}" id="gal"></div></div>
      </div>`;
    },
    review_script() {
      const s = v.results.script;
      return `<div class="card panel">
        <div class="panel-head">${icon('pen', 'pico')}<div><h2>Kịch bản đã xong — mời bạn đọc</h2><p class="muted small">Đọc như người xem sẽ nghe. Ưng thì duyệt để xưởng làm bản nháp video; chưa ưng thì yêu cầu sửa.</p></div></div>
        <div class="toolbar"><label class="switch small"><input type="checkbox" id="vis"> Hiện ghi chú hình ảnh</label></div>
        <div id="scriptbox">${scriptReader(s)}</div>
        <div class="actbar"><button class="btn lg" data-a="rev-script">${icon('edit')}Yêu cầu sửa</button><button class="btn primary lg" data-a="approve-script">${icon('check')}Duyệt kịch bản · làm bản nháp</button></div>
      </div>`;
    },
    review_draft() {
      const d = v.results.draft;
      return `<div class="card panel">
        <div class="panel-head">${icon('play', 'pico')}<div><h2>Bản nháp đã xong — mời bạn xem</h2><p class="muted small">Xem hết một lượt. Ưng thì bấm Xuất bản để có bản cuối, ảnh bìa và mô tả; chưa ưng thì ghi điều muốn sửa.</p></div></div>
        ${reopenedNote(v)}
        <div class="player-wrap ${v.format === 'short' ? 'tall' : ''}"><video class="player" controls preload="metadata" src="${media(ep, d.path, d.mtime)}"></video></div>
        <div class="small faint center">${esc(d.name)} · ${size(d.size)} · dựng ${ago(d.mtime / 1000)}</div>
        <div class="actbar"><button class="btn lg" data-a="rev-draft">${icon('edit')}Yêu cầu sửa</button><button class="btn primary lg" data-a="publish">${icon('send')}Xuất bản</button></div>
      </div>`;
    },
    kit() { return kitHtml(v); },
    need_voice() {
      return `<div class="card panel">
        <div class="panel-head">${icon('mic', 'pico')}<div><h2>Đến lượt bạn thu âm</h2><p class="muted small">Kênh này tự thu giọng. Đọc kịch bản theo đúng thứ tự (có thể nghỉ giữa các đoạn) rồi tải file lên — xưởng tự khớp giọng với kịch bản và làm tiếp.</p></div></div>
        <div class="row"><button class="btn" data-a="script">${icon('pen')}Xem kịch bản</button><button class="btn" data-a="copy-script">${icon('copy')}Chép lời đọc</button></div>
        <label class="drop" id="drop"><input type="file" id="vfile" accept=".wav,.mp3,.m4a,.flac,audio/*" hidden>${icon('upload', 'big')}<b>Chọn file thu âm</b><span class="small muted">.wav, .mp3, .m4a hoặc .flac · tối đa 600 MB</span><div class="bar" hidden><i></i></div></label>
      </div>`;
    },
    failed() {
      const fl = v.failure ?? {};
      return `<div class="card panel">
        <div class="panel-head">${icon('alert', 'pico bad')}<div><h2>Bước “${esc(fl.label ?? '')}” chưa xong</h2><p class="small">${esc(FAIL_HINT[fl.step] ?? 'Có lỗi khi làm bước này. Bấm Thử lại — xưởng làm tiếp từ chỗ dừng.')}</p></div></div>
        ${stepList(v)}
        ${fl.tail ? `<details class="adv"><summary>Thông báo lỗi (kỹ thuật)</summary><pre class="log small">${esc(fl.tail)}</pre></details>` : ''}
        <div class="actbar">${fl.job ? `<button class="btn" data-a="faillog">${icon('list')}Chi tiết kỹ thuật</button>` : ''}<button class="btn primary lg" data-a="resume">${icon('refresh')}Thử lại</button></div>
      </div>`;
    },
    ready() {
      const what = { script: 'tự tìm hiểu chủ đề và viết kịch bản', draft: 'lồng tiếng, lên phân cảnh, vẽ ảnh minh họa (tốn hạn mức vẽ ảnh) và dựng bản nháp', publish: 'dựng bản cuối, viết tiêu đề & mô tả, làm ảnh bìa' }[v.stage] ?? 'làm tiếp';
      return `<div class="card panel">
        <div class="panel-head">${icon('refresh', 'pico')}<div><h2>Video đang tạm dừng</h2><p class="muted small">Chặng <b>${esc(v.stage_name)}</b> còn dở. Bấm Tiếp tục để xưởng ${v.reopened ? 'làm nốt phần còn dở và dựng lại bản nháp từ phân cảnh mới' : esc(what)}.</p></div></div>
        ${reopenedNote(v)}
        ${stepList(v)}
        <div class="actbar"><button class="btn primary lg" data-a="resume">${icon('play')}Tiếp tục</button></div>
      </div>`;
    },
    idea() {
      return `<div class="card panel"><div class="panel-head">${icon('bulb', 'pico')}<div><h2>Video này chưa được gửi đi</h2><p class="muted small">Video được tạo ở chế độ chuyên gia và còn ở bước brief. Mở chế độ chuyên gia (góc trên bên phải) để hoàn thiện brief, hoặc tạo video mới từ trang kênh.</p></div></div></div>`;
    },
  };

  const keyOf = () => {
    const r = v.results;
    if (v.status === 'running') return `running|${v.stage}|${v.running?.id}`;
    if (v.status === 'review' && v.stage === 'script') return `rs|${r.script?.words}|${r.script?.rows.length}|${r.script_status}`;
    if (v.status === 'review' && v.stage === 'draft') return `rd|${r.draft?.mtime}`;
    if ((v.status === 'review' && v.stage === 'publish') || v.status === 'done') return `kit|${v.status}|${v.published}|${r.master?.mtime}|${r.thumbs.map((t) => t.mtime).join(',')}|${r.seo?.status}|${r.seo?.chosen_title}`;
    return `${v.status}|${v.stage}|${v.failure?.job ?? ''}|${JSON.stringify(v.steps.map((s) => s.done))}`;
  };
  const paintPanel = () => {
    const k = keyOf();
    const panelName = v.status === 'review' ? (v.stage === 'script' ? 'review_script' : v.stage === 'draft' ? 'review_draft' : 'kit') : v.status === 'done' ? 'kit' : v.status;
    if (k !== panelKey) {
      panelKey = k;
      shown.clear();
      $('#vpanel').innerHTML = (panels[panelName] ?? panels.idea)();
      if (panelName === 'kit') bindKit(v, refresh);
      if (panelName === 'need_voice') bindUpload();
      const vis = $('#vis'); if (vis) vis.onchange = () => $('.script')?.classList.toggle('show-vis', vis.checked);
    } else if (v.status === 'running') {
      $('#vsteps').innerHTML = stepList(v);
    }
    if (v.status === 'running') paintGallery();
  };
  const paintGallery = () => {
    const imgs = v.results.images;
    const gal = $('#gal'); if (!gal) return;
    if (imgs.length) $('#galwrap').hidden = false;
    $('#galn').textContent = v.results.images_total ? `${Math.min(imgs.length, v.results.images_total)}/${v.results.images_total}` : `${imgs.length}`;
    const initial = shown.size === 0;
    for (const im of imgs.slice().reverse()) {
      const key = `${im.path}@${im.mtime}`;
      if (shown.has(key)) continue;
      shown.add(key);
      const old = gal.querySelector(`[data-p="${CSS.escape(im.path)}"]`); if (old) old.remove();
      const a = document.createElement('button');
      a.className = initial ? 'gimg' : 'gimg new';
      a.dataset.p = im.path;
      a.innerHTML = `<img src="${media(ep, im.path, im.mtime)}" alt="">`;
      a.onclick = () => lightbox(media(ep, im.path, im.mtime));
      gal.prepend(a);
    }
  };
  function bindUpload() {
    const inp = $('#vfile');
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const safe = f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').replace(/[^\w .()-]/g, '_');
      const bar = $('#drop .bar'); bar.hidden = false;
      try {
        await upload(`/api/simple/upload?ep=${ep}&name=${encodeURIComponent(safe)}`, f, (p) => { $('i', bar).style.width = `${Math.round(p * 100)}%`; });
        toast('Đã nhận file thu âm', 'ok');
        await resume();
      } catch (e) { fail(e); bar.hidden = true; }
    };
  }

  async function refresh(force = false) {
    try { v = await api(`/api/simple/episode?ep=${ep}`); } catch (e) { if (!e.offline) fail(e); return; }
    if (!$('#vhead') || location.hash !== `#/video/${ep}`) return; // đã sang trang khác
    if (force) panelKey = '';
    paintHead(); paintPanel(); paintSide();
    const want = v.status === 'running' ? 3000 : 8000;
    if (want !== interval) { interval = want; live(() => refresh(), want); }
  }

  // nút bấm (ủy quyền sự kiện cho cả trang)
  main.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'log') { if (v.running) showLog(v.running.id); return; }
    if (a === 'faillog') { showLog(v.failure.job); return; }
    if (a === 'script') { showScript(v); return; }
    if (a === 'draft') { showDraft(v); return; }
    if (a === 'folder') { act(() => api('/api/simple/open', { ep, sub: 'renders' })); return; }
    if (a === 'copy-script') { copyText(v.results.script.rows.map((r) => r.voice).join('\n\n'), 'Đã chép lời đọc'); return; }
    if (a === 'stop') { if (await confirmBox('Dừng việc đang làm?', ['Phần đã xong được giữ lại. Bấm Tiếp tục lúc khác để làm nốt.'], 'Dừng', 'danger')) act(() => api('/api/simple/stop', { ep }), 'Đã dừng'); return; }
    if (a === 'resume') { b.disabled = true; await resume(); b.disabled = false; return; }
    if (a === 'rev-script') return revise('script', 'kịch bản', 'Ví dụ: mở đầu gây tò mò hơn; bớt số liệu ở đoạn giữa; thêm ví dụ về…; kết bài nhắc người xem…');
    if (a === 'rev-draft') return revise('draft', 'bản nháp', 'Ví dụ: ảnh ở giây 0:15 chưa đúng nhân vật; chữ to hơn; đoạn cuối nhanh quá; đổi câu "…" thành "…"');
    if (a === 'approve-script') {
      const tts = v.voice_mode === 'tts';
      const ok = await confirmBox('Duyệt kịch bản và làm bản nháp?', [
        'Bấm Duyệt = bạn đồng ý với kịch bản này (gồm cả phần tìm hiểu chủ đề phía sau nó).',
        tts ? 'Xưởng sẽ tự lồng tiếng AI, lên phân cảnh, vẽ ảnh minh họa và dựng bản nháp — thường 30–90 phút.' : 'Sau đó bạn tải file thu âm lên; xưởng lên phân cảnh, vẽ ảnh minh họa và dựng bản nháp.',
        'Vẽ ảnh sẽ dùng hạn mức tạo ảnh của tài khoản AI bạn đã gắn.',
      ], 'Duyệt · làm bản nháp');
      if (ok) { b.disabled = true; await act(() => api('/api/simple/approve_script', { ep }), tts ? 'Đã duyệt — xưởng bắt đầu làm bản nháp' : 'Đã duyệt — mời bạn tải file thu âm'); }
      return;
    }
    if (a === 'publish') {
      const ok = await confirmBox('Xuất bản video này?', [
        'Bấm Xuất bản = bạn duyệt bản nháp này (cùng phân cảnh và hình ảnh của nó).',
        'Xưởng dựng bản cuối chuẩn âm lượng YouTube, viết 3 tiêu đề + mô tả + thẻ, làm 3 ảnh bìa — thường 10–20 phút.',
        'Chưa đăng lên YouTube: bạn chọn tiêu đề, ảnh bìa rồi tự đăng.',
      ], 'Xuất bản');
      if (ok) { b.disabled = true; await act(() => api('/api/simple/publish', { ep }), 'Đã duyệt bản nháp — xưởng đang làm bản cuối'); }
    }
  };

  paintHead(); paintPanel(); paintSide();
  interval = v.status === 'running' ? 3000 : 8000;
  live(() => refresh(), interval);
}

// ----------------------------------------------------------- Gói xuất bản ---
function kitHtml(v) {
  const r = v.results, seo = r.seo;
  const done = v.status === 'done';
  const m = r.master;
  const ttl = seo?.titles ?? [];
  const thumbs = r.thumbs ?? [];
  const chosenT = seo?.chosen_title ?? 1, chosenTh = seo?.chosen_thumbnail ?? 1;
  const hasKit = m && seo && thumbs.length;
  // Kênh không nói tiếng Việt: bản dịch cho chủ kênh đọc — chỉ để hiểu, nút Chép vẫn chép bản gốc
  const vi = (s, cls = 'dich') => s ? `<span class="${cls}">Dịch: ${esc(s)}</span>` : '';
  const viBox = (s) => s ? `<div class="dich-box">Dịch: ${esc(s)}</div>` : '';
  if (!hasKit) return `<div class="card panel"><div class="panel-head">${icon('alert', 'pico')}<div><h2>Gói đăng chưa đủ</h2><p class="muted small">Thiếu ${[!m && 'bản cuối', !seo && 'tiêu đề & mô tả', !thumbs.length && 'ảnh bìa'].filter(Boolean).join(', ')}.</p></div></div>${v.status !== 'done' ? `<div class="actbar"><button class="btn primary" data-a="resume">${icon('play')}Làm nốt</button></div>` : ''}</div>`;
  return `<div class="kit">
    <div class="card panel">
      <div class="panel-head">${icon(done ? 'check' : 'send', 'pico ok')}<div><h2>${done ? (v.published ? 'Video đã đăng' : 'Gói đăng đã chốt — sẵn sàng đăng YouTube') : 'Gói đăng đã sẵn sàng'}</h2><p class="muted small">${v.published ? (v.youtube_url ? `Trên YouTube: <a href="${esc(v.youtube_url)}" target="_blank" rel="noopener">${esc(v.youtube_url)}</a>` : 'Mọi thứ của video nằm ở đây: bản cuối, tiêu đề, ảnh bìa, mô tả.') : done ? 'Làm theo 5 bước cuối trang để đăng lên YouTube.' : 'Chọn một tiêu đề và một ảnh bìa, xem lại mô tả, rồi bấm Chốt gói đăng.'}</p></div></div>
      <div class="kit-video ${v.format === 'short' ? 'tall' : ''}">
        <video class="player" controls preload="metadata" src="${media(v.id, m.path, m.mtime)}"></video>
        <div class="kit-file"><b>${icon('film')}Video bản cuối</b><div class="small muted">${esc(m.name)} · ${size(m.size)}</div><div class="small faint">Âm lượng chuẩn YouTube (-14 LUFS)</div>
          <div class="row"><a class="btn small" href="${media(v.id, m.path)}" download="${esc(m.name)}">${icon('download')}Tải xuống</a><button class="btn small" data-k="folder">${icon('folder')}Mở thư mục</button></div>
          ${r.srt ? `<div class="small" style="margin-top:6px"><a href="${media(v.id, r.srt)}" download>Phụ đề (.srt)</a></div>` : ''}</div>
      </div>
    </div>
    <div class="card panel"><h3 class="kh">${icon('pen')}Tiêu đề ${done ? '' : '<span class="faint small">— chọn một</span>'}</h3>
      <div class="choices">${ttl.map((t, i) => `<label class="choice ${i + 1 === chosenT ? 'on' : ''}"><input type="radio" name="ktitle" value="${i + 1}" ${i + 1 === chosenT ? 'checked' : ''} ${done ? 'disabled' : ''}><span class="ct">${esc(t)}${vi(seo.titles_vi?.[i])}</span><span class="cc ${t.length > 60 ? 'warn' : ''}" title="Nên ≤ 60 ký tự để không bị cắt trên điện thoại">${t.length}/100</span><button type="button" class="icon-btn" data-copy="${esc(t)}" title="Chép">${icon('copy')}</button></label>`).join('')}</div></div>
    <div class="card panel"><h3 class="kh">${icon('image')}Ảnh bìa ${done ? '' : '<span class="faint small">— chọn một</span>'}</h3>
      <div class="thumbs3">${thumbs.map((t, i) => `<label class="tchoice ${i + 1 === chosenTh ? 'on' : ''}"><input type="radio" name="kthumb" value="${i + 1}" ${i + 1 === chosenTh ? 'checked' : ''} ${done ? 'disabled' : ''}><img src="${media(v.id, t.path, t.mtime)}" alt=""><span class="tfoot"><span>Ảnh ${i + 1}</span><span class="row">${!done && thumbs.length === 3 ? `<button type="button" class="btn small ghost" data-bg="${i + 1}">Đổi ảnh nền</button>` : ''}<a class="btn small ghost" href="${media(v.id, t.path)}" download="thumb_${i + 1}.jpg" title="Tải xuống">${icon('download')}</a></span></span>${seo.thumb_texts_vi?.[i] ? `<span class="dich" style="padding:0 10px 8px">Dịch chữ trên ảnh: ${esc(seo.thumb_texts_vi[i])}</span>` : ''}</label>`).join('')}</div>
      <p class="small faint">1280×720 · chữ dựng bằng font chuẩn (không để AI vẽ chữ).</p></div>
    <div class="card panel"><div class="row spread"><h3 class="kh">${icon('list')}Mô tả</h3><button class="btn small" data-copy-el="kdesc">${icon('copy')}Chép mô tả</button></div>
      <pre class="desc" id="kdesc">${esc(seo.description)}</pre>${viBox(seo.description_vi)}
      <div class="row spread"><h3 class="kh">Thẻ (tags)</h3><button class="btn small" data-copy-el="ktags">${icon('copy')}Chép thẻ</button></div>
      <div class="tags" id="ktags">${esc(seo.tags)}</div>${viBox(seo.tags_vi)}
      ${seo.hashtags.length ? `<div class="row small">${seo.hashtags.slice(0, 3).map((h) => `<span class="chip">${esc(h)}</span>`).join('')}<span class="faint">3 hashtag đầu hiện cạnh tiêu đề</span></div>` : ''}
      ${seo.pinned ? `<div class="row spread"><h3 class="kh">Bình luận ghim</h3><button class="btn small" data-copy-el="kpin">${icon('copy')}Chép</button></div><div class="pinned" id="kpin">${esc(seo.pinned)}</div>${viBox(seo.pinned_vi)}` : ''}
    </div>
    ${done && !v.published ? `<div class="card panel"><h3 class="kh">${icon('tv')}Đăng lên YouTube</h3><ol class="howto">
        <li>Mở <a href="https://studio.youtube.com" target="_blank" rel="noopener">YouTube Studio</a> → <b>Tạo</b> → <b>Tải video lên</b> → chọn file bản cuối.</li>
        <li>Dán <b>tiêu đề ${chosenT}</b>, <b>mô tả</b> và <b>thẻ</b> (nút Chép ở trên).</li>
        <li>Tải lên <b>ảnh bìa ${chosenTh}</b>.</li>
        <li>Mục “Nội dung bị thay đổi hoặc tổng hợp”: chọn <b>Có</b> nếu video dùng giọng/hình AI giống người thật hoặc sự kiện thật. Khai báo đúng “Dành cho trẻ em”.</li>
        <li>Lên lịch hoặc công khai, rồi ghim bình luận.</li></ol>
        ${seo.compliance ? `<details class="adv"><summary>Lưu ý tuân thủ của video này</summary>${mdRender(seo.compliance, { frontmatter: false })}</details>` : ''}
        <div class="actbar"><button class="btn primary lg" data-k="published">${icon('check')}Tôi đã đăng video</button></div></div>`
      : done ? '' : `<div class="actbar sticky"><button class="btn lg" data-k="revise">${icon('edit')}Yêu cầu sửa</button><button class="btn primary lg" data-k="finalize">${icon('check')}Chốt gói đăng</button></div>`}
  </div>`;
}
function bindKit(v, refresh) {
  const box = $('#vpanel');
  box.onchange = (e) => {
    if (e.target.name === 'ktitle') $$('.choice', box).forEach((l) => l.classList.toggle('on', l.contains(e.target)));
    if (e.target.name === 'kthumb') $('.tchoice', box).forEach((l) => l.classList.toggle('on', l.contains(e.target)));
  };
  box.onclick = async (e) => {
    const c = e.target.closest('[data-copy]'); if (c) { e.preventDefault(); copyText(c.dataset.copy, 'Đã chép tiêu đề'); return; }
    const ce = e.target.closest('[data-copy-el]'); if (ce) { copyText($(`#${ce.dataset.copyEl}`).textContent, 'Đã chép'); return; }
    const bgb = e.target.closest('[data-bg]'); if (bgb) { e.preventDefault(); pickThumbBg(v, Number(bgb.dataset.bg), refresh); return; }
    const k = e.target.closest('[data-k]'); if (!k) return;
    const a = k.dataset.k;
    try {
      if (a === 'folder') await api('/api/simple/open', { ep: v.id, sub: 'renders' });
      if (a === 'revise') {
        const text = await askText('Yêu cầu sửa gói đăng', 'Bạn muốn sửa gì?', '', { placeholder: 'Ví dụ: tiêu đề ngắn hơn, có từ "Bạch Đằng"; chữ ảnh bìa 2 đổi thành "…"; mô tả thêm nguồn tham khảo', okLabel: 'Gửi yêu cầu' });
        if (text) { await api('/api/simple/revise', { ep: v.id, stage: 'publish', text }); toast('Đã gửi — xưởng đang sửa gói đăng', 'ok'); refresh(true); }
      }
      if (a === 'finalize') {
        const t = Number($('input[name=ktitle]:checked', box)?.value), th = Number($('input[name=kthumb]:checked', box)?.value);
        const ok = await confirmBox('Chốt gói đăng?', [`Tiêu đề ${t}: ${v.results.seo.titles[t - 1] ?? ''}`, `Ảnh bìa ${th}.`, 'Bấm Chốt = bạn duyệt gói đăng (tiêu đề, ảnh bìa, mô tả, thẻ). Sau đó bạn tự đăng lên YouTube.'], 'Chốt gói đăng');
        if (ok) { await api('/api/simple/finalize', { ep: v.id, title: t, thumbnail: th }); toast('Đã chốt gói đăng 🎉', 'ok'); refresh(true); }
      }
      if (a === 'published') {
        const url = await modal('Đánh dấu đã đăng', '<label class="fld"><b>Link video trên YouTube (không bắt buộc)</b><input id="yturl" placeholder="https://youtu.be/…"></label>', { actions: [{ label: 'Xác nhận đã đăng', cls: 'primary', run: (bg) => ({ url: $('#yturl', bg).value.trim() }) }], closeLabel: 'Thôi' });
        if (url) { await api('/api/simple/published', { ep: v.id, url: url.url }); toast('Đã ghi nhận — chúc video nhiều lượt xem!', 'ok'); refresh(true); }
      }
    } catch (x) { fail(x); }
  };
}
async function pickThumbBg(v, n, refresh) {
  const imgs = v.results.images;
  if (!imgs.length) { toast('Video chưa có ảnh minh họa nào', 'bad'); return; }
  const pick = await modal(`Đổi ảnh nền cho ảnh bìa ${n}`, `<p class="small muted">Chọn một ảnh minh họa của video — chữ ảnh bìa giữ nguyên.</p><div class="gallery pick ${v.format === 'short' ? 'tall' : ''}">${imgs.map((im) => `<button class="gimg" data-img="${esc(im.path)}"><img loading="lazy" src="${media(v.id, im.path, im.mtime)}" alt=""></button>`).join('')}</div>`, {
    wide: true, closeLabel: 'Thôi',
    onOpen: (bg, close) => bg.addEventListener('click', (e) => { const b = e.target.closest('[data-img]'); if (b) close(b.dataset.img); }),
  });
  if (!pick) return;
  try { await api('/api/simple/thumb_bg', { ep: v.id, n, image: pick }); toast(`Đang làm lại ảnh bìa ${n}…`, 'ok'); refresh(true); } catch (e) { fail(e); }
}

// ------------------------------------------------------------ Tài khoản AI ---
async function viewAccounts() {
  const [t, home] = await Promise.all([api('/api/simple/team'), api('/api/simple/home')]);
  topState = home; renderTop();
  const optLabel = (o) => `${o.name}${o.ready ? '' : ` — ${o.why}`}`;
  main.innerHTML = `
    ${head('Tài khoản AI', 'Gắn tài khoản AI cho các phần việc chính. Xưởng tự lo phần còn lại.')}
    <section><h2 class="sec-h">Ai làm việc gì</h2>
      <div class="card team">${t.groups.map((g) => `
        <div class="trow" data-g="${g.id}"><div class="tinfo"><b>${esc(g.name)}</b><span class="small muted">${esc(g.desc)}</span></div>
          <label class="tsel"><span class="small faint">Chính</span><select data-f="primary">${g.options.map((o) => `<option value="${o.id}" ${o.id === g.primary ? 'selected' : ''}>${esc(optLabel(o))}</option>`).join('')}${!g.primary ? '<option value="" selected>— chọn —</option>' : ''}</select></label>
          <label class="tsel"><span class="small faint">Dự phòng khi hết lượt</span><select data-f="backup"><option value="">Không dùng</option>${g.options.map((o) => `<option value="${o.id}" ${o.id === g.backup ? 'selected' : ''}>${esc(optLabel(o))}</option>`).join('')}</select></label>
          <span class="tstate">${(() => { const p = g.options.find((o) => o.id === g.primary); return p ? (p.ready ? `<span class="pill ok">${icon('check')}Sẵn sàng</span>` : `<span class="pill bad">${esc(p.why)}</span>`) : '<span class="pill bad">Chưa chọn</span>'; })()}</span></div>`).join('')}
        ${t.fixed.map((f) => `<div class="trow fixed"><div class="tinfo"><b>${esc(f.name)}</b><span class="small muted">${esc(f.who)}</span></div><span class="tstate"><span class="pill idle">Cố định</span></span></div>`).join('')}
      </div></section>
    <section><h2 class="sec-h">Tài khoản & công cụ</h2>
      <div class="cgrid conns">${t.conns.map((c) => `
        <div class="card conn" data-c="${c.id}"><div class="row spread"><b>${esc(c.name)}</b>${c.ready ? `<span class="pill ok">${icon('check')}${c.kind === 'api' ? 'Đã kết nối' : 'Có trên máy'}</span>` : `<span class="pill ${c.kind === 'api' ? 'idle' : 'bad'}">${esc(c.why ?? '')}</span>`}</div>
          <p class="small muted">${esc(c.note)}</p>
          ${c.kind === 'api' ? `<div class="keyrow"><input type="password" autocomplete="off" placeholder="${c.key_saved ? 'Đã lưu khóa — dán khóa mới để thay' : 'Dán khóa API'}" data-key><button class="btn small ${c.key_saved ? '' : 'primary'}" data-connect>${c.key_saved ? 'Kiểm tra' : 'Lưu & kết nối'}</button></div>${c.model ? `<div class="small faint">Model: ${esc(c.model)}${c.image_model ? ` · ảnh: ${esc(c.image_model)}` : ''}</div>` : ''}`
            : c.ready ? '' : '<div class="small">Cài đặt rồi đăng nhập, sau đó mở lại trang này.</div>'}
        </div>`).join('')}</div>
      <p class="small faint">Khóa API lưu mã hóa trên máy này (Windows DPAPI), không gửi đi đâu ngoài nhà cung cấp. Gói thuê bao (Claude, Gemini, ChatGPT) dùng qua công cụ trên máy — không cần khóa.</p></section>
    <section><h2 class="sec-h">Máy tính</h2><div class="card"><ul class="checks">${home.setup.items.map((x) => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? icon('check') : '<i class="ring-s"></i>'}<span>${esc(x.label)}${x.ok ? '' : `<small>${esc(x.hint)}</small>`}</span></li>`).join('')}</ul></div></section>`;
  main.onchange = async (e) => {
    const row = e.target.closest('[data-g]'); if (!row) return;
    const primary = $('[data-f=primary]', row).value, backup = $('[data-f=backup]', row).value;
    if (!primary) return;
    try { await api('/api/simple/team', { group: row.dataset.g, primary, backup: backup || null }); toast('Đã lưu', 'ok'); viewAccounts(); } catch (x) { fail(x); viewAccounts(); }
  };
  main.onclick = async (e) => {
    const b = e.target.closest('[data-connect]'); if (!b) return;
    const card = b.closest('[data-c]');
    b.disabled = true; b.classList.add('busy');
    try { const r = await api('/api/simple/connect', { id: card.dataset.c, key: $('[data-key]', card).value }); toast(r.message, r.ok ? 'ok' : 'bad'); if (r.ok) viewAccounts(); }
    catch (x) { fail(x); } finally { b.disabled = false; b.classList.remove('busy'); }
  };
}

// -------------------------------------------------------------- Tạo kênh ---
const CKEY = 'xuongphim_kenh_moi_v1';
const NICHES = ['Lịch sử Việt Nam kể bằng hoạt hình', 'Khoa học vui cho mọi người', 'Thiên nhiên & thế giới động vật', 'Tài chính cá nhân cho người trẻ', 'Truyện cổ tích & ngụ ngôn', 'Công nghệ & AI dễ hiểu'];
const AUDIENCES = ['Học sinh, sinh viên 13–24 tuổi', 'Người đi làm 22–35 tuổi', 'Phụ huynh và trẻ em 6–12 tuổi', 'Người lớn tuổi thích tìm hiểu'];
const TONES = ['Kể chuyện cuốn hút, gần gũi', 'Hài hước, nhanh, nhiều bất ngờ', 'Điềm tĩnh, sâu sắc, đáng tin', 'Sôi nổi, truyền cảm hứng'];
const ADDRESSES = ['mình – bạn', 'tôi – các bạn', 'chúng ta', 'anh/chị – em'];
const ADDRESSES_EN = ['I – you', 'we – you', 'nhân vật dẫn chuyện tự xưng tên'];
const LANGS = [['vi', 'Tiếng Việt', 'Cho khán giả Việt Nam'], ['en', 'Tiếng Anh', 'Cho khán giả nước ngoài — kịch bản và gói đăng kèm bản dịch tiếng Việt để bạn duyệt']];
const langName = (l) => (l === 'en' ? 'Tiếng Anh' : 'Tiếng Việt');
const VISUALS = [
  ['Hoạt hình 2D màu nước', 'Tranh hoạt hình 2D phong cách màu nước, nét mềm, màu ấm, ánh sáng dịu; nhân vật đơn giản, biểu cảm rõ.'],
  ['Minh họa phẳng hiện đại', 'Minh họa phẳng (flat) hiện đại, khối màu rõ, ít chi tiết, nền gọn; dễ đọc trên điện thoại.'],
  ['Hoạt hình 3D dễ thương', 'Hoạt hình 3D kiểu phim gia đình, bo tròn, màu tươi, ánh sáng mềm, nhân vật đáng yêu.'],
  ['Ảnh chân thực điện ảnh', 'Ảnh chân thực kiểu điện ảnh, ánh sáng có chiều sâu, màu điện ảnh; không người thật nhận diện được.'],
  ['Tranh sơn dầu cổ điển', 'Tranh sơn dầu cổ điển, nét cọ rõ, tông màu trầm ấm, bố cục như tranh lịch sử.'],
];
async function viewCreate() {
  const meta = await api('/api/wizard');
  const fmts = meta.formats.filter((f) => f.status !== 'draft');
  let d = { name: '', language: 'vi', niche: '', audience: '', tone: '', address: 'mình – bạn', formats: fmts[0] ? [fmts[0].id] : [], visual: '', theme: 'default', voice: { mode: 'tts' } };
  try { d = { ...d, ...JSON.parse(localStorage.getItem(CKEY) || '{}') }; } catch { /* nháp hỏng */ }
  const save = () => localStorage.setItem(CKEY, JSON.stringify(d));
  const STEPS = ['Kênh', 'Kiểu video', 'Hình ảnh', 'Giọng đọc', 'Xem lại'];
  let step = 0;
  let voiceList = null;
  const chips = (arr, key) => `<div class="examples">${arr.map((x) => `<span class="ex" data-fill="${key}">${esc(x)}</span>`).join('')}</div>`;
  const field = (key, label, hint, ex, { area = false, ph = '' } = {}) => `<label class="fld"><b>${label}</b>${hint ? `<div class="hint">${hint}</div>` : ''}${area ? `<textarea data-k="${key}" rows="3" placeholder="${esc(ph)}">${esc(d[key])}</textarea>` : `<input data-k="${key}" value="${esc(d[key])}" placeholder="${esc(ph)}">`}${ex ? chips(ex, key) : ''}</label>`;
  const bodies = [
    () => `${field('name', 'Tên kênh', 'Tên hiện trên YouTube. Đổi sau được.', null, { ph: 'Ví dụ: Sử Việt Hoạt Hình' })}
      <div class="fld"><b>Video nói tiếng gì?</b><div class="hint">Lời đọc, phụ đề, tiêu đề và mô tả trên YouTube làm bằng ngôn ngữ này. Bạn vẫn làm việc với xưởng bằng tiếng Việt.</div><div class="opts2">${LANGS.map(([id, n, h]) => `<button type="button" class="opt ${d.language === id ? 'on' : ''}" data-lang="${id}"><b>${n}</b><span class="small muted">${h}</span></button>`).join('')}</div></div>
      ${field('niche', 'Kênh nói về gì?', 'Một câu về chủ đề chính.', NICHES, { ph: 'Ví dụ: Lịch sử Việt Nam kể bằng hoạt hình' })}
      ${field('audience', 'Ai sẽ xem?', 'Khán giả chính — giúp AI chọn cách nói và ví dụ.', AUDIENCES)}
      ${field('tone', 'Giọng điệu', '', TONES)}
      <div class="fld"><b>Xưng hô với người xem</b><div class="chips">${(d.language === 'en' ? ADDRESSES_EN : ADDRESSES).map((a) => `<button type="button" class="chip-btn ${d.address === a ? 'on' : ''}" data-addr="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>`,
    () => `<p class="muted">Chọn kiểu video kênh sẽ làm (chọn được cả hai).</p><div class="opts2">${fmts.map((f) => `<button type="button" class="opt big ${d.formats.includes(f.id) ? 'on' : ''}" data-fmt="${f.id}"><span class="fmt-ico ${f.aspect === '9:16' ? 'tall' : ''}"></span><b>${esc(f.name)}</b><span class="small muted">${f.aspect === '9:16' ? 'Dọc 9:16 · 15 giây – 3 phút' : 'Ngang 16:9 · từ 1 phút'}</span><span class="small">${esc(f.suits || f.description || '')}</span></button>`).join('')}</div>`,
    () => `<div class="fld"><b>Phong cách hình ảnh</b><div class="hint">AI vẽ mọi ảnh minh họa theo phong cách này. Chọn một mẫu rồi sửa thêm nếu muốn.</div><div class="examples">${VISUALS.map(([n, t]) => `<span class="ex" data-vis="${esc(t)}">${esc(n)}</span>`).join('')}</div><textarea data-k="visual" rows="3" placeholder="Mô tả phong cách hình…">${esc(d.visual)}</textarea></div>
      <div class="fld"><b>Bảng màu của chữ & khung</b><div class="hint">Màu nền, chữ và màu nhấn khi dựng video, ảnh bìa.</div><div class="swatches">${meta.themes.map((t) => `<button type="button" class="swatch ${d.theme === t.id ? 'on' : ''}" data-theme="${t.id}" title="${esc(t.description)}"><span class="sw" style="background:linear-gradient(135deg,${t.colors.bg2} 0%,${t.colors.bg} 70%)"><span style="color:${t.colors.fg}">Aa</span><i style="background:${t.colors.accent}"></i></span><span class="small">${esc(t.name)}</span></button>`).join('')}</div></div>`,
    () => `<div class="opts2"><button type="button" class="opt ${d.voice.mode === 'tts' ? 'on' : ''}" data-vmode="tts"><b>${icon('spark')}Giọng AI</b><span class="small muted">Xưởng tự lồng tiếng bằng ElevenLabs — nhanh, đều giọng. Cần khóa ElevenLabs.</span></button><button type="button" class="opt ${d.voice.mode === 'human' ? 'on' : ''}" data-vmode="human"><b>${icon('mic')}Tôi tự thu âm</b><span class="small muted">Bạn đọc kịch bản rồi tải file lên, xưởng tự khớp giọng.</span></button></div>
      <div id="voices">${d.voice.mode === 'tts' ? '<div class="loading small">Đang tải danh sách giọng…</div>' : ''}</div>`,
    () => `${profileHtml({ name: d.name, formats: fmts.filter((f) => d.formats.includes(f.id)), profile: { channel: { language: d.language, niche: d.niche, audience: d.audience, tone: d.tone, address: d.address }, style: { visual: d.visual, theme: meta.themes.find((t) => t.id === d.theme)?.name }, voice: { mode: d.voice.mode, voice_name: d.voice.voice_name } } })}
      <div class="callout info small" style="margin-top:16px">${icon('check')}<div>Bấm <b>Tạo kênh</b> = bạn xác nhận hồ sơ kênh này (chốt P0). Sửa chi tiết sau ở chế độ chuyên gia.</div></div>`,
  ];
  const valid = (i) => (i === 0 ? d.name.trim().length >= 2 && d.niche.trim().length >= 3 : i === 1 ? d.formats.length > 0 : i === 3 ? d.voice.mode === 'human' || !!d.voice.voice_id : true);
  const errMsg = ['Điền tên kênh và chủ đề', 'Chọn ít nhất một kiểu video', '', 'Chọn một giọng đọc (hoặc "Tôi tự thu âm")'];
  const draw = () => {
    main.innerHTML = `${head('Tạo kênh mới', 'Năm bước ngắn — có gợi ý sẵn, bấm vào để điền.', '', '<a href="#/">Kênh của tôi</a>')}
      <div class="wiz card"><ol class="wsteps">${STEPS.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}" data-go="${i}"><span>${i < step ? icon('check') : i + 1}</span>${s}</li>`).join('')}</ol>
        <div class="wbody">${bodies[step]()}</div>
        <div class="actbar"><button class="btn" data-nav="-1" ${step === 0 ? 'disabled' : ''}>${icon('back')}Quay lại</button>${step < STEPS.length - 1 ? `<button class="btn primary" data-nav="1">Tiếp${icon('next')}</button>` : `<button class="btn primary lg" data-create>${icon('check')}Tạo kênh</button>`}</div></div>`;
    if (step === 3 && d.voice.mode === 'tts') loadVoices();
  };
  const voiceHtml = () => {
    if (!voiceList) return '<div class="loading small">Đang tải danh sách giọng…</div>';
    if (voiceList.need_key) return `<div class="callout info"><div><b>Kết nối ElevenLabs</b><p class="small">Dán khóa API ElevenLabs (elevenlabs.io → Profile → API Keys). Khóa lưu mã hóa trên máy này.</p><div class="keyrow"><input type="password" id="elkey" placeholder="Khóa API ElevenLabs"><button class="btn primary small" data-elkey>Lưu & tải giọng</button></div></div></div>`;
    if (!voiceList.ok) return `<div class="callout warn small">${esc(voiceList.message ?? 'Không tải được danh sách giọng')}</div>`;
    return `<div class="voices">${voiceList.voices.map((x) => `<div class="voice ${d.voice.voice_id === x.id ? 'on' : ''}" data-voice="${x.id}" data-vname="${esc(x.name)}"><button type="button" class="icon-btn play" data-prev="${esc(x.preview ?? '')}" ${x.preview ? '' : 'disabled'} title="Nghe thử">${icon('play')}</button><div><b>${esc(x.name)}</b><div class="small muted">${esc([x.labels?.gender, x.labels?.accent, x.labels?.age, x.labels?.use_case ?? x.labels?.description].filter(Boolean).join(' · ') || x.category || '')}</div></div>${d.voice.voice_id === x.id ? icon('check', 'okc') : ''}</div>`).join('')}</div><p class="small faint">${d.language === 'en' ? 'Giọng tiếng Anh: chọn giọng có nhãn American/British, hoặc giọng đa ngôn ngữ — nghe thử trước.' : 'Giọng tiếng Việt: chọn giọng có nhãn Vietnamese, hoặc giọng đa ngôn ngữ — nghe thử trước.'}</p>`;
  };
  const loadVoices = async () => { if (!voiceList || voiceList.lang !== d.language) { try { voiceList = { ...(await api(`/api/simple/voices?lang=${d.language}`)), lang: d.language }; } catch (e) { voiceList = { ok: false, message: e.message }; } } const el = $('#voices'); if (el && d.voice.mode === 'tts') el.innerHTML = voiceHtml(); };
  const audio = new Audio();
  main.oninput = (e) => { const k = e.target.dataset.k; if (k) { d[k] = e.target.value; save(); } };
  main.onclick = async (e) => {
    const t = e.target;
    const fill = t.closest('[data-fill]'); if (fill) { d[fill.dataset.fill] = fill.textContent; save(); draw(); return; }
    const vis = t.closest('[data-vis]'); if (vis) { d.visual = vis.dataset.vis; save(); draw(); return; }
    const addr = t.closest('[data-addr]'); if (addr) { d.address = addr.dataset.addr; save(); draw(); return; }
    const lg = t.closest('[data-lang]'); if (lg) { d.language = lg.dataset.lang; const opts = d.language === 'en' ? ADDRESSES_EN : ADDRESSES; if (!opts.includes(d.address)) d.address = opts[0]; save(); draw(); return; }
    const fm = t.closest('[data-fmt]'); if (fm) { const id = fm.dataset.fmt; d.formats = d.formats.includes(id) ? d.formats.filter((x) => x !== id) : [...d.formats, id]; save(); draw(); return; }
    const th = t.closest('[data-theme]'); if (th) { d.theme = th.dataset.theme; save(); draw(); return; }
    const vm = t.closest('[data-vmode]'); if (vm) { d.voice = { ...d.voice, mode: vm.dataset.vmode }; save(); draw(); return; }
    const pv = t.closest('[data-prev]'); if (pv) { e.stopPropagation(); if (pv.dataset.prev) { audio.src = pv.dataset.prev; audio.play().catch(() => toast('Không phát được bản nghe thử', 'bad')); } return; }
    const vo = t.closest('[data-voice]'); if (vo) { d.voice = { mode: 'tts', voice_id: vo.dataset.voice, voice_name: vo.dataset.vname }; save(); $('#voices').innerHTML = voiceHtml(); return; }
    if (t.closest('[data-elkey]')) { try { const r = await api('/api/simple/connect', { id: 'elevenlabs', key: $('#elkey').value }); toast(r.message, r.ok ? 'ok' : 'bad'); if (r.ok) { voiceList = null; loadVoices(); } } catch (x) { fail(x); } return; }
    const go = t.closest('[data-go]'); if (go) { const i = Number(go.dataset.go); if (i < step || [...Array(i).keys()].every(valid)) { step = i; draw(); } else toast(errMsg[[...Array(i).keys()].find((k) => !valid(k))], 'bad'); return; }
    const nav = t.closest('[data-nav]'); if (nav) { const n = Number(nav.dataset.nav); if (n > 0 && !valid(step)) { toast(errMsg[step], 'bad'); return; } step = Math.max(0, Math.min(STEPS.length - 1, step + n)); draw(); return; }
    const cr = t.closest('[data-create]');
    if (cr) {
      cr.disabled = true; cr.classList.add('busy');
      try {
        const r = await api('/api/simple/channel', { name: d.name, language: d.language, niche: d.niche, audience: d.audience, tone: d.tone, address: d.address, formats: d.formats, visual: d.visual, theme: d.theme, voice: d.voice });
        localStorage.removeItem(CKEY);
        toast(r.p0 ? 'Đã tạo kênh — gửi ý tưởng đầu tiên nhé!' : `Đã tạo kênh. ${r.warning ?? ''}`, r.p0 ? 'ok' : '');
        location.hash = `#/kenh/${r.id}`;
      } catch (x) { fail(x); cr.disabled = false; cr.classList.remove('busy'); }
    }
  };
  draw();
}

// ---------------------------------------------------------------- Trợ giúp ---
function viewHelp() {
  main.innerHTML = `${head('Trợ giúp', 'Xưởng Phim làm video YouTube cùng bạn: AI làm, bạn quyết.')}
    <div class="help">
      <div class="card"><h3>Làm một video — 4 bước</h3>
        <ol class="howto big">
          <li><b>Ý tưởng.</b> Ở trang kênh bấm <b>Video mới</b>, viết ý tưởng, chọn độ dài → <b>Gửi ý tưởng</b>. Xưởng tự tìm hiểu chủ đề, kiểm chứng số liệu, viết kịch bản.</li>
          <li><b>Kịch bản.</b> Đọc kịch bản. Chưa ưng → <b>Yêu cầu sửa</b> (viết bằng lời). Ưng → <b>Duyệt kịch bản</b>: xưởng lồng tiếng, vẽ ảnh, dựng bản nháp.</li>
          <li><b>Bản nháp.</b> Xem video nháp ngay trong ứng dụng. Chưa ưng → <b>Yêu cầu sửa</b>. Ưng → <b>Xuất bản</b>.</li>
          <li><b>Xuất bản.</b> Nhận video bản cuối, 3 tiêu đề, 3 ảnh bìa, mô tả và thẻ. Chọn tiêu đề + ảnh bìa → <b>Chốt gói đăng</b> → tự đăng lên YouTube theo hướng dẫn.</li>
        </ol></div>
      <div class="card"><h3>Câu hỏi thường gặp</h3>
        <details><summary>Mất bao lâu?</summary><p>Kịch bản 10–25 phút · bản nháp 30–90 phút (vẽ ảnh lâu nhất) · xuất bản 10–20 phút. Bấm vào video để xem đang làm đến đâu và từng ảnh vừa vẽ xong.</p></details>
        <details><summary>Tôi có phải ngồi chờ không?</summary><p>Không. Có thể đóng cửa sổ — xưởng vẫn làm tiếp miễn là máy bật. Mở lại ứng dụng để xem kết quả.</p></details>
        <details><summary>Tốn tiền gì?</summary><p>Xưởng dùng các gói AI bạn đã có (Claude, Gemini, ChatGPT) qua công cụ trên máy, và ElevenLabs nếu dùng giọng AI. Kết nối API chính thức (trả theo lượt) thì tính trên tài khoản API của bạn.</p></details>
        <details><summary>Báo “hết hạn mức” hoặc lỗi?</summary><p>Mỗi gói AI giới hạn số lượt trong vài giờ (vẽ ảnh hay hết nhất). Đợi rồi bấm <b>Thử lại</b> — phần đã xong được giữ. Thêm tài khoản <b>dự phòng</b> ở trang Tài khoản AI để xưởng tự chuyển khi hết lượt.</p></details>
        <details><summary>Bấm Duyệt nghĩa là gì?</summary><p>Mỗi nút Duyệt / Xuất bản / Chốt là quyết định của bạn: xưởng chỉ làm bước tiếp theo khi bạn bấm. AI không bao giờ tự duyệt thay bạn.</p></details>
        <details><summary>Video có bị chép của người khác không?</summary><p>Không. Khi học theo video mẫu, xưởng chỉ học cách làm (nhịp, cấu trúc) và tự kiểm để không trùng lời. Hình, nhạc, lời đều là của kênh bạn.</p></details>
        <details><summary>Chế độ chuyên gia là gì?</summary><p>Màn hình đầy đủ cho người làm xưởng: từng bước, từng file, chốt duyệt G0–G5, vai trò AI chi tiết, khóa API, nhật ký. Bật/tắt ở góc trên bên phải — hai chế độ dùng chung dữ liệu.</p></details>
      </div>
    </div>`;
}
