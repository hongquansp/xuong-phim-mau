#!/usr/bin/env node
// =============================================================================
// render.mjs — Xem trước / chụp ảnh kiểm / render một tập từ 03_storyboard.json
//
//   node scripts/render.mjs <ep_id>                 bản nháp → <thư mục tập>/renders/<ep_id>_draft_vN.mp4
//   node scripts/render.mjs <ep_id> --final         bản cuối (đủ điều kiện mới chạy) → <ep_id>_vN.mp4 + _master.mp4 (-14 LUFS)
//   node scripts/render.mjs <ep_id> --stills        ảnh kiểm: đầu mỗi chương + cảnh số liệu/so sánh/danh sách
//   node scripts/render.mjs <ep_id> --still 120[,450,…]  ảnh kiểm tại một hay nhiều khung (--clean: không phụ đề/nhãn NHÁP)
//   node scripts/render.mjs <ep_id> --studio        mở Remotion Studio để xem trước
//   node scripts/render.mjs <ep_id> --thumbs [--only N [--bg assets/broll/X.png] [--pan -0.15] [--stars 1] [--size 140] [--shade 0.4]]  3 ảnh bìa từ 04_youtube_seo.md → renders/thumbs/thumb_N.jpg
//                                                   (video dài 1280×720; Shorts — khung dọc — 1080×1920 vì kệ Shorts cắt ảnh bìa thành ô dọc)
//
// Thư mục tập = projects/<dự_án>/episodes/<ep_id>/ (tìm qua _workflows/lib/paths.mjs).
// Asset đọc thẳng từ <thư mục tập>/assets/ (--public-dir), không sao chép.
// =============================================================================
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadProject, resolveEpisode} from '../../_workflows/lib/paths.mjs';
import {episodeLanguage, LANG_NAMES} from '../../_workflows/lib/lang.mjs';
import {masterAudio} from './master.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STUDIO = path.resolve(HERE, '..');
const ROOT = path.resolve(STUDIO, '..');
const FPS = 30;
const isWin = process.platform === 'win32';

const die = (msg, code = 1) => {
  console.error(`✗ ${msg}`);
  process.exit(code);
};
const args = process.argv.slice(2);
const flag = (k) => args.includes(`--${k}`);
const opt = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const ep = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--still');
if (!ep) die('Cách dùng: node scripts/render.mjs <ep_id> [--final | --stills | --still <khung> | --studio]', 2);

let epDir, epProject;
try {
  ({dir: epDir, project: epProject} = resolveEpisode(ep));
} catch (e) {
  die(e.message);
}
const sbP = path.join(epDir, '03_storyboard.json');
if (!fs.existsSync(sbP)) die(`Không thấy ${sbP}`);

// 1. Storyboard phải đạt schema + kiểm ngữ nghĩa
const v = spawnSync(process.execPath, [path.join(ROOT, '_workflows', 'bin', 'studio.mjs'), 'validate', sbP], {stdio: 'inherit'});
if (v.status !== 0) die('Storyboard chưa đạt — sửa theo skill 04 rồi chạy lại.');
const sb = JSON.parse(fs.readFileSync(sbP, 'utf8'));
const timingP = path.join(epDir, 'audio_timing.json');
const timing = fs.existsSync(timingP) ? JSON.parse(fs.readFileSync(timingP, 'utf8')) : null;

// Vai của từng khối thoại (cột "Vai" trong bảng kịch bản phim hoạt hình) → nhân vật nhún khi nói + tên người nói trên phụ đề
const blockRoles = (() => {
  const scriptP = path.join(epDir, '02_script_voice.md');
  if (!fs.existsSync(scriptP)) return {};
  const out = {};
  let idCol = -1;
  let roleCol = -1;
  for (const line of fs.readFileSync(scriptP, 'utf8').split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) { idCol = roleCol = -1; continue; }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const low = cells.map((c) => c.normalize('NFC').toLowerCase());
    if (low.includes('vai') && low.some((c) => c === 'id' || c === 'mã')) { roleCol = low.indexOf('vai'); idCol = low.findIndex((c) => c === 'id' || c === 'mã'); continue; }
    if (roleCol < 0 || /^:?-{2,}/.test(cells[0] ?? '')) continue;
    const id = (cells[idCol] ?? '').replace(/\*/g, '');
    const role = (cells[roleCol] ?? '').replace(/\*/g, '').trim();
    if (/^B\d+/i.test(id) && role) out[id] = role;
  }
  return out;
})();

// 2. Asset đang có trên đĩa
const assetsDir = path.join(epDir, 'assets');
fs.mkdirSync(assetsDir, {recursive: true});
const walk = (d) =>
  fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const available = walk(assetsDir).map((p) => 'assets/' + path.relative(assetsDir, p).split(path.sep).join('/'));
