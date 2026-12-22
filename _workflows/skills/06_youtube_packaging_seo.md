# Skill 06 — Đóng gói xuất bản & SEO YouTube (Packaging & SEO)

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

| | |
|---|---|
| **Người thực thi** | Gemini qua `agy` |
| **Gọi bởi** | `/pack-seo <ep_id> [model]` — Claude tính sẵn chapters và dán vào yêu cầu |
| **Đầu ra** | `<thư_mục_tập>/04_youtube_seo.md` |
| **Chốt sau đó** | G5 — chủ kênh chọn tiêu đề/thumbnail và duyệt gói đăng |

## Mục tiêu

Tối đa **tỉ lệ bấm xem (CTR)** mà **không** đánh đổi lòng tin: tiêu đề và thumbnail cùng hứa **một** điều, video giữ đúng lời hứa đó. Mọi giới hạn kỹ thuật (ký tự, chapters, tags) đúng tuyệt đối.

---

## Bước 0 — Kiểm tra đầu vào

| # | Kiểm tra | Không đạt thì |
|---|---|---|
| 0.1 | `02_script_voice.md` có `gate_status: approved` | Dừng, không tạo file |
| 0.2 | `03_storyboard.json` tồn tại; ghi lại `gate.status` và `timing_source` | Chưa có → dừng. `estimated` → vẫn làm, ghi cảnh báo "chapters phải tính lại sau khi có âm thanh thật" |
| 0.3 | Yêu cầu giao việc có khối **CHAPTERS (máy tính)** | Thiếu → dùng `node _workflows/bin/studio.mjs chapters …` nếu chạy được; không thì dừng |
| 0.4 | Đọc: brief (`main_keyword`, khán giả), file 01 (B7 từ khóa, B2 nguồn), kịch bản (hook, lời hứa), storyboard (`asset.source_license`, cảnh AI) | — |

## Bước 1 — Định vị

- **Từ khóa chính** (= `main_keyword` của brief nếu có) + 3–5 từ khóa phụ, ý định tìm kiếm.
- **Lời hứa một câu** — trùng với lời hứa trong kịch bản.
- **Shorts tạo mới:** đọc mục 1 [luật kiểu phim Short](../../formats/short_giai_thich/rules.md), kế hoạch 0–3 s và lời mở thực tế. Tiêu đề phải hứa đúng vấn đề đã gợi ở phần mở; không đưa một chi tiết phụ chỉ được giới thiệu sát cuối thành lời hứa chính. Nếu lời dựng đang kể chiến thuật, chọn tiêu đề theo chiến thuật; muốn đổi sang tác giả bài thơ thì ghi đề xuất sửa kịch bản, không tự sửa file đã duyệt.
- **Cảm xúc kích hoạt chính:** tò mò, sợ bỏ lỡ, muốn hơn người, ngạc nhiên, đồng cảm…

## Bước 2 — 3 phương án tiêu đề (3 đòn bẩy khác nhau)

| Phương án | Đòn bẩy tâm lý | Mẫu |
|---|---|---|
| 1 | **Tò mò / khoảng trống thông tin** | Nêu kết quả gây bất ngờ nhưng giấu "vì sao/cái nào" |
| 2 | **Lợi ích / kết quả cụ thể** | Con số + lợi ích rõ ràng cho người xem |
| 3 | **Tương phản / phản trực giác** | Đi ngược niềm tin phổ biến (phải đúng sự thật) |

Luật cho **mọi** tiêu đề:
- **≤ 60 ký tự** (tối đa tuyệt đối 100). **Tự đếm** và ghi số ký tự.
- Từ khóa chính nằm ở **nửa đầu**.
- Không viết HOA toàn bộ (tối đa 1–2 từ nhấn), không quá 1 dấu "!" hay "?", không emoji thừa.
- **Không clickbait sai sự thật:** mọi điều tiêu đề hứa, video phải trả lời. Ghi "Rủi ro" cho từng phương án (vd: "hơi cường điệu — video chỉ so 3 con, không phải mọi AI").
- Tiêu đề **không lặp** chữ trên thumbnail — hai thứ bổ sung nhau.

Đề xuất 1 phương án + **kế hoạch thử A/B** (nếu kênh có tính năng *Thử nghiệm & so sánh*: cặp tiêu đề/thumbnail nào đem thử).

