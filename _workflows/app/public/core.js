// =============================================================================
// core.js — Phần dùng chung của giao diện Xưởng Phim (cả chế độ đơn giản và chuyên gia)
// =============================================================================
export const TOKEN = document.querySelector('meta[name=studio-token]').content;
export const main = document.getElementById('main');
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
export const fmtDate = (s) => (s ? new Date(s * 1000).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');
export const fmtDay = (ms) => (ms ? new Date(ms).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const dur = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? `${h} giờ ` : '') + `${m} phút ${String(x).padStart(2, '0')} giây`; };
export const ago = (sec) => { const d = Math.max(0, Date.now() / 1000 - sec); return d < 60 ? 'vừa xong' : d < 3600 ? `${Math.floor(d / 60)} phút trước` : d < 86400 ? `${Math.floor(d / 3600)} giờ trước` : `${Math.floor(d / 86400)} ngày trước`; };
export const clock = (sec) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const size = (b) => (b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.round(b / 1e3) + ' KB');
export const foldVi = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
export const media = (ep, p, bust) => `/media?ep=${encodeURIComponent(ep)}&f=${encodeURIComponent(p)}${bust ? `&t=${Math.round(bust)}` : ''}`;

// ------------------------------------------------------------------- biểu tượng ---
const P = {
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', play: '<path d="M8 5.5v13l11-6.5z"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>', back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>', download: '<path d="M12 4v12M7 11l5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>', pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>', send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>', link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
};
export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? ''}</svg>`;

// ------------------------------------------------------------------- máy chủ ---
export async function api(url, body) {
  const opt = body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json', 'x-studio-token': TOKEN }, body: JSON.stringify(body) };
  let r;
  try { r = await fetch(url, opt); } catch { const e = new Error('Mất kết nối với ứng dụng — cửa sổ Xưởng Phim còn mở không?'); e.offline = true; throw e; }
  const j = await r.json().catch(() => ({ ok: false, error: `Phản hồi hỏng (${r.status})` }));
  if (!r.ok) { const e = new Error(j.error || r.statusText); e.data = j; throw e; }
  return j;
}
export async function upload(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('x-studio-token', TOKEN);
    x.upload.onprogress = (e) => onProgress?.(e.loaded / (e.total || 1));
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* */ } x.status < 300 ? resolve(j) : reject(new Error(j.error || `Lỗi ${x.status}`)); };
    x.onerror = () => reject(new Error('Mất kết nối khi tải lên'));
    x.send(file);
  });
}

// ---------------------------------------------------------------- thông báo ---
export function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.innerHTML = `${kind === 'ok' ? icon('check') : kind === 'bad' ? icon('alert') : ''}<span>${esc(msg)}</span>`;
  document.getElementById('toasts').append(t);
  setTimeout(() => t.classList.add('out'), kind === 'bad' ? 8500 : 4000);
  setTimeout(() => t.remove(), kind === 'bad' ? 9000 : 4500);
}
export const fail = (e) => toast(e.message + (e.data?.errors ? '\n' + e.data.errors.slice(0, 8).join('\n') : ''), 'bad');
export async function copyText(text, label = 'Đã chép') {
  try { await navigator.clipboard.writeText(text); toast(label, 'ok'); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(label, 'ok'); }
}

let modalCount = 0;
export const modalOpen = () => modalCount > 0;
/** Hộp thoại: actions [{label, cls, value | run(bg) → false để giữ hộp}] */
export function modal(title, html, { wide = false, actions = [], closeLabel = 'Đóng', onOpen } = {}) {
  return new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Đóng">${icon('x')}</button></div><div class="mbody">${html}</div><div class="acts">${closeLabel ? `<button data-close class="ghost">${esc(closeLabel)}</button>` : ''}${actions.map((a, i) => `<button data-i="${i}" class="${a.cls ?? ''}">${a.icon ? icon(a.icon) : ''}${esc(a.label)}</button>`).join('')}</div></div>`;
    modalCount++;
    const close = (v) => { bg.remove(); modalCount--; document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (ev) => { if (ev.key === 'Escape') close(null); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', async (ev) => {
      if (ev.target === bg || ev.target.closest('[data-close]')) return close(null);
      const b = ev.target.closest('button[data-i]');
      if (!b) return;
      const a = actions[Number(b.dataset.i)];
      if (a.run) { b.disabled = true; b.classList.add('busy'); try { const r = await a.run(bg); if (r !== false) close(r ?? true); } catch (e) { fail(e); } finally { b.disabled = false; b.classList.remove('busy'); } }
      else close(a.value ?? true);
    });
    document.body.append(bg);
    onOpen?.(bg, close);
    const f = $('textarea,input:not([type=radio]):not([type=checkbox])', bg); if (f) f.focus();
  });
}
export const confirmBox = (title, lines, okLabel = 'Vẫn tiếp tục', cls = 'primary') => modal(title, `<div class="notice">${lines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`, { actions: [{ label: okLabel, cls, value: true }], closeLabel: 'Thôi' });
export const askText = (title, label, preset = '', { placeholder = '', okLabel = 'Gửi', hint = '' } = {}) => modal(title, `<label class="fld"><b>${esc(label)}</b>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}<textarea id="askt" placeholder="${esc(placeholder)}">${esc(preset)}</textarea></label>`, { actions: [{ label: okLabel, cls: 'primary', run: (bg) => { const v = $('#askt', bg).value.trim(); if (!v) { toast('Chưa ghi gì', 'bad'); return false; } return v; } }], closeLabel: 'Thôi' });