const avail = new Set(available);
const missing = [...new Set([
  ...sb.scenes.filter((s) => s.asset.kind !== 'text_only' && !(s.asset.file && avail.has(s.asset.file)) && !avail.has(s.template_props?.still_file)).map((s) => s.asset.file ?? `(${s.scene_id})`),
  // anim_scene: ảnh nhân vật tách lớp (layers[].file / file_talk) cũng phải có — bản cuối không được hiện khung thiếu ảnh
  ...sb.scenes.filter((s) => s.template_type === 'anim_scene').flatMap((s) => (Array.isArray(s.template_props?.layers) ? s.template_props.layers : []).flatMap((l) => [l?.file, l?.file_talk]))
    .filter((p) => typeof p === 'string' && p && !avail.has(p)),
  // đàn ong (swarm) và ảnh lặp (multi) — AnimExtras.tsx
  ...sb.scenes.filter((s) => s.template_type === 'anim_scene').flatMap((s) => [...(Array.isArray(s.template_props?.swarm) ? s.template_props.swarm : []).flatMap((x) => x?.files ?? []), s.template_props?.multi?.file, s.template_props?.fleet?.file])
    .filter((p) => typeof p === 'string' && p && !avail.has(p)),
])];
// clip Veo chưa có → dựng bằng ảnh khung đầu (template_props.still_file)
const stillUsed = sb.scenes.filter((s) => s.asset.file && !avail.has(s.asset.file) && avail.has(s.template_props?.still_file)).map((s) => s.scene_id);
if (stillUsed.length) console.log(`ℹ ${stillUsed.length} cảnh chưa có clip, dựng bằng ảnh khung đầu: ${stillUsed.join(', ')}`);
// tranh có chiều sâu (template_props.depth): clip do pipelines/depth_motion.py xuất — thiếu hoặc ngắn hơn cảnh (vừa khớp lại timing) thì báo
const motionIdx = (() => { try { return JSON.parse(fs.readFileSync(path.join(assetsDir, 'motion', 'motion.json'), 'utf8')); } catch { return {}; } })();
const motionBad = sb.scenes.filter((s) => s.template_type === 'anim_scene' && s.template_props?.depth && (!avail.has(`assets/motion/${s.scene_id}.mp4`) || (motionIdx[s.scene_id]?.frames ?? 0) < s.duration_frames)).map((s) => s.scene_id);
const voiceOk = !!sb.audio.voice_file && avail.has(sb.audio.voice_file);
const missingSfx = [...new Set(sb.scenes.flatMap((s) => [s.sfx_cue, ...(Array.isArray(s.template_props?.sfx_extra) ? s.template_props.sfx_extra : [])]).filter((c) => c?.name).map((c) => c.name))].filter(
  (n) => !['wav', 'mp3', 'm4a', 'ogg'].some((e) => avail.has(`assets/sfx/${n}.${e}`)),
);

const final = flag('final');
const problems = [
  sb.timing_source !== 'measured' && 'timing ước lượng (chưa đo từ giọng thật — chạy pipelines/audio_sync.py rồi studio.mjs retime)',
  missing.length && `thiếu ${missing.length} asset: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? '…' : ''}`,
  motionBad.length && `${motionBad.length} cảnh thiếu clip chiều sâu hoặc clip cũ: ${motionBad.slice(0, 8).join(', ')}${motionBad.length > 8 ? '…' : ''} — chạy: uv run pipelines/depth_motion.py --ep ${ep}`,
  !voiceOk && `thiếu giọng đọc (${sb.audio.voice_file ?? 'audio.voice_file chưa đặt'})`,
  sb.gate?.status !== 'approved' && `storyboard chưa duyệt G3 (đang: ${sb.gate?.status})`,
].filter(Boolean);
if (missingSfx.length) console.log(`⚠ Thiếu file SFX (sẽ bỏ qua): ${missingSfx.join(', ')} — đặt vào assets/sfx/<tên>.wav`);
if (final && problems.length) die(`Chưa đủ điều kiện render bản cuối:\n  - ${problems.join('\n  - ')}`);
if (!final && problems.length) console.log(`⚠ Bản NHÁP:\n  - ${problems.join('\n  - ')}`);

