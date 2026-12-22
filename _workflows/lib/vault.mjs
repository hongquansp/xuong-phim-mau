// =============================================================================
// vault.mjs — Kho khóa API của người dùng (ứng dụng Xưởng Phim, giai đoạn 5)
//
// Khóa nằm ở .secrets/vault.json (gitignore; agent không mở thư mục .secrets/).
// Trên Windows mỗi khóa được mã hóa bằng DPAPI phạm vi tài khoản Windows hiện tại
// (chỉ đúng người dùng này trên đúng máy này giải mã được). Máy khác: lưu thường,
// quyền file 600, kèm cảnh báo.
//
// Giao diện không bao giờ trả khóa về trình duyệt — chỉ trả "đã lưu / chưa lưu".
// Khóa chỉ được giải mã ngay trước khi gọi API hoặc chạy script (biến môi trường của tiến trình con).
// Thử nghiệm: đặt STUDIO_VAULT_FILE=<file tạm> để không đụng kho thật.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as P from './paths.mjs';

export const VAULT_FILE = process.env.STUDIO_VAULT_FILE || path.join(P.ROOT, '.secrets', 'vault.json');
export const KEY_NAME_RE = /^[A-Z][A-Z0-9_]{2,60}$/;

/** Khóa xưởng biết dùng vào việc gì (giao diện hiện sẵn các ô này). */
export const KNOWN_KEYS = {
  GEMINI_API_KEY: { name: 'Google Gemini API (AI Studio)', url: 'https://aistudio.google.com/apikey', provider: 'gemini' },
  OPENAI_API_KEY: { name: 'OpenAI API', url: 'https://platform.openai.com/api-keys', provider: 'openai' },
  ANTHROPIC_API_KEY: { name: 'Anthropic API (Claude)', url: 'https://console.anthropic.com/settings/keys', provider: 'anthropic' },
  ELEVENLABS_API_KEY: { name: 'ElevenLabs (giọng đọc)', url: 'https://elevenlabs.io/app/settings/api-keys', provider: 'elevenlabs' },
};

const isWin = process.platform === 'win32';
function ps(script, input) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { input, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`DPAPI lỗi: ${(r.stderr || '').trim().split('\n')[0]}`);
  return r.stdout.trim();
}
// Vào/ra đều là base64 để không vướng mã hóa ký tự của console
const PROTECT = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,$null,'CurrentUser'))";
const UNPROTECT = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect($b,$null,'CurrentUser'))";

function load() {
  if (!fs.existsSync(VAULT_FILE)) return { version: 1, keys: {} };
  return JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8'));
}
function save(v) {
  fs.mkdirSync(path.dirname(VAULT_FILE), { recursive: true });
  fs.writeFileSync(VAULT_FILE, JSON.stringify(v, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
}

/** Danh sách khóa: tên + ngày lưu + cách bảo vệ. KHÔNG có giá trị. */
export function listKeys() {
  const v = load();
  const names = new Set([...Object.keys(KNOWN_KEYS), ...Object.keys(v.keys)]);
  return [...names].map((k) => ({
    key: k,
    ...(KNOWN_KEYS[k] ?? { name: k }),
    saved: !!v.keys[k],
    set_at: v.keys[k]?.set_at ?? null,
    protector: v.keys[k]?.protector ?? null,
    env: !!process.env[k], // đã có sẵn trong biến môi trường của máy
  }));
}

export function setKey(name, value) {
  if (!KEY_NAME_RE.test(name)) throw new Error('Tên khóa: chữ HOA, số, gạch dưới (vd GEMINI_API_KEY)');
  const val = String(value ?? '').trim();
  if (val.length < 8 || /\s/.test(val)) throw new Error('Khóa không hợp lệ (quá ngắn hoặc có khoảng trắng)');
  const v = load();
  const b64 = Buffer.from(val, 'utf8').toString('base64');
  v.keys[name] = isWin
    ? { protector: 'dpapi', value: ps(PROTECT, b64), set_at: new Date().toISOString() }
    : { protector: 'plain', value: b64, set_at: new Date().toISOString() };
  save(v);
  return { key: name, protector: v.keys[name].protector };
}

export function deleteKey(name) {
  const v = load();
  if (!v.keys[name]) return false;
  delete v.keys[name];
  save(v);
  return true;
}

/** Giải mã một khóa (biến môi trường cùng tên được ưu tiên). null nếu chưa có. */
export function getKey(name) {
  if (process.env[name]) return process.env[name];
  const e = load().keys[name];
  if (!e) return null;
  const b64 = e.protector === 'dpapi' ? ps(UNPROTECT, e.value) : e.value;
  return Buffer.from(b64, 'base64').toString('utf8');
}

/** secret_ref của kết nối → tên khóa. Dạng "vault:GEMINI_API_KEY" hoặc "env:NAME". */
export function keyNameOf(secretRef) {
  const m = String(secretRef ?? '').match(/^(?:vault|env):([A-Z][A-Z0-9_]{2,60})$/);
  return m ? m[1] : null;
}

/** Biến môi trường chứa các khóa đã lưu — để chạy script/agent con cần khóa (vd ElevenLabs). */
export function envWithKeys(names = Object.keys(load().keys)) {
  const env = {};
  for (const n of names) { try { const k = getKey(n); if (k) env[n] = k; } catch { /* bỏ khóa hỏng */ } }
  return env;
}