// Markdown gọn để xem hồ sơ, kịch bản (không chạy HTML trong file)
export function mdRender(text, { frontmatter = true } = {}) {
  let t = String(text ?? '');
  let fm = '';
  const m = t.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) { if (frontmatter) fm = `<details><summary>Thông tin đầu file (frontmatter)</summary><pre>${esc(m[1])}</pre></details>`; t = t.slice(m[0].length); }
  const out = []; const lines = t.split('\n'); let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre>${esc(buf.join('\n'))}</pre>`); continue; }
    if (/^\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const body = rows.filter((r) => !/^\|\s*:?-{2,}/.test(r));
      out.push(`<div class="tbl"><table>${body.map((r, n) => `<tr>${cells(r).map((c) => (n === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</table></div>`);
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { out.push(`<h${Math.min(4, h[1].length + 1)}>${inline(h[2])}</h${Math.min(4, h[1].length + 1)}>`); i++; continue; }
    if (/^\s*[-*]\s+/.test(l)) { const buf = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) buf.push(`<li>${inline(lines[i++].replace(/^\s*[-*]\s+(\[[ x]\]\s*)?/, ''))}</li>`); out.push(`<ul>${buf.join('')}</ul>`); continue; }
    if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(inline(lines[i++].replace(/^>\s?/, ''))); out.push(`<blockquote>${buf.join('<br>')}</blockquote>`); continue; }
    if (!l.trim()) { i++; continue; }
    const buf = []; while (i < lines.length && lines[i].trim() && !/^(#|\||```|>|\s*[-*]\s)/.test(lines[i])) buf.push(inline(lines[i++]));
    out.push(`<p>${buf.join('<br>')}</p>`);
  }
  return `<div class="md">${fm}${out.join('')}</div>`;
}

// --------------------------------------------------------------- làm mới trang ---
let liveTimer = null;
const idle = () => !modalOpen() && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !document.hidden;
export function live(fn, ms) { clearInterval(liveTimer); liveTimer = setInterval(() => { if (idle()) fn(); }, ms); }
export function stopLive() { clearInterval(liveTimer); liveTimer = null; }

// ---------------------------------------------------------------- chế độ ---
const MODE_KEY = 'xuongphim_mode';
export const getMode = () => (localStorage.getItem(MODE_KEY) === 'expert' ? 'expert' : 'simple');
export const setMode = (m) => localStorage.setItem(MODE_KEY, m === 'expert' ? 'expert' : 'simple');
