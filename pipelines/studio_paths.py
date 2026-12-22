"""studio_paths.py — Nguồn sự thật về đường dẫn của xưởng (bản Python của _workflows/lib/paths.mjs).

Xưởng chia 3 tầng (STUDIO_RULES.md mục 8): lõi · kiểu phim (formats/) · dự án con (projects/<id>/).
Mỗi tập nằm ở projects/<dự_án>/episodes/<ep_id>/ và mã tập là duy nhất trong cả xưởng.
Giữ logic khớp với bản Node.
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECTS = ROOT / 'projects'
CURRENT_FILE = ROOT / '.studio' / 'current_project'
EP_ID_RE = re.compile(r'^ep[0-9]{2,3}_[a-z0-9_]+$')


class StudioPathError(Exception):
    pass


def rel(p: Path | str) -> str:
    return Path(p).resolve().relative_to(ROOT).as_posix()


def _subdirs(d: Path) -> list[str]:
    if not d.is_dir():
        return []
    return sorted(e.name for e in d.iterdir() if e.is_dir() and not e.name.startswith(('_', '.')))


def list_projects() -> list[str]:
    return _subdirs(PROJECTS)


def project_dir(pid: str) -> Path:
    d = PROJECTS / pid
    if not pid or not d.is_dir():
        raise StudioPathError(f'Không có dự án "{pid}" — các dự án hiện có: {", ".join(list_projects()) or "(chưa có)"}')
    return d


def load_project(pid: str) -> dict:
    f = project_dir(pid) / 'project.json'
    return json.loads(f.read_text(encoding='utf-8-sig')) if f.exists() else {}


def current_project() -> str | None:
    env = os.environ.get('STUDIO_PROJECT', '').strip()
    if env:
        project_dir(env)
        return env
    if CURRENT_FILE.exists():
        pid = CURRENT_FILE.read_text(encoding='utf-8').strip()
        if pid and (PROJECTS / pid).is_dir():
            return pid
    allp = list_projects()
    return allp[0] if len(allp) == 1 else None


def list_episodes(pid: str | None = None) -> list[Path]:
    ids = [pid] if pid else list_projects()
    return [PROJECTS / p / 'episodes' / e for p in ids for e in _subdirs(PROJECTS / p / 'episodes')]


def find_episode(ep_id: str) -> Path:
    hits = [e for e in list_episodes() if e.name == ep_id]
    if len(hits) == 1:
        return hits[0]
    if len(hits) > 1:
        raise StudioPathError(f'Mã tập "{ep_id}" bị trùng ở nhiều dự án: {", ".join(project_of(h) or "?" for h in hits)}')
    raise StudioPathError(f'Không thấy tập "{ep_id}" trong dự án nào (projects/*/episodes/) — tạo bằng /new-ep')


def project_of(p: Path | str) -> str | None:
    try:
        parts = Path(p).resolve().relative_to(PROJECTS).parts
    except ValueError:
        return None
    return parts[0] if len(parts) >= 3 and parts[1] == 'episodes' else None


def schema_ref(ep_dir: Path | str, schema_file: str) -> str:
    """Giá trị "$schema" cho file JSON đặt trong ep_dir (đường dẫn tương đối, dấu "/")."""
    return os.path.relpath(ROOT / '_workflows' / 'schemas' / schema_file, Path(ep_dir).resolve()).replace(os.sep, '/')


def resolve_episode(arg: str | Path) -> Path:
    """Mã tập HOẶC đường dẫn thư mục tập → thư mục tập (tuyệt đối)."""
    p = Path(arg)
    if p.is_dir():
        return p.resolve()
    name = p.name
    if EP_ID_RE.match(name):
        return find_episode(name)
    raise StudioPathError(f'Không có thư mục tập "{arg}"')
