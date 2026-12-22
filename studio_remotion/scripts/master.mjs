// master.mjs — chuẩn hóa âm lượng bản cuối về -14 LUFS (mức YouTube chuẩn hóa — STUDIO_RULES mục 6)
//
//   node scripts/master.mjs <vào.mp4> <ra_master.mp4> [--target -14]
//   (render.mjs --final gọi masterAudio() sau khi dựng)
//
// Đo âm lượng trước, rồi tăng/giảm âm + limiter (lấy mẫu 192 kHz để chặn cả đỉnh thật, trần ≈ -1,8 dBFS),
// đo lại và bù tối đa 4 lượt cho tới khi lệch ≤ 0,3 LU. Hình chép nguyên (-c:v copy).
// Thay cho loudnorm một lượt: ở chế độ động nó ra -14,6 / -14,9 LUFS với Shorts có nhiều SFX (Short nhiều tiếng động, thử 2026-12-07).
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const LIMIT = 0.813; // ≈ -1,8 dBFS — chừa khoảng cho đỉnh thật sau khi nén AAC (YouTube khuyên ≤ -1 dBTP)

export function measureLoudness(file) {
  // framelog=quiet: không in từng khung đo — video dài in quá bộ đệm 1 MB mặc định, mất phần tổng kết (đỉnh = NaN, LUFS đo dở)
  const m = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  const s = m.stderr ?? '';
  const last = (re) => Number([...s.matchAll(re)].pop()?.[1]);
  return {lufs: last(/I:\s+(-?\d+(?:\.\d+)?) LUFS/g), peak: last(/Peak:\s+(-?\d+(?:\.\d+)?) dBFS/g)};
}

/** Tạo bản master; trả về { lufs, peak, gain, passes, ok }. Ném lỗi nếu ffmpeg hỏng. */
export function masterAudio(input, output, {target = -14, tolerance = 0.3, maxPasses = 4} = {}) {
  const src = measureLoudness(input);
  if (!Number.isFinite(src.lufs)) throw new Error(`Không đo được âm lượng của ${input}`);
  let gain = target - src.lufs;
  let res = null, passes = 0;
  while (passes < maxPasses) {
    passes++;
    const af = `aresample=192000,volume=${gain.toFixed(2)}dB,alimiter=limit=${LIMIT}:attack=5:release=60:level=0,aresample=48000`;
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-c:v', 'copy', '-af', af, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', output], {stdio: 'inherit'});
    if (r.status !== 0) throw new Error('ffmpeg chuẩn hóa âm lượng lỗi');
    res = measureLoudness(output);
    if (!Number.isFinite(res.lufs) || Math.abs(res.lufs - target) <= tolerance) break;
    gain += target - res.lufs; // limiter làm hụt âm lượng → bù phần thiếu rồi làm lại
  }
  return {lufs: res.lufs, peak: res.peak, gain, passes, source: src.lufs, ok: Number.isFinite(res.lufs) && Math.abs(res.lufs - target) <= 0.5};
}

// Gọi trực tiếp: node scripts/master.mjs <vào> <ra> [--target -14]
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const ti = args.indexOf('--target');
  const target = ti >= 0 ? Number(args.splice(ti, 2)[1]) : -14;
  const [input, output] = args;
  if (!input || !output || !Number.isFinite(target)) {
    console.error('Cách dùng: node scripts/master.mjs <vào.mp4> <ra_master.mp4> [--target -14]');
    process.exit(2);
  }
  try {
    const r = masterAudio(input, output, {target});
    console.log(`${r.ok ? '✓' : '⚠'} ${output} · ${r.lufs} LUFS (gốc ${r.source}) · đỉnh ${r.peak} dBFS · tăng ${r.gain.toFixed(1)} dB · ${r.passes} lượt`);
    if (!r.ok) process.exitCode = 1;
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }
}
