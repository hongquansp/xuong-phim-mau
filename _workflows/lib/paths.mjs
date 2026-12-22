// =============================================================================
// paths.mjs — Nguồn sự thật duy nhất về đường dẫn của xưởng (Node >= 18)
//
// Xưởng chia 3 tầng (STUDIO_RULES.md mục 8):
//   lõi        _workflows/ · pipelines/ · studio_remotion/ · templates_dna/
//   kiểu phim  formats/<format_id>/
//   dự án con  projects/<project_id>/  (project.json · rules.md · STATUS.md · episodes/<ep_id>/)
//
// Mọi script tìm tập / dự án qua module này — không tự ghép "projects/…/episodes/…".
// Bản Python tương đương: pipelines/studio_paths.py (giữ hai bản cùng logic).
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PROJECTS_DIR = path.join(ROOT, 'projects');
export const FORMATS_DIR = path.join(ROOT, 'formats');
export const STUDIO_STATUS = path.join(ROOT, 'STATUS.md');
export const CURRENT_FILE = path.join(ROOT, '.studio', 'current_project');
export const EP_ID_RE = /^ep[0-9]{2,3}_[a-z0-9_]+$/;
export const PROJECT_ID_RE = /^[a-z][a-z0-9_]{1,40}$/;

/** Đường dẫn tương đối từ gốc dự án, dùng dấu "/" (để in ra và ghi vào file). */
export const rel = (p) => path.relative(ROOT, path.resolve(p)).split(path.sep).join('/');

const isDir = (p) => {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
};
const subdirs = (d) =>
  isDir(d) ? fs.readdirSync(d, {withFileTypes: true}).filter((e) => e.isDirectory() && !/^[_.]/.test(e.name)).map((e) => e.name).sort() : [];

export class StudioPathError extends Error {}

/** Mã các dự án con (bỏ thư mục bắt đầu bằng "_" hoặc "."). */
export const listProjects = () => subdirs(PROJECTS_DIR);

export function projectDir(id) {
  if (!id) throw new StudioPathError('Thiếu mã dự án');
  const d = path.join(PROJECTS_DIR, id);
  if (!isDir(d)) throw new StudioPathError(`Không có dự án "${id}" — các dự án hiện có: ${listProjects().join(', ') || '(chưa có)'}`);
  return d;
}

/** Hồ sơ dự án (project.json) — {} nếu chưa có. */
export function loadProject(id) {
  const f = path.join(projectDir(id), 'project.json');
  if (!fs.existsSync(f)) return {};
  return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
}

/**
 * Dự án đang chọn: biến môi trường STUDIO_PROJECT → .studio/current_project → dự án duy nhất.
 * Trả null nếu không xác định được (nhiều dự án mà chưa chọn).
 */
export function currentProject() {
  const env = process.env.STUDIO_PROJECT?.trim();
  if (env) return projectDir(env) && env;
  if (fs.existsSync(CURRENT_FILE)) {
    const id = fs.readFileSync(CURRENT_FILE, 'utf8').trim();
    if (id && isDir(path.join(PROJECTS_DIR, id))) return id;
  }
  const all = listProjects();
  return all.length === 1 ? all[0] : null;
}

export function setCurrentProject(id) {
  projectDir(id);
  fs.mkdirSync(path.dirname(CURRENT_FILE), {recursive: true});
  fs.writeFileSync(CURRENT_FILE, id + '\n', 'utf8');
}

/** Mọi tập (hoặc tập của một dự án): [{project, id, dir}]. */
export function listEpisodes(projectId) {
  const ids = projectId ? [projectId] : listProjects();
  return ids.flatMap((p) => subdirs(path.join(PROJECTS_DIR, p, 'episodes')).map((id) => ({project: p, id, dir: path.join(PROJECTS_DIR, p, 'episodes', id)})));
}

/** Tìm tập theo mã — mã tập là duy nhất trong cả xưởng. */
export function findEpisode(epId) {
  const hits = listEpisodes().filter((e) => e.id === epId);
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) throw new StudioPathError(`Mã tập "${epId}" bị trùng ở nhiều dự án: ${hits.map((h) => h.project).join(', ')} — đổi tên một tập`);
  throw new StudioPathError(`Không thấy tập "${epId}" trong dự án nào (projects/*/episodes/) — tạo bằng /new-ep`);
}

/** Dự án chứa một thư mục tập (đường dẫn bất kỳ nằm trong projects/<id>/episodes/<ep>/). */
export function projectOfDir(p) {
  const r = path.relative(PROJECTS_DIR, path.resolve(p)).split(path.sep);
  return r[0] && !r[0].startsWith('..') && r[1] === 'episodes' && r[2] ? {project: r[0], id: r[2], dir: path.join(PROJECTS_DIR, r[0], 'episodes', r[2])} : null;
}

/** Nhận mã tập HOẶC đường dẫn thư mục tập → {project, id, dir}. */
export function resolveEpisode(arg) {
  if (!arg) throw new StudioPathError('Thiếu mã tập hoặc thư mục tập');
  if (isDir(arg)) {
    const hit = projectOfDir(arg);
    return hit ?? {project: null, id: path.basename(path.resolve(arg)), dir: path.resolve(arg)};
  }
  const id = path.basename(arg.replace(/[\\/]+$/, ''));
  if (EP_ID_RE.test(id)) return findEpisode(id);
  throw new StudioPathError(`Không có thư mục tập "${arg}"`);
}

/** Nhận file HOẶC mã tập (khi đó dùng file mặc định trong thư mục tập). */
export function resolveEpisodeFile(arg, defaultName) {
  if (arg && fs.existsSync(arg) && !isDir(arg)) return arg;
  return path.join(resolveEpisode(arg).dir, defaultName);
}

export const statusFile = (projectId) => path.join(projectDir(projectId), 'STATUS.md');

export const SCHEMAS_DIR = path.join(ROOT, '_workflows', 'schemas');
/** Giá trị "$schema" cho một file JSON đặt trong thư mục dir (đường dẫn tương đối, dấu "/"). */
export const schemaRef = (dir, schemaFile) => path.relative(path.resolve(dir), path.join(SCHEMAS_DIR, schemaFile)).split(path.sep).join('/');

/** Mã các kiểu phim trong formats/ (bỏ thư mục bắt đầu bằng "_" hoặc "."). */
export const listFormats = () => subdirs(FORMATS_DIR);

export function formatDir(id) {
  if (!id) throw new StudioPathError('Thiếu mã kiểu phim');
  const d = path.join(FORMATS_DIR, id);
  if (!isDir(d)) throw new StudioPathError(`Không có kiểu phim "${id}" — các kiểu phim hiện có: ${listFormats().join(', ') || '(chưa có)'}`);
  return d;
}

/** Thông số kiểu phim (formats/<id>/format.json). */
export function loadFormat(id) {
  const f = path.join(formatDir(id), 'format.json');
  if (!fs.existsSync(f)) throw new StudioPathError(`Kiểu phim "${id}" thiếu format.json`);
  return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
}

/** Kiểu phim của một tập: brief.format_id; brief cũ chỉ có format → short = short_giai_thich, long = video_dai. */
export const formatIdOfBrief = (brief) => brief?.format_id || (brief?.format === 'short' ? 'short_giai_thich' : brief?.format === 'long' ? 'video_dai' : null);