## Bước 3 — 3 ý tưởng thumbnail

Mỗi ý tưởng gồm:
- **Chữ ≤ 5 từ** (lý tưởng 2–3) trong khối ```` ```yt-thumb-text ````, đọc được ở cỡ 168×94 px. Muốn tự quyết chỗ ngắt dòng thì xuống dòng ngay trong khối (tối đa 3 dòng); dòng dài bị rớt thì giảm `--size`.
- **Một chủ thể duy nhất** (khuôn mặt cảm xúc mạnh, vật thể lạ, hoặc kết quả trực quan), chiếm 40–60% khung.
- **Bố cục:** chữ và chủ thể theo quy tắc 1/3; **tránh góc dưới phải** (nhãn thời lượng che); chừa lề an toàn.
- **Shorts (`format: short`) — ảnh bìa KHỔ DỌC 1080×1920**, không phải 16:9: kệ Shorts cắt ảnh bìa thành ô dọc (~2:3, cắt giữa), ảnh ngang chỉ còn một dải giữa (lỗi ep10, ep13 — chủ kênh phát hiện 2026-12-07). Chữ căn giữa ở phần trên (khoảng 11–45% chiều cao), chủ thể ở nửa dưới; không đặt gì quan trọng ở 10% trên cùng và 10% dưới cùng. Phác thảo ASCII vẽ khung dọc; prompt nền ghi "vertical 9:16".
- **Tương phản:** nền tối – chủ thể sáng (hoặc ngược lại), tối đa 3 màu chính; chữ có viền/bóng.
- **Phác thảo ASCII** bố cục.
- **Prompt Nano Banana 2** cho nền/chủ thể — **không có chữ** ("no text"); chữ tiếng Việt thêm sau bằng phần mềm thiết kế (AI vẽ chữ dễ sai dấu). Không dùng người thật nhận diện được, logo, thương hiệu.
- Ghi đi cặp với tiêu đề nào.

## Bước 4 — Mô tả (khối ```` ```yt-description ````)

Thứ tự bắt buộc:
1. **2 dòng đầu (≤ 150 ký tự):** lời hứa + từ khóa chính, viết như nói với một người — đây là phần hiện trước "Xem thêm".
2. Tóm tắt 2–3 đoạn ngắn (từ khóa phụ xuất hiện tự nhiên, không nhồi).
3. **CHAPTERS (chỉ video dài):** dùng **đúng mốc giờ** từ khối CHAPTERS máy tính — **không đổi, không thêm, không bớt mốc**. Chỉ viết lại tiêu đề chương: ≤ 40 ký tự, nói lợi ích/nội dung, chứa từ khóa khi tự nhiên. **Shorts (`format: short`) không có chapters — bỏ hẳn mục này**; mô tả Shorts nên ngắn (lời hứa + 1–2 câu + nguồn + hashtag).
4. **Nguồn tham khảo:** các nguồn trong bảng B2 (file 01) mà kịch bản thực sự dùng (theo mã `[F#]`).
5. **Nhạc & hình ảnh:** ghi nguồn mọi asset có `source_license`.
6. CTA (theo kênh) — 1 dòng.
7. **Hashtag:** 3–5 cái ở cuối; 3 cái đầu quan trọng nhất (hiện cạnh tiêu đề). Không bao giờ > 15.

Tổng ≤ 5.000 ký tự.

## Bước 5 — Tags (khối ```` ```yt-tags ````)

Phân cách bằng dấu phẩy, thứ tự: từ khóa chính chính xác → biến thể không dấu/viết sai phổ biến → từ khóa phụ → cụm dài (long-tail) → từ khóa rộng. **Tổng ≤ 500 ký tự** (tính cả dấu phẩy; tag có dấu cách cộng thêm 2). Không dùng tên thương hiệu/kênh khác để câu view.

## Bước 6 — Bình luận ghim & tuân thủ

- **Bình luận ghim (tùy chọn):** 1 câu hỏi mở kích thích thảo luận, liên quan nội dung.
- **Mục 7 — Tuân thủ:** điền đủ, dựa trên dữ kiện:
  - Khai báo **"nội dung bị thay đổi hoặc tổng hợp"** = **có** nếu storyboard có cảnh ghi `AI realistic` hoặc giọng TTS giả người thật (brief `voice: tts`).
  - "Dành cho trẻ em", quảng cáo trả phí — theo brief; không rõ → ghi "chủ kênh xác nhận".

