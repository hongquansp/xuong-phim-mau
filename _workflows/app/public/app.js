// =============================================================================
// app.js — Khởi động ứng dụng Xưởng Phim: khung trang, đổi chế độ, điều hướng
//   Chế độ ĐƠN GIẢN (mặc định, simple.js): kênh → video (ý tưởng → kịch bản → bản nháp → xuất bản) → tài khoản AI
//   Chế độ CHUYÊN GIA (expert.js): đủ mọi bước, chốt G0–G5, vai trò, khóa, việc nền
// =============================================================================
import { main, $, esc, icon, getMode, setMode, stopLive, modalOpen } from './core.js';
import * as Expert from './expert.js';
import * as Simple from './simple.js';

// Đường dẫn tương ứng giữa hai chế độ (mở cùng một thứ khi đổi chế độ)
const toExpert = (h) => h
  .replace(/^#\/video\//, '#/tap/')
  .replace(/^#\/kenh\//, '#/du-an/')
  .replace(/^#\/tai-khoan$/, '#/vai-tro')
  .replace(/^#\/tao-kenh$/, '#/tao-du-an')
  .replace(/^#\/tro-giup$/, '#/huong-dan');
const toSimple = (h) => h
  .replace(/^#\/tap\//, '#/video/')
  .replace(/^#\/du-an\/([a-z][a-z0-9_]*).*$/, '#/kenh/$1')
  .replace(/^#\/(vai-tro|khoa|may)(\/.*)?$/, '#/tai-khoan')
  .replace(/^#\/tao-du-an$/, '#/tao-kenh')
  .replace(/^#\/huong-dan$/, '#/tro-giup')
  .replace(/^#\/viec(\/.*)?$/, '#/');

function shell(mode) {
  document.body.dataset.mode = mode;
  const sw = $('#mode-switch');
  sw.innerHTML = mode === 'simple'
    ? `${icon('gear')}<span>Chế độ chuyên gia</span>`
    : `${icon('spark')}<span>Về chế độ đơn giản</span>`;
  sw.title = mode === 'simple'
    ? 'Xem đủ mọi bước, chốt duyệt G0–G5, vai trò AI, khóa API, việc nền — dành cho người làm xưởng'
    : 'Chỉ còn: ý tưởng → kịch bản → bản nháp → xuất bản';
}

let busy = false;
async function route() {
  if (busy) return;
  busy = true;
  try {
    stopLive();
    const mode = getMode();
    let h = location.hash || '#/';
    const t = mode === 'simple' ? toSimple(h) : toExpert(h);
    if (t !== h) { history.replaceState(null, '', t); h = t; }
    shell(mode);
    if (mode === 'expert') Expert.renderNav(); else Simple.renderTop();
    const routes = mode === 'simple' ? Simple.ROUTES : Expert.ROUTES;
    for (const [re, fn] of routes) {
      const m = h.match(re);
      if (!m) continue;
      main.onclick = main.oninput = main.onchange = null; // trang trước có thể gắn sự kiện lên main
      main.classList.remove('fade-in'); void main.offsetWidth; main.classList.add('fade-in');
      try { await fn(...m.slice(1)); }
      catch (e) {
        main.innerHTML = `<div class="empty-state">${icon('alert', 'big')}<h2>Không mở được trang này</h2><p class="muted">${esc(e.message)}</p><a class="btn" href="#/">Về trang đầu</a></div>`;
      }
      window.scrollTo(0, 0);
      return;
    }
    main.innerHTML = `<div class="empty-state">${icon('help', 'big')}<h2>Không có trang này</h2><a class="btn" href="#/">Về trang đầu</a></div>`;
  } finally { busy = false; }
}

$('#mode-switch').addEventListener('click', () => {
  const next = getMode() === 'simple' ? 'expert' : 'simple';
  setMode(next);
  const h = location.hash || '#/';
  const t = next === 'simple' ? toSimple(h) : toExpert(h);
  if (t !== h) location.hash = t; // hashchange → route
  else route();
  if (next === 'expert') Expert.refreshState();
});
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ khởi động ---
if (getMode() === 'expert') await Expert.refreshState();
await route();
setInterval(() => {
  if (modalOpen() || document.hidden) return;
  if (getMode() === 'expert') Expert.refreshState(); else Simple.refreshTop();
}, 8000);