// 3. Props = storyboard + thông tin dựng
// Theme: storyboard.theme (riêng tập) → project.json style.theme (của dự án) → default
const themeName = sb.theme || (epProject ? loadProject(epProject).style?.theme : null) || 'default';
const knownThemes = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'studio_remotion', 'src', 'lib', 'themes.json'), 'utf8')).themes);
if (!knownThemes.includes(themeName)) die(`Không có theme "${themeName}" — các theme hiện có: ${knownThemes.join(', ')} (studio_remotion/src/lib/themes.json)`);
if (themeName !== 'default') console.log(`Theme: ${themeName}`);
// Ngôn ngữ của tập (brief `language` → project.json channel.language → vi): chữ cố định của khuôn dựng, cách gộp phụ đề
const lang = episodeLanguage(epDir);
if (lang !== 'vi') console.log(`Ngôn ngữ: ${LANG_NAMES[lang] ?? lang}`);
const rendersDir = path.join(epDir, 'renders');
fs.mkdirSync(rendersDir, {recursive: true});

// Windows: npx là file .cmd nên phải chạy qua shell — ghép sẵn thành một chuỗi lệnh đã đặt nháy
const q = (a) => (/[\s&()^"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
const remotion = (cliArgs) => {
  const r = isWin
    ? spawnSync(['npx', 'remotion', ...cliArgs].map(q).join(' '), {cwd: STUDIO, stdio: 'inherit', shell: true})
    : spawnSync('npx', ['remotion', ...cliArgs], {cwd: STUDIO, stdio: 'inherit'});
  if (r.status !== 0) die(`Remotion lỗi (mã ${r.status}).`);
};

// 3b. Ảnh bìa: 3 ảnh từ chữ trong 04_youtube_seo.md (khối yt-thumb-text) → renders/thumbs/thumb_N.jpg
//     Video dài: 1280×720 (Still Thumbnail). Shorts (khung dọc): 1080×1920 (Still ThumbnailShort) — ảnh 16:9 trên kệ Shorts
//     chỉ còn một dải giữa (lỗi ep10, ep13; chủ kênh phát hiện 2026-12-07).
if (flag('thumbs')) {
  const seoP = path.join(epDir, '04_youtube_seo.md');
  if (!fs.existsSync(seoP)) die('Chưa có 04_youtube_seo.md — làm gói SEO trước.');
  const texts = [...fs.readFileSync(seoP, 'utf8').replace(/\r\n/g, '\n').matchAll(/```yt-thumb-text\n([\s\S]*?)```/g)].map((m) => m[1].trim());
  if (!texts.length) die('04_youtube_seo.md chưa có khối yt-thumb-text.');
  // Ảnh nền: chọn trong ứng dụng (autopilot.json → thumbs_bg) hoặc tự lấy ảnh ở đầu / 40% / 75% video
  let chosen = {};
  try { chosen = JSON.parse(fs.readFileSync(path.join(epDir, 'autopilot.json'), 'utf8')).thumbs_bg ?? {}; } catch { /* chưa chọn */ }
  const imgs = [...new Set(sb.scenes.map((s) => s.asset?.file).filter((f) => f && /\.(png|jpe?g|webp)$/i.test(f) && avail.has(f)))];
  const auto = [imgs[0], imgs[Math.floor(imgs.length * 0.4)], imgs[Math.floor(imgs.length * 0.75)]];
  const only = opt('only') ? [Number(opt('only'))] : [1, 2, 3];
  // --bg <assets/…> (kèm --only N): chọn nền từ dòng lệnh — Claude/CLI dùng, không phải sửa autopilot.json
  const cliBg = opt('bg');
  const pan = Math.max(-0.25, Math.min(0.25, Number(opt('pan')) || 0)); // --pan −0.25…0.25: dịch nền sang ngang
  const stars = opt('stars') ? Math.max(0, Math.min(5, Math.round(Number(opt('stars')) || 0))) : undefined; // --stars N (kèm --only): hàng 5 sao, N ngôi sáng — khổ dọc
  if (cliBg && !avail.has(cliBg)) die(`--bg ${cliBg}: không có trong asset của storyboard`);
  const size = Number(opt('size')) || undefined; // --size px (khổ dọc và ngang) · --shade 0–1 (độ tối dải trên): khổ dọc
  const shade = opt('shade') ? Math.max(0, Math.min(1, Number(opt('shade')) || 0)) : undefined;
  const vertical = Number(sb.height) > Number(sb.width); // Shorts → ảnh bìa dọc 1080×1920
  const tdir = path.join(rendersDir, 'thumbs');
  fs.mkdirSync(tdir, {recursive: true});
  for (const n of only) {
    const text = texts[n - 1] ?? texts[0];
    const bg = cliBg ? cliBg : chosen[n] && avail.has(chosen[n]) ? chosen[n] : auto[n - 1] ?? imgs[0] ?? null;
    const p = path.join(tdir, `_props_${n}.json`);
    fs.writeFileSync(p, JSON.stringify({bg, text, theme: themeName, side: n === 2 ? 'right' : 'left', pan, vertical, stars, size, shade}));
    const outP = path.join(tdir, `thumb_${n}.jpg`);
    remotion(['still', 'src/index.ts', vertical ? 'ThumbnailShort' : 'Thumbnail', outP, `--props=${p}`, `--public-dir=${assetsDir}`, '--image-format=jpeg', '--jpeg-quality=90', '--log=error']);
    fs.rmSync(p, {force: true});
    console.log(`✓ Ảnh bìa ${n}: ${outP} — "${text}"${bg ? ` trên nền ${bg}` : ''} · ${vertical ? '1080×1920' : '1280×720'} · ${Math.round(fs.statSync(outP).size / 1024)} KB`);
    if (fs.statSync(outP).size > 2 * 1024 * 1024) console.log(`  ⚠ Ảnh bìa ${n} quá 2 MB — YouTube không nhận (STUDIO_RULES.md mục 5)`);
  }
  process.exit(0);
}

const propsP = path.join(rendersDir, '_props.json');
fs.writeFileSync(
  propsP,
  JSON.stringify({...sb, theme: themeName, render: {draft: !final, available_files: available, timing_blocks: timing?.blocks ?? [], missing_assets: missing.length, block_roles: blockRoles, clean: flag('clean'), lang}}),
);

const common = [`--props=${propsP}`, `--public-dir=${assetsDir}`];
const has = (tool) => spawnSync(tool, ['-version'], {stdio: 'ignore'}).status === 0;

// 4. Chạy
if (flag('studio')) {
  remotion(['studio', 'src/index.ts', ...common]);
  process.exit(0);
}

if (flag('stills') || opt('still') !== undefined) {
  const dir = path.join(rendersDir, 'stills');
  fs.mkdirSync(dir, {recursive: true});
  let frames;
  if (opt('still') !== undefined) frames = String(opt('still')).split(',').map((x) => ({f: Number(x), tag: 'f'}));
  else {
    const picks = [];
    let lastChapter = null;
    for (const s of sb.scenes) {
      const key = ['stat_callout', 'split_compare', 'list_reveal', 'timeline', 'hook_title', 'battle_map'].includes(s.template_type);
      if (s.chapter !== lastChapter || key) picks.push({f: s.start_frame + Math.min(Math.round(s.duration_frames * 0.8), s.duration_frames - 1), tag: s.scene_id});
      lastChapter = s.chapter;
    }
    frames = picks;
  }
  for (const {f, tag} of frames) remotion(['still', 'src/index.ts', 'Episode', path.join(dir, `${ep}_${tag}_${f}.png`), `--frame=${f}`, ...common, '--log=error']);
  console.log(`✓ ${frames.length} ảnh kiểm → ${dir}`);
  process.exit(0);
}

const re = new RegExp(`^${ep}_(?:draft_)?v(\\d+)\\.mp4$`);
const n = Math.max(0, ...fs.readdirSync(rendersDir).map((x) => Number(x.match(re)?.[1] ?? 0))) + 1;
const out = path.join(rendersDir, `${ep}_${final ? '' : 'draft_'}v${n}.mp4`);
remotion(['render', 'src/index.ts', 'Episode', out, ...common, '--codec=h264', '--crf=18']);

// 5. Kiểm số khung: phải đúng audio.total_frames
if (has('ffprobe')) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets,width,height,r_frame_rate', '-of', 'json', out], {encoding: 'utf8'});
  const st = JSON.parse(r.stdout || '{}').streams?.[0];
  const frames = Number(st?.nb_read_packets);
  const okFrames = frames === sb.audio.total_frames;
  console.log(`${okFrames ? '✓' : '✗'} ${st?.width}×${st?.height} · ${st?.r_frame_rate} fps · ${frames} khung (cần ${sb.audio.total_frames})`);
  if (!okFrames) process.exitCode = 1;
} else console.log('⚠ Không có ffprobe — bỏ qua kiểm số khung.');

// 6. Bản cuối: chuẩn hóa âm lượng -14 LUFS
if (final) {
  if (!has('ffmpeg')) die('Không có ffmpeg để chuẩn hóa âm lượng — cài ffmpeg rồi chạy lại.');
  const master = out.replace(/\.mp4$/, '_master.mp4');
  let r;
  try { r = masterAudio(out, master); } catch (e) { die(`${e.message}.`); }
  console.log(`${r.ok ? '✓' : '⚠'} Bản master: ${master} · loudness ${r.lufs} LUFS · đỉnh ${r.peak} dBFS (gốc ${r.source} LUFS, tăng ${r.gain.toFixed(1)} dB, ${r.passes} lượt)`);
  if (!r.ok) process.exitCode = 1;
}
console.log(`✓ ${out}`);
