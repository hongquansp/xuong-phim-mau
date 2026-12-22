# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""yt_analytics.py — Kết nối kênh YouTube (CHỈ ĐỌC) để lấy số liệu từng tập cho Claude phân tích.

Mỗi dự án con (projects/<id>/) là một kênh YouTube riêng. Lệnh (chạy từ thư mục gốc dự án):
  uv run pipelines/yt_analytics.py [--project <id>] auth                đăng nhập Google cho kênh của dự án (mở trình duyệt)
  uv run pipelines/yt_analytics.py [--project <id>] status              kiểm tra kết nối: tên kênh, sub, tiến độ bật kiếm tiền
  uv run pipelines/yt_analytics.py [--project <id>] pull [ep_id ...]    lấy số liệu → <thư mục tập>/05_metrics.json + 05_metrics.md
  uv run pipelines/yt_analytics.py link <ep_id> <video_id|url>          gắn tay video vào tập (khi tự khớp tiêu đề không ra)
  uv run pipelines/yt_analytics.py stayed <ep_id> <phần trăm>           ghi tay tỷ lệ "Ở lại xem" (API không có số này)
Không ghi --project: pull/status chạy cho MỌI dự án bật youtube.analytics trong project.json; auth dùng dự án
đang chọn. Truyền ep_id thì tự biết tập thuộc dự án nào.

Bí mật (không commit, không in ra màn hình, Claude không mở trực tiếp):
  .secrets/youtube/client_secret.json            OAuth client kiểu "Desktop app" — dùng chung cho mọi kênh
  project.json → youtube.token_file              khóa đăng nhập của kênh, script tự ghi sau lệnh auth
                                                 (mặc định .secrets/projects/<id>/youtube/token.json)
Quyền xin: yt-analytics.readonly + youtube.readonly — chỉ đọc, không sửa/đăng/xóa được gì trên kênh.

Lưu ý số liệu: lượt xem/like/bình luận (Data API) trễ vài chục phút–1 giờ so với Studio "Thời gian thực"; số liệu Analytics (giờ xem, % xem,
nguồn, giữ chân, sub) thường trễ 1–3 ngày — snapshot ghi rõ ngày dữ liệu Analytics tính tới.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import http.server
import json
import re
import secrets
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from datetime import datetime, timedelta, timezone
from pathlib import Path

import studio_paths as SP

ROOT = Path(__file__).resolve().parent.parent
SECRETS = ROOT / '.secrets' / 'youtube'
CLIENT_F = SECRETS / 'client_secret.json'
# Theo dự án đang xử lý — use_project() đặt lại
PROJECT = ''
TOKEN_F = SECRETS / 'token.json'
CHANNEL_DIR = ROOT / '.studio' / 'analytics'
SCOPES = [
    'https://www.googleapis.com/auth/yt-analytics.readonly',
    'https://www.googleapis.com/auth/youtube.readonly',
]
VN = timezone(timedelta(hours=7))
PT = timezone(timedelta(hours=-8))  # YouTube Analytics chia ngày theo giờ Thái Bình Dương
DATA_API = 'https://www.googleapis.com/youtube/v3/'
ANALYTICS_API = 'https://youtubeanalytics.googleapis.com/v2/reports'
SRC_VI = {
    'SHORTS': 'Trang video ngắn (Shorts)',
    'YT_SEARCH': 'Tìm kiếm YouTube',
    'YT_CHANNEL': 'Trang kênh',
    'RELATED_VIDEO': 'Video đề xuất',
    'SUBSCRIBER': 'Người đăng ký',
    'YT_OTHER_PAGE': 'Trang YouTube khác',
    'EXT_URL': 'Bên ngoài',
    'NO_LINK_OTHER': 'Trực tiếp / không rõ',
    'PLAYLIST': 'Danh sách phát',
    'NOTIFICATION': 'Thông báo',
    'END_SCREEN': 'Màn hình kết thúc',
    'HASHTAGS': 'Hashtag',
    'SOUND_PAGE': 'Trang âm thanh',
    'SHORTS_CONTENT_LINKS': 'Liên kết từ Shorts',
}