## Bước 7 — Ghi file & tự kiểm

Ghi `04_youtube_seo.md` theo đúng khuôn — **giữ nguyên tên các khối** `yt-title` (×3), `yt-thumb-text` (×3), `yt-description` (×1), `yt-tags` (×1), xóa mọi `[ĐIỀN…]`. Frontmatter: `gate_status: review`, `produced_by: Antigravity (skill 06)`, `model`, `updated`; **không** điền `chosen_title`/`chosen_thumbnail` (chủ kênh chọn).

Nếu chạy được lệnh: `node _workflows/bin/studio.mjs seo-check <thư_mục_tập>/04_youtube_seo.md` tới khi **ĐẠT**. Không chạy được → tự đếm kỹ; Claude sẽ kiểm lại.

- [ ] 3 tiêu đề, 3 đòn bẩy khác nhau, đều ≤ 100 ký tự (khuyến nghị ≤ 60), từ khóa ở nửa đầu, có ghi rủi ro
- [ ] 3 thumbnail, chữ ≤ 5 từ, không lặp tiêu đề, prompt không chứa chữ/người thật/logo
- [ ] Mô tả: 150 ký tự đầu có từ khóa chính; ≤ 5.000 ký tự
- [ ] Chapters: đúng nguyên các mốc máy tính, bắt đầu `00:00`, ≥ 3 mốc, mỗi chương ≥ 10 s
- [ ] Nguồn tham khảo khớp `[F#]` thật sự dùng trong kịch bản
- [ ] Shorts mới: tiêu đề, hình mở và hook cùng một lời hứa theo luật Short mục 1; không mặc định lấy khung 0 làm thumbnail nếu khung đó không phù hợp
- [ ] 3–5 hashtag; tags ≤ 500 ký tự
- [ ] Mục tuân thủ đã điền dựa trên dữ kiện
- [ ] `gate_status: review`; không sửa file nào khác

## Kênh không nói tiếng Việt (brief `language` ≠ `vi`, vd `en`)

Ngôn ngữ: brief `language` → `project.json → channel.language` → `vi`. Mọi bước ở trên vẫn áp dụng, với các điểm thay/thêm sau:

- **Mọi chữ khán giả thấy** viết bằng ngôn ngữ của kênh, như người bản xứ: tiêu đề, chữ thumbnail, mô tả, tags, hashtag, bình luận ghim, tiêu đề chương. Tiêu đề tiếng Anh: viết hoa kiểu tiêu đề hoặc kiểu câu, nhất quán cả kênh; không viết HOA toàn bộ.
- **Từ khóa:** nghiên cứu theo cách người xem ngôn ngữ đó tìm (từ khóa trong file 01, mục B7). Tags dùng biến thể chính tả/số nhiều/cách gọi khác thay cho "biến thể không dấu".
- **Thumbnail:** chữ do khuôn dựng vẽ bằng font chuẩn (không để AI vẽ chữ) — giữ nguyên luật này với mọi ngôn ngữ.
- **"Dành cho trẻ em":** theo `channel.audience` của hồ sơ kênh; không rõ → ghi "chủ kênh xác nhận".
- **Bản dịch cho chủ kênh duyệt** (khi `rules.md` của dự án yêu cầu duyệt bằng tiếng Việt): ngay **dưới** mỗi khối ```` ```yt-title ````, ```` ```yt-thumb-text ````, ```` ```yt-description ```` và ```` ```yt-tags ```` thêm một dòng `- Dịch: …` (mô tả dài: dịch từng đoạn, mỗi đoạn một dòng `- Dịch: …`). Dòng dịch nằm **ngoài** khối — không đặt chữ tiếng Việt vào trong khối `yt-…` (khối là phần chép lên YouTube và được `seo-check` đếm ký tự). Bình luận ghim kèm dịch ngay sau. Phần phân tích (định vị, rủi ro, lý do đề xuất, tuân thủ) viết tiếng Việt.

## Bàn giao

Tóm tắt theo `GEMINI.md`, thêm: phương án tiêu đề + thumbnail đề xuất và lý do, số ký tự từng tiêu đề, có cần khai báo nội dung AI không.
