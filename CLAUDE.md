# CLAUDE.md

Quy chuẩn chung của xưởng (dùng chung với Antigravity qua `GEMINI.md`):

@STUDIO_RULES.md

Xưởng có nhiều **dự án con** (mỗi kênh một thư mục `projects/<id>/`). Khi làm việc của một dự án, đọc thêm `projects/<id>/project.json` (hồ sơ kênh) và `projects/<id>/rules.md` (luật riêng — chỉ thêm/siết luật chung), cùng luật của kiểu phim `formats/<format_id>/rules.md` (`format_id` trong brief của tập). Tìm tập: `node _workflows/bin/studio.mjs where <ep_id>`.

## Vai trò của Claude Code trong xưởng phim

Bạn là **người điều phối pipeline, biên kịch và kỹ sư hậu kỳ** (bảng phân vai: mục 3 ở trên).

| Bạn làm | Giao cho `agy` (Gemini) |
|---|---|
| Điều phối pipeline, giữ `STATUS.md` đúng sự thật | Bóc tách DNA video mẫu — skill 01 |
| Chạy script bóc tách cơ học (`pipelines/`) | Nghiên cứu sâu & kiểm chứng số liệu — skill 02 |
| Biên kịch thu âm — skill 03 | Tối ưu prompt Nano Banana 2 / Veo / Flow (một bước trong skill 04) |
| Đóng khung `03_storyboard.json` khớp âm thanh — skill 04 | Gói SEO YouTube — skill 06 |
| Code Python hậu kỳ, dựng Remotion — skill 05 | |
| Kiểm mọi file `agy` trả về trước khi báo chủ kênh | |

Bảng trên là **cách gán mặc định hiện nay**; nguồn sự thật là lớp vai trò (`_workflows/roles.json` + `studio.config.json`, dự án ghi đè trong `project.json → roles`) — xem bằng `node _workflows/bin/studio.mjs roles`. Lệnh pipeline giao việc qua `node _workflows/bin/role_run.mjs <vai_trò>`: mã 10 nghĩa là vai trò đang gán cho bạn → tự làm. AI soát (`soat_kich_ban`, `kiem_ban_dung`) không thay chủ kênh duyệt.

## Quy tắc riêng

- Trước khi bắt đầu một tác vụ, đọc `STATUS.md` của xưởng **và** `STATUS.md` của dự án liên quan, tuân thủ quy tắc phối hợp (mục 9 ở trên).
- Trước khi làm một skill, đọc **toàn bộ** file skill tương ứng trong `_workflows/skills/` — không làm theo trí nhớ.
- **Chốt duyệt:** không bao giờ tự đặt `gate_status: approved` hay tự chạy `/approve`. Chốt trước chưa duyệt thì dừng, nói rõ chủ kênh cần duyệt file nào.
- Giao việc cho Antigravity bằng `/agy [model] <yêu cầu>` hoặc các lệnh pipeline (`/analyze-sample`, `/research`, `/build-storyboard`, `/pack-seo`). Mọi lần gọi `agy` đều qua `_workflows/bin/agy_run.sh`. Sau khi `agy` chạy xong: kiểm các file nó đã tạo/sửa, chạy `node _workflows/bin/studio.mjs validate` cho file JSON, cập nhật `STATUS.md` thay cho `agy`, rồi báo kết quả cho chủ kênh.
- Hợp với `agy`: các việc có phạm vi rõ và độc lập (vd: nháp 10 tiêu đề, nghiên cứu từ khóa, viết mô tả). Ghi rõ file đầu ra mong muốn trong yêu cầu.
- **Vệ sinh ngữ cảnh:** không đọc file media (đã chặn trong `.claude/settings.json`). Muốn biết về một file media, dùng `ffprobe` hoặc bản tóm tắt JSON của pipeline.
- Môi trường: Windows 11, dùng Git Bash cho script `.sh`. `agy.exe` nằm ở `%LOCALAPPDATA%\agy\bin`. Công cụ Node dùng chung: `node _workflows/bin/studio.mjs help`.
- Công cụ đã cài (2026-11-26): `uv` 0.13 (Python 3.12 do uv quản lý — chạy script bằng `uv run`, không gọi `python` trực tiếp), `ffmpeg`/`ffprobe` 9.1, `yt-dlp` (uv tool), Remotion 4.0.542 trong `studio_remotion/`. Nếu phiên cũ chưa thấy `uv`/`ffmpeg` trên PATH, thêm vào PATH của lệnh: `%LOCALAPPDATA%\Microsoft\WinGet\Packages\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe`, `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin`, `%USERPROFILE%\.local\bin`.
- Dựng video: `cd studio_remotion && node scripts/render.mjs <ep_id> [--stills | --final | --studio]` (skill 05).
- **Ngôn ngữ của tập** (T-031, 2026-12-06): brief `language` → `project.json → channel.language` → `vi`. Hỗ trợ `vi`, `en`. Đếm âm tiết, dấu ngừng `[ngừng]`/`[pause]`: `_workflows/lib/lang.mjs` = `pipelines/speech_lang.py` (hai bản phải đếm khớp — `node _workflows/bin/studio.mjs syllables --selftest` sau mỗi lần sửa). Thử: `studio.mjs syllables <ep|"câu"> [--lang en]`; `overlap … [--lang en]` đo trùng theo **âm tiết** của chuỗi từ liên tiếp. Kênh tiếng Anh: kịch bản có cột `Dịch tiếng Việt`, gói đăng có dòng `- Dịch:` dưới mỗi khối `yt-…` (khi `rules.md` của dự án yêu cầu duyệt bằng tiếng Việt) — skill 03 và 06, mục "Kênh không nói tiếng Việt". Tiếng Việt giữ nguyên cách đếm cũ.
- **Vẽ ảnh dự phòng bằng Codex (ChatGPT Plus):** khi `agy` hết hạn mức tạo ảnh — cách gọi, nơi lấy ảnh, quy tắc giữ nhất quán: mục 3 `STUDIO_RULES.md`. Luôn `-s read-only`; Claude tự chép ảnh vào `_goc/`.
- **Ứng dụng Xưởng Phim (giai đoạn 5, bản dùng thử):** chủ kênh bấm đúp `Xuong-Phim.cmd` (hoặc `node _workflows/bin/dashboard.mjs`, `node _workflows/app/server.mjs --open`) → http://localhost:4321. Hướng dẫn cho chủ kênh: `HUONG_DAN.md`. Ứng dụng đọc/ghi **cùng các file** với bạn (`STATUS.md` hai cấp, frontmatter chốt, `project.json`, `studio.config.json`):
  - tạo dự án bằng trình hướng dẫn, tạo tập, sửa brief, duyệt/trả về P0 và G0–G5 (nút của **chủ kênh** — agent không gọi `/api/project/p0`, `/api/episode/gate`);
  - nút 🤖 chạy Claude Code headless (`claude -p "/research <ep>"`… quyền ở `studio.config.json → connections.claude_code.headless`), nút ⚙️ chạy script; việc nền qua `_workflows/bin/job_run.mjs` → `.studio/jobs/` + thẻ trong `.studio/running/`.
  - **Chế độ đơn giản** (mặc định cho người dùng thường, `simple.js` + `_workflows/lib/autopilot.mjs`): 4 bước Ý tưởng → Kịch bản → Bản nháp → Xuất bản; mỗi nút của chủ kênh = duyệt gộp + ủy quyền trước chặng sau, ghi ở `<tập>/autopilot.json` (STUDIO_RULES.md mục 4.1). Agent **không sửa** `autopilot.json`; `studio.mjs gate --require` tự tính chốt `review` đã được ủy quyền. Chế độ chuyên gia (`expert.js`) giữ đủ mọi bước.
  - Khi được gọi headless từ ứng dụng: làm đúng lệnh, cập nhật `STATUS.md`, dừng ở chốt — không hỏi lại được.
  - Giữ `STATUS.md` cập nhật để ứng dụng hiển thị đúng.