def use_project(pid: str) -> dict:
    """Chuyển ngữ cảnh sang kênh của một dự án: khóa đăng nhập + thư mục số liệu kênh."""
    global PROJECT, TOKEN_F, CHANNEL_DIR
    pj = SP.load_project(pid)
    yt = pj.get('youtube') or {}
    PROJECT = pid
    TOKEN_F = ROOT / (yt.get('token_file') or f'.secrets/projects/{pid}/youtube/token.json')
    CHANNEL_DIR = ROOT / '.studio' / 'analytics' / pid
    return pj


def analytics_projects() -> list[str]:
    return [p for p in SP.list_projects() if (SP.load_project(p).get('youtube') or {}).get('analytics')]


if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(f'{status}: {message}')
        self.status, self.message = status, message


def die(msg: str, code: int = 1) -> None:
    print(f'✗ {msg}', file=sys.stderr)
    sys.exit(code)


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


# ---------------------------------------------------------------- OAuth (chỉ thư viện chuẩn)
def b64url(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def load_client() -> dict:
    if not CLIENT_F.exists():
        die(f'Chưa có {rel(CLIENT_F)} — tải file OAuth client (loại "Desktop app") từ Google Cloud, '
            f'đổi tên thành client_secret.json rồi đặt vào thư mục {rel(SECRETS)}/')
    try:
        raw = json.loads(CLIENT_F.read_text(encoding='utf-8'))
    except json.JSONDecodeError:
        die(f'{rel(CLIENT_F)} không phải JSON hợp lệ — tải lại file từ Google Cloud')
    c = raw.get('installed')
    if not c:
        die('client_secret.json không phải loại "Desktop app" — tạo lại OAuth client, chọn Application type = Desktop app')
    return c


def _err_text(body: str) -> str:
    try:
        j = json.loads(body)
    except json.JSONDecodeError:
        return body[:300]
    e = j.get('error')
    if isinstance(e, dict):
        return e.get('message') or json.dumps(e)[:300]
    return f"{e}: {j.get('error_description', '')}".strip(': ')


def post_form(url: str, data: dict) -> dict:
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode(),
                                 headers={'Content-Type': 'application/x-www-form-urlencoded'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise ApiError(e.code, _err_text(e.read().decode(errors='replace'))) from None


def save_token(tok: dict, refresh_token: str | None = None) -> None:
    TOKEN_F.parent.mkdir(parents=True, exist_ok=True)
    data = {
        'refresh_token': refresh_token or tok['refresh_token'],
        'access_token': tok['access_token'],
        'expires_at': int(time.time()) + int(tok.get('expires_in', 3600)),
        'scope': tok.get('scope', ''),
    }
    TOKEN_F.write_text(json.dumps(data), encoding='utf-8')


def access_token() -> str:
    if not TOKEN_F.exists():
        die(f'Dự án {PROJECT} chưa kết nối kênh — chạy: uv run pipelines/yt_analytics.py --project {PROJECT} auth')
    t = json.loads(TOKEN_F.read_text(encoding='utf-8'))
    if t.get('expires_at', 0) - 60 > time.time():
        return t['access_token']
    c = load_client()
    try:
        tok = post_form(c['token_uri'], {'client_id': c['client_id'], 'client_secret': c['client_secret'],
                                         'refresh_token': t['refresh_token'], 'grant_type': 'refresh_token'})
    except ApiError as e:
        if 'invalid_grant' in e.message:
            die(f'Phiên đăng nhập của dự án {PROJECT} đã hết hạn hoặc bị thu hồi — chạy lại: uv run pipelines/yt_analytics.py --project {PROJECT} auth '
                '(nếu app Google Cloud còn ở chế độ "Testing" thì phiên chỉ sống 7 ngày — xem hướng dẫn bước "Xuất bản app")')
        die(f'Không làm mới được phiên đăng nhập ({e})')
    save_token(tok, refresh_token=t['refresh_token'])
    return tok['access_token']


def cmd_auth(a: argparse.Namespace) -> None:
    c = load_client()
    verifier = b64url(secrets.token_bytes(48))
    challenge = b64url(hashlib.sha256(verifier.encode()).digest())
    state = secrets.token_urlsafe(16)
    result: dict[str, str] = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if 'code' not in q and 'error' not in q:
                self.send_response(404)
                self.end_headers()
                return
            result.update({k: v[0] for k, v in q.items()})
            ok = 'code' in q and result.get('state') == state
            msg = ('Đã nhận quyền — quay lại cửa sổ Claude, công cụ đang hoàn tất kết nối. Bạn có thể đóng tab này.'
                   if ok else 'Kết nối chưa thành công — quay lại cửa sổ Claude để xem lỗi.')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(f'<html><body style="font-family:sans-serif;padding:48px"><h2>{msg}</h2></body></html>'.encode())

        def log_message(self, *args) -> None:
            pass

    srv = http.server.HTTPServer(('127.0.0.1', 0), Handler)
    redirect = f'http://127.0.0.1:{srv.server_address[1]}/'
    url = c['auth_uri'] + '?' + urllib.parse.urlencode({
        'client_id': c['client_id'], 'redirect_uri': redirect, 'response_type': 'code',
        'scope': ' '.join(SCOPES), 'access_type': 'offline', 'prompt': 'consent select_account',
        'code_challenge': challenge, 'code_challenge_method': 'S256', 'state': state,
    })
    print('Đang mở trình duyệt để đăng nhập Google. Kênh là Tài khoản thương hiệu (Brand Account) thì ở màn hình '
          '"Chọn tài khoản" hãy chọn đúng TÊN KÊNH, không chọn tài khoản cá nhân.')
    print('Nếu trình duyệt không tự mở, sao chép đường dẫn dưới đây dán vào trình duyệt:\n')
    print(url + '\n', flush=True)
    webbrowser.open(url)
    srv.timeout = 1
    deadline = time.time() + a.timeout
    while not result and time.time() < deadline:
        srv.handle_request()
    srv.server_close()
    if not result:
        die(f'Hết {a.timeout} giây mà chưa đăng nhập xong — chạy lại lệnh auth')
    if 'error' in result:
        die(f'Google báo: {result["error"]} (bạn đã bấm Hủy/Từ chối?) — chạy lại lệnh auth')
    if result.get('state') != state:
        die('Mã xác nhận không khớp — chạy lại lệnh auth')
    try:
        tok = post_form(c['token_uri'], {
            'code': result['code'], 'client_id': c['client_id'], 'client_secret': c['client_secret'],
            'redirect_uri': redirect, 'grant_type': 'authorization_code', 'code_verifier': verifier,
        })
    except ApiError as e:
        die(f'Đổi mã đăng nhập thất bại ({e})')
    if 'refresh_token' not in tok:
        die('Google không trả refresh_token — vào https://myaccount.google.com/permissions gỡ quyền app rồi chạy lại auth')
    granted = set(tok.get('scope', '').split())
    save_token(tok)
    missing = [s.rsplit('/', 1)[1] for s in SCOPES if s not in granted]
    if missing:
        print(f'⚠ Bạn chưa tick đủ quyền: {", ".join(missing)} — chạy lại auth và tick cả hai ô "xem"', file=sys.stderr)
    ch = channel()
    s = ch['statistics']
    print(f'✓ Đã kết nối kênh: {ch["snippet"]["title"]} · {s.get("subscriberCount", "?")} người đăng ký · '
          f'{s.get("videoCount", "?")} video · {s.get("viewCount", "?")} lượt xem')
    print('  Không đúng kênh? Chạy lại auth và chọn đúng tên kênh ở màn hình chọn tài khoản.')


# ---------------------------------------------------------------- Gọi API
def api_get(url: str, params: dict) -> dict:
    req = urllib.request.Request(url + '?' + urllib.parse.urlencode(params),
                                 headers={'Authorization': f'Bearer {access_token()}'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise ApiError(e.code, _err_text(e.read().decode(errors='replace'))) from None


def channel() -> dict:
    try:
        j = api_get(DATA_API + 'channels', {'part': 'snippet,statistics,contentDetails', 'mine': 'true'})
    except ApiError as e:
        die(f'Không đọc được kênh ({e}) — kiểm tra đã bật "YouTube Data API v3" trong Google Cloud')
    if not j.get('items'):
        die('Tài khoản đã đăng nhập chưa có kênh — chạy lại auth và chọn đúng kênh của bạn ở màn hình chọn tài khoản')
    return j['items'][0]


def uploads(ch: dict, limit: int = 200) -> list[dict]:
    pid = ch['contentDetails']['relatedPlaylists']['uploads']
    out, token = [], None
    while len(out) < limit:
        p = {'part': 'snippet,contentDetails', 'playlistId': pid, 'maxResults': 50}
        if token:
            p['pageToken'] = token
        j = api_get(DATA_API + 'playlistItems', p)
        for it in j.get('items', []):
            out.append({'video_id': it['contentDetails']['videoId'], 'title': it['snippet']['title'],
                        'published_at': it['contentDetails'].get('videoPublishedAt') or it['snippet']['publishedAt']})
        token = j.get('nextPageToken')
        if not token:
            break
    return out


def report(start: str, end: str, metrics: str, dimensions: str | None = None,
           filters: str | None = None, sort: str | None = None) -> list[dict]:
    p = {'ids': 'channel==MINE', 'startDate': start, 'endDate': end, 'metrics': metrics}
    for k, v in (('dimensions', dimensions), ('filters', filters), ('sort', sort)):
        if v:
            p[k] = v
    j = api_get(ANALYTICS_API, p)
    cols = [h['name'] for h in j.get('columnHeaders', [])]
    return [dict(zip(cols, row)) for row in j.get('rows', []) or []]


def report_soft(*args, **kw) -> tuple[list[dict], str | None]:
    """Báo cáo phụ: lỗi thì ghi chú lại thay vì dừng cả lệnh."""
    try:
        return report(*args, **kw), None
    except ApiError as e:
        return [], str(e)


def iso_dur(s: str) -> int:
    m = re.fullmatch(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', s or '')
    if not m:
        return 0
    d, h, mi, se = (int(x or 0) for x in m.groups())
    return d * 86400 + h * 3600 + mi * 60 + se


def vn_now() -> datetime:
    return datetime.now(VN)


def pt_today():
    return datetime.now(PT).date()


def parse_utc(s: str) -> datetime:
    return datetime.fromisoformat(s.replace('Z', '+00:00'))


# ---------------------------------------------------------------- Tập phim ↔ video
def norm(t: str) -> str:
    t = unicodedata.normalize('NFC', t).lower()
    t = re.sub(r'#\S+', '', t)
    return re.sub(r'\s+', ' ', t).strip(' .!?…')


def episode_titles(ep: Path) -> list[str]:
    f = ep / '04_youtube_seo.md'
    if not f.exists():
        return []
    return [t.strip() for t in re.findall(r'```yt-title\n(.*?)\n```', f.read_text(encoding='utf-8'), re.S)]


def episodes() -> list[Path]:
    return SP.list_episodes(PROJECT)


def metrics_path(ep: Path) -> Path:
    return ep / '05_metrics.json'


def load_metrics(ep: Path) -> dict:
    f = metrics_path(ep)
    return json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}


def save_metrics(ep: Path, m: dict) -> None:
    metrics_path(ep).write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def parse_video_id(s: str) -> str:
    m = re.search(r'(?:v=|/shorts/|youtu\.be/|/video/)([\w-]{11})', s)
    if m:
        return m.group(1)
    if re.fullmatch(r'[\w-]{11}', s):
        return s
    die(f'Không nhận ra mã video trong "{s}" — dán đường dẫn video hoặc mã 11 ký tự')
    return ''


def auto_link(ups: list[dict]) -> list[str]:
    linked = []
    for ep in episodes():
        m = load_metrics(ep)
        if m.get('video_id'):
            continue
        cands = [norm(t) for t in episode_titles(ep)]
        for u in ups:
            ut = norm(u['title'])
            if any(c and (ut == c or (len(c) >= 20 and (ut.startswith(c) or c.startswith(ut)))) for c in cands):
                m.update({'episode': ep.name, 'video_id': u['video_id'], 'title': u['title'],
                          'published_at': u['published_at'], 'linked_by': 'auto (khớp tiêu đề)', 'snapshots': m.get('snapshots', [])})
                save_metrics(ep, m)
                linked.append(f'{ep.name} ← {u["video_id"]} "{u["title"]}"')
                break
    return linked


# ---------------------------------------------------------------- Lấy số liệu
def snapshot(m: dict) -> dict:
    vid = m['video_id']
    v = api_get(DATA_API + 'videos', {'part': 'snippet,statistics,contentDetails,status', 'id': vid}).get('items', [])
    if not v:
        return {'error': 'Không thấy video (đã xóa/đặt riêng tư?)'}
    v = v[0]
    if v['snippet'].get('publishedAt'):
        m['published_at'] = v['snippet']['publishedAt']  # video lên lịch: giờ công khai thật thay giờ tải lên
    pub = parse_utc(m['published_at'])
    now = vn_now()
    st = v['statistics']
    snap = {
        'taken_at': now.isoformat(timespec='minutes'),
        'age_hours': round((now - pub).total_seconds() / 3600, 1),
        'duration_sec': iso_dur(v['contentDetails'].get('duration', '')),
        'privacy': v['status'].get('privacyStatus'),
        'publish_at': v['status'].get('publishAt'),  # giờ hẹn công khai (video đang lên lịch)
        'made_for_kids': v['status'].get('selfDeclaredMadeForKids', v['status'].get('madeForKids')),
        'synthetic_media': v['status'].get('containsSyntheticMedia'),
        'live': {k: int(st[k]) for k in ('viewCount', 'likeCount', 'commentCount') if k in st},
        'notes': [],
    }
    start, end = pub.astimezone(PT).date().isoformat(), pt_today().isoformat()
    snap['analytics_range'] = [start, end]
    base = 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained,subscribersLost'
    rows, err = report_soft(start, end, 'engagedViews,' + base, filters=f'video=={vid}')
    if err:
        rows, err = report_soft(start, end, base, filters=f'video=={vid}')
    if err:
        snap['notes'].append(f'Analytics tổng: {err}')
    snap['analytics'] = rows[0] if rows else {}
    rows, err = report_soft(start, end, 'views', dimensions='insightTrafficSourceType', filters=f'video=={vid}', sort='-views')
    snap['traffic'] = {r['insightTrafficSourceType']: r['views'] for r in rows}
    if err:
        snap['notes'].append(f'Nguồn lưu lượng: {err}')
    rows, err = report_soft(start, end, 'audienceWatchRatio,relativeRetentionPerformance',
                            dimensions='elapsedVideoTimeRatio', filters=f'video=={vid}')
    snap['retention'] = [[r['elapsedVideoTimeRatio'], r['audienceWatchRatio'], r.get('relativeRetentionPerformance')] for r in rows]
    if err:
        snap['notes'].append(f'Giữ chân: {err}')
    if not snap['analytics']:
        snap['notes'].append('Analytics chưa có dữ liệu (YouTube thường trễ 1–3 ngày)')
    return snap


def fmt_int(x) -> str:
    return '—' if x in (None, '') else f'{int(round(float(x))):,}'.replace(',', '.')


def fmt_f(x, nd=1, suffix='') -> str:
    return '—' if x in (None, '') else f'{float(x):.{nd}f}'.replace('.', ',') + suffix


def retention_points(ret: list) -> str:
    if not ret:
        return 'chưa đủ dữ liệu'
    pts = []
    for target in (0.0, 0.1, 0.25, 0.5, 0.75, 0.95):
        r = min(ret, key=lambda x: abs(x[0] - target))
        pts.append(f'{int(target * 100)}%: {fmt_f(r[1] * 100, 0)}%')
    return ' · '.join(pts)


def write_md(ep: Path, m: dict) -> None:
    snaps = m.get('snapshots', [])
    last = snaps[-1] if snaps else {}
    an = last.get('analytics', {})
    pub = parse_utc(m['published_at']).astimezone(VN)
    url = f'https://www.youtube.com/shorts/{m["video_id"]}' if last.get('duration_sec', 999) <= 180 else f'https://youtu.be/{m["video_id"]}'
    L = [
        '---', f'ep_id: {ep.name}', 'file: 05_metrics', 'source: pipelines/yt_analytics.py (YouTube Data + Analytics API, chỉ đọc)',
        f'updated: {last.get("taken_at", "")}', '---', '',
        f'# Số liệu sau đăng — {ep.name}', '',
        f'- Video: [{m.get("title", "")}]({url}) · đăng {pub:%Y-%m-%d %H:%M} (giờ VN) · gắn: {m.get("linked_by", "")}',
        f'- Lần lấy gần nhất: {last.get("taken_at", "—")} (video {fmt_f(last.get("age_hours"), 1)} giờ tuổi) · '
        f'Analytics tính trong {" → ".join(last.get("analytics_range", []))}', '',
        '## Chỉ số chính (lần gần nhất)', '', '| Chỉ số | Giá trị |', '|---|---|',
        f'| Lượt xem (tức thời) | {fmt_int(last.get("live", {}).get("viewCount"))} |',
        f'| Lượt xem (Analytics) | {fmt_int(an.get("views"))} |',
        f'| Lượt xem có tương tác (engaged) | {fmt_int(an.get("engagedViews"))} |',
        f'| Giờ xem | {fmt_f((an.get("estimatedMinutesWatched") or 0) / 60, 1) if an else "—"} |',
        f'| Thời lượng xem TB | {fmt_int(an.get("averageViewDuration"))} giây / {last.get("duration_sec", "—")} giây |',
        f'| % xem TB | {fmt_f(an.get("averageViewPercentage"), 1, "%")} |',
        f'| Like · bình luận · chia sẻ | {fmt_int(an.get("likes"))} · {fmt_int(an.get("comments"))} · {fmt_int(an.get("shares"))} |',
        f'| Sub tăng / giảm | +{fmt_int(an.get("subscribersGained"))} / −{fmt_int(an.get("subscribersLost"))} |',
        f'| Ở lại xem (Studio, ghi tay) | {"; ".join(f"{fmt_f(s["percent"], 1, "%")} ({s["at"]})" for s in m.get("stayed", [])) or "— (API không có — chụp Studio rồi: yt_analytics.py stayed " + ep.name + " <số>)"} |',
        '', f'**Giữ chân theo % thời lượng:** {retention_points(last.get("retention", []))}', '',
        '**Nguồn lượt xem:** ' + (' · '.join(f'{SRC_VI.get(k, k)} {fmt_int(v)}' for k, v in last.get('traffic', {}).items()) or 'chưa có'), '',
    ]
    if last.get('notes'):
        L += ['**Ghi chú:** ' + ' · '.join(last['notes']), '']
    L += ['## Lịch sử các lần lấy', '', '| Lúc lấy | Tuổi (giờ) | View tức thời | Like | View (Analytics) | % xem TB | Sub + |', '|---|---|---|---|---|---|---|']
    for s in snaps:
        a = s.get('analytics', {})
        L.append(f'| {s.get("taken_at", "")} | {fmt_f(s.get("age_hours"), 1)} | {fmt_int(s.get("live", {}).get("viewCount"))} | '
                 f'{fmt_int(s.get("live", {}).get("likeCount"))} | {fmt_int(a.get("views"))} | {fmt_f(a.get("averageViewPercentage"), 1, "%")} | '
                 f'{fmt_int(a.get("subscribersGained"))} |')
    (ep / '05_metrics.md').write_text('\n'.join(L) + '\n', encoding='utf-8')


def channel_summary(ch: dict) -> dict:
    today = pt_today()
    d = lambda n: (today - timedelta(days=n)).isoformat()  # noqa: E731
    out: dict = {'taken_at': vn_now().isoformat(timespec='minutes'), 'title': ch['snippet']['title'],
                 'statistics': ch['statistics'], 'notes': []}
    rows, err = report_soft(d(27), today.isoformat(), 'views,estimatedMinutesWatched,subscribersGained,subscribersLost', dimensions='day', sort='day')
    out['last_28_days'] = rows
    if err:
        out['notes'].append(f'28 ngày: {err}')
    # Tiến độ bật kiếm tiền: giờ xem video dài 365 ngày, view Shorts 90 ngày (ước tính — YouTube tính "hợp lệ, công khai")
    rows, err = report_soft(d(364), today.isoformat(), 'views,estimatedMinutesWatched', dimensions='creatorContentType')
    long_min = None if err else sum(r['estimatedMinutesWatched'] for r in rows if r['creatorContentType'].lower() != 'shorts')  # API trả chữ thường: 'shorts'
    rows90, err90 = report_soft(d(89), today.isoformat(), 'views', dimensions='creatorContentType')
    shorts90 = None if err90 else sum(r['views'] for r in rows90 if r['creatorContentType'].lower() == 'shorts')
    out['ypp_progress'] = {'subscribers': int(ch['statistics'].get('subscriberCount', 0)),
                           'long_form_watch_hours_365d': None if long_min is None else round(long_min / 60, 1),
                           'shorts_views_90d': shorts90}
    for e in (err, err90):
        if e:
            out['notes'].append(f'Tiến độ kiếm tiền: {e}')
    CHANNEL_DIR.mkdir(parents=True, exist_ok=True)
    (CHANNEL_DIR / 'channel.json').write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return out


def print_channel(out: dict) -> None:
    s, y = out['statistics'], out['ypp_progress']
    print(f'Kênh: {out["title"]} · {fmt_int(s.get("subscriberCount"))} sub · {fmt_int(s.get("videoCount"))} video · {fmt_int(s.get("viewCount"))} lượt xem')
    v28 = sum(r['views'] for r in out['last_28_days'])
    h28 = sum(r['estimatedMinutesWatched'] for r in out['last_28_days']) / 60
    sub28 = sum(r['subscribersGained'] - r['subscribersLost'] for r in out['last_28_days'])
    print(f'28 ngày tới {out["last_28_days"][-1]["day"] if out["last_28_days"] else "—"} (Analytics, trễ 1–3 ngày): {fmt_int(v28)} lượt xem · {fmt_f(h28, 1)} giờ xem · {sub28:+d} sub')
    print(f'Tiến độ bật kiếm tiền (ước tính): {y["subscribers"]}/1.000 sub · {fmt_f(y["long_form_watch_hours_365d"], 1)} giờ xem video dài/365 ngày '
          f'· {fmt_int(y["shorts_views_90d"])} view Shorts/90 ngày — mốc mới từ 1/2/2027 cao gấp đôi, đối chiếu trang trợ giúp YouTube')
    for n in out['notes']:
        print(f'  ⚠ {n}')


def cmd_status(a: argparse.Namespace) -> None:
    print_channel(channel_summary(channel()))
    print(f'→ {rel(CHANNEL_DIR / "channel.json")}')


def cmd_pull(a: argparse.Namespace) -> None:
    ch = channel()
    ups = uploads(ch)
    for line in auto_link(ups):
        print(f'↔ tự gắn: {line}')
    targets = [SP.find_episode(e) for e in a.ep] if a.ep else [ep for ep in episodes() if load_metrics(ep).get('video_id')]
    if not targets:
        print('Chưa có tập nào gắn với video đã đăng. Video trên kênh:')
        for u in ups[:20]:
            print(f'  {u["video_id"]}  {u["published_at"][:16]}  {u["title"]}')
        print('→ gắn tay: uv run pipelines/yt_analytics.py link <ep_id> <video_id>')
    for ep in targets:
        m = load_metrics(ep)
        if not m.get('video_id'):
            print(f'· {ep.name}: chưa gắn video — bỏ qua')
            continue
        snap = snapshot(m)
        if 'error' in snap:
            print(f'✗ {ep.name}: {snap["error"]}')
            continue
        m.setdefault('snapshots', []).append(snap)
        save_metrics(ep, m)
        write_md(ep, m)
        an = snap['analytics']
        print(f'✓ {ep.name}: {fmt_int(snap["live"].get("viewCount"))} view tức thời · {fmt_int(snap["live"].get("likeCount"))} like · '
              f'% xem TB {fmt_f(an.get("averageViewPercentage"), 1, "%")} · sub +{fmt_int(an.get("subscribersGained"))} '
              f'({fmt_f(snap["age_hours"], 1)} giờ tuổi) → {rel(ep / "05_metrics.md")}')
        for n in snap['notes']:
            print(f'    ⚠ {n}')
    print_channel(channel_summary(ch))


def cmd_link(a: argparse.Namespace) -> None:
    ep = SP.find_episode(a.ep)
    use_project(SP.project_of(ep))
    vid = parse_video_id(a.video)
    v = api_get(DATA_API + 'videos', {'part': 'snippet', 'id': vid}).get('items', [])
    if not v:
        die(f'Không thấy video {vid} trên kênh đã kết nối')
    m = load_metrics(ep)
    m.update({'episode': ep.name, 'video_id': vid, 'title': v[0]['snippet']['title'],
              'published_at': v[0]['snippet']['publishedAt'], 'linked_by': 'tay', 'snapshots': m.get('snapshots', [])})
    save_metrics(ep, m)
    print(f'✓ {ep.name} ← {vid} "{m["title"]}" — chạy pull để lấy số liệu')


def cmd_stayed(a: argparse.Namespace) -> None:
    ep = SP.find_episode(a.ep)
    m = load_metrics(ep)
    if not m.get('video_id'):
        die(f'{a.ep} chưa gắn video — chạy pull hoặc link trước')
    m.setdefault('stayed', []).append({'at': vn_now().isoformat(timespec='minutes'), 'percent': a.percent})
    save_metrics(ep, m)
    if m.get('snapshots'):
        write_md(ep, m)
    print(f'✓ {a.ep}: ghi "Ở lại xem" {a.percent}%')


def main() -> None:
    ap = argparse.ArgumentParser(description='Kết nối kênh YouTube (chỉ đọc) — lấy số liệu cho từng tập')
    ap.add_argument('--project', help='mã dự án (projects/<id>) — bỏ trống: auth dùng dự án đang chọn, pull/status chạy mọi dự án bật analytics')
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('auth', help='đăng nhập Google một lần')
    p.add_argument('--timeout', type=int, default=600, help='số giây chờ đăng nhập (mặc định 600)')
    p.set_defaults(fn=cmd_auth)
    sub.add_parser('status', help='kiểm tra kết nối + tiến độ kênh').set_defaults(fn=cmd_status)
    p = sub.add_parser('pull', help='lấy số liệu các tập đã đăng')
    p.add_argument('ep', nargs='*', help='ep_id (bỏ trống = mọi tập đã gắn video)')
    p.set_defaults(fn=cmd_pull)
    p = sub.add_parser('link', help='gắn tay video vào tập')
    p.add_argument('ep')
    p.add_argument('video', help='mã video 11 ký tự hoặc đường dẫn')
    p.set_defaults(fn=cmd_link)
    p = sub.add_parser('stayed', help='ghi tay tỷ lệ "Ở lại xem" từ YouTube Studio')
    p.add_argument('ep')
    p.add_argument('percent', type=float)
    p.set_defaults(fn=cmd_stayed)
    a = ap.parse_args()
    try:
        if a.cmd in ('link', 'stayed'):
            a.fn(a)  # tự biết dự án từ mã tập
        elif a.cmd == 'auth':
            pid = a.project or SP.current_project()
            if not pid:
                die('Có nhiều dự án — ghi rõ: uv run pipelines/yt_analytics.py --project <id> auth')
            use_project(pid)
            a.fn(a)
        else:
            if a.project:
                pids = [a.project]
            elif a.cmd == 'pull' and a.ep:
                pids = sorted({SP.project_of(SP.find_episode(e)) for e in a.ep})
            else:
                pids = analytics_projects()
            if not pids:
                die('Chưa dự án nào bật youtube.analytics trong project.json')
            all_eps = list(getattr(a, 'ep', []) or [])
            for i, pid in enumerate(pids):
                use_project(pid)
                if len(pids) > 1:
                    print(f'{"" if i == 0 else chr(10)}══ Dự án {pid} ══')
                if all_eps:
                    a.ep = [e for e in all_eps if SP.project_of(SP.find_episode(e)) == pid]
                a.fn(a)
    except SP.StudioPathError as e:
        die(str(e), 2)
    except ApiError as e:
        hint = ''
        if e.status == 403 and ('has not been used' in e.message or 'disabled' in e.message):
            hint = ' — bật "YouTube Analytics API" và "YouTube Data API v3" trong Google Cloud (APIs & Services → Library)'
        elif e.status == 403:
            hint = ' — tài khoản đăng nhập không có quyền với kênh này; chạy lại auth và chọn đúng kênh'
        die(f'YouTube API lỗi {e.status}: {e.message}{hint}')


if __name__ == '__main__':
    main()
