---
description: Trình hướng dẫn tạo dự án con (một kênh) — hỏi từng bước kèm gợi ý và ví dụ, dựng projects/<mã>/ từ khuôn, chờ chủ kênh duyệt P0
argument-hint: <mã_dự_án> [tên hiển thị]
---

Tạo dự án con mới:

<dau_vao>
$ARGUMENTS
</dau_vao>

## 1. Mã và tên

1. `ID` = từ đầu tiên, `TEN` = phần còn lại. `<dau_vao>` trống → hỏi mã + tên rồi dừng.
2. `ID` phải khớp `^[a-z][a-z0-9_]{1,40}$` (vd `vu_tru_bao_la`). Không khớp (có dấu, chữ hoa, gạch ngang…) → đề xuất bản chuẩn hóa và hỏi xác nhận.
3. `node _workflows/bin/studio.mjs projects` — mã đã có thì dừng, báo chủ kênh.

## 2. Hỏi từng bước (trình hướng dẫn)

1. Chạy `node _workflows/bin/studio.mjs wizard` và đọc **toàn bộ** — danh sách bước, mô tả, gợi ý, ví dụ, kiểu phim, theme, DNA đều lấy từ đó (nguồn: `_workflows/schemas/project.schema.json`, `formats/*/format.json`), không làm theo trí nhớ.
2. Hỏi chủ kênh **theo nhóm bước**, mỗi lần một nhóm (dùng câu hỏi lựa chọn khi có danh sách sẵn), kèm gợi ý và ví dụ từ `wizard`:
   - **Bước 2 — Kênh:** mời chủ kênh tả ý tưởng kênh trong một câu → Claude **nháp** ngách, khán giả, giọng điệu, xưng hô, CTA, lịch đăng và ghi rõ là đề xuất; chủ kênh sửa/xác nhận.
   - **Bước 3 — Kiểu phim:** cho chọn trong danh sách kiểu phim của `wizard` (kèm "hợp với" và "khối lượng"). Kiểu phim chưa có (vd phim truyện) → ghi nhận nhu cầu vào Nhật ký, không tự tạo.
   - **Bước 4 — Phong cách hình:** kiểu hình, theme dựng (danh sách theme của `wizard`); cảnh báo 3D khó giữ nhân vật nhất quán. `style_anchor` có thể để trống, viết sau khi có ảnh thử.
   - **Bước 5 — Nhân vật** (tùy chọn): có nhân vật thì sau khi tạo dự án làm kinh thánh theo `projects/<ID>/characters/README.md`; nhắc luật cấm giống người thật / nhân vật có bản quyền.
   - **Bước 6 — Giọng:** tự thu hay TTS; TTS thì nhà cung cấp + giọng. Chưa chọn giọng → để `null`, chọn sau bằng `uv run pipelines/elevenlabs_tts.py audition` ở tập đầu.
   - **Bước 7 — DNA mặc định** (tùy chọn): chọn trong thư viện hoặc để `null`.
   - **Bước 8 — Vai trò AI:** mặc định `{}` (dùng cách gán của xưởng).
   - **Bước 9 — YouTube:** có kênh rồi thì ghi `youtube_url`; số liệu (`analytics`) bật sau khi đăng nhập ở mục 4.
   - **Bước 10 — Luật riêng:** chỉ ghi điều chủ kênh nói rõ.
3. Ô chủ kênh chưa trả lời → giữ `[ĐIỀN]` (hoặc `null` với ô tùy chọn). **Không tự bịa** thông tin kênh.

## 3. Dựng thư mục (máy làm)

1. Ghi câu trả lời vào một file JSON tạm trong scratchpad (cùng khuôn `project.json`: `channel`, `style`, `voice`, `characters`, `dna_default`, `youtube`, `roles`…).
2. ```bash
   node _workflows/bin/studio.mjs new-project <ID> --name "<TEN>" --formats <a,b> --from <file_tạm.json>
   node _workflows/bin/studio.mjs validate projects/<ID>/project.json
   node _workflows/bin/studio.mjs wizard <ID>        # xem ô còn trống
   ```
   Lệnh chép `_workflows/templates/project/` (project.json · rules.md · STATUS.md · characters/ · research/ · episodes/), đặt P0 = `draft`, và **bỏ qua** mọi `gate`/`project_id` trong file trả lời.
3. Luật riêng chủ kênh đã nói → ghi vào `projects/<ID>/rules.md` đúng mục, kèm ngày; mục chưa có giữ "(chưa có)".

## 4. Kết nối YouTube (nếu chủ kênh muốn xem số liệu)

`uv run pipelines/yt_analytics.py --project <ID> auth` — chủ kênh tự đăng nhập trên trình duyệt, chọn **đúng Tài khoản thương hiệu** của kênh. Khóa lưu ở `.secrets/projects/<ID>/youtube/token.json` (Claude không mở). Xong thì đặt `youtube.analytics: true` và chạy `uv run pipelines/yt_analytics.py --project <ID> status`.

## 5. Đăng ký và báo chủ kênh

- `STATUS.md` của xưởng: thêm một dòng vào bảng **Các dự án** (`P0 Hồ sơ` = `⏳ draft`, `Tập` = 0, cột Tiến độ trỏ `projects/<ID>/STATUS.md`) và một dòng Nhật ký chung. `projects/<ID>/STATUS.md` đã có dòng nhật ký tạo dự án.
- Báo: đường dẫn, các ô còn `[ĐIỀN]`, việc tiếp theo:
  1. Chủ kênh xem `projects/<ID>/project.json` + `rules.md` rồi duyệt: `/approve <ID> P0`. **Claude không tự duyệt P0.**
  2. Chọn làm dự án đang làm: `/project <ID>`.
  3. Tạo tập đầu: `/new-ep ep01_<ten_tap>`.