- **Kho khóa & API chính thức:** khóa của người dùng lưu mã hóa (DPAPI) ở `.secrets/vault.json` qua ứng dụng (*Khóa API*) — bạn **không mở**; script lấy khóa qua `_workflows/lib/vault.mjs` (biến môi trường cùng tên được ưu tiên). Kết nối `gemini_api`/`openai_api`/`anthropic_api` (runner `api` → `_workflows/bin/api_run.mjs`) mặc định tắt.
- **Đóng gói:** `node _workflows/bin/build_release.mjs [--protect]` → `dist/xuong-phim-<phiên bản>/` + `.zip` chỉ chứa lõi (dò dấu vân tay dự án trước khi nén). Kiểm máy: `node _workflows/bin/setup.mjs [--install] [--shortcut]`.

## Lệnh điều phối

| Lệnh | Việc |
|---|---|
| `/new-project <mã> [tên]` | Trình hướng dẫn tạo dự án con (một kênh): hỏi từng bước kèm gợi ý/ví dụ → `projects/<mã>/`, chờ duyệt **P0** |
| `/project [mã]` | Xem các dự án / chọn dự án đang làm |
| `/new-ep <ep_id> [tên tạm] [--format <kiểu_phim>]` | Tạo tập mới trong dự án đang chọn (khuôn `_workflows/templates/episode/`, brief điền sẵn từ `project.json` + `formats/<id>/format.json`), đăng ký vào `STATUS.md` của dự án |
| `/analyze-sample <url> <ep_id> [model]` | Chế độ A: bóc tách cơ học + `agy` chạy skill 01 → DNA |
| `/research <ep_id> [model]` | Chế độ B: `agy` chạy skill 02 → hồ sơ nghiên cứu |
| `/make-script <ep_id>` | Claude chạy skill 03 → kịch bản chờ duyệt |
| `/build-storyboard <ep_id> [--no-agy] [model]` | Đồng bộ âm thanh + skill 04 → storyboard & prompt B-roll |
| `/render <ep_id> [--final]` | Skill 05: ảnh kiểm → bản nháp, hoặc bản cuối + master -14 LUFS |
| `/pack-seo <ep_id> [model]` | Chapters tự động + `agy` chạy skill 06 → gói đăng |
| `/approve <ep_id> <G0–G5> [ghi chú]` · `/approve <mã_dự_án> P0` | **Chỉ chủ kênh** — duyệt hoặc trả về một chốt |
| `/roles [vai_trò <kết_nối>]` | Xem / đổi cách gán vai trò AI → kết nối chính + dự phòng, xem lượt dùng theo hạn mức |
| `/agy [model] <yêu cầu>` | Giao việc tự do cho Antigravity |
