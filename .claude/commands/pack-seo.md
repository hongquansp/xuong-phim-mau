---
description: Tính chapters tự động từ storyboard rồi giao vai trò seo (mặc định agy) chạy skill 06 → gói đăng YouTube (tiêu đề, thumbnail, mô tả, tags)
argument-hint: <ep_id> [model]
---

Đóng gói xuất bản cho tập:

<dau_vao>
$ARGUMENTS
</dau_vao>

> **Định vị tập** (làm trước mọi bước): `D=$(node _workflows/bin/studio.mjs where <EP>)` = thư mục tập · `P=$(node _workflows/bin/studio.mjs where <EP> --project)` = thư mục dự án chứa tập (có `STATUS.md`, `project.json` hồ sơ kênh, `rules.md` luật riêng). Lệnh báo không thấy tập → dừng, gợi ý `/new-ep`. Bên dưới, `<D>` và `<P>` là hai đường dẫn đó; luật của dự án (`<P>/rules.md`) áp dụng cùng `STUDIO_RULES.md`.

## 1. Kiểm tra đầu vào

1. `EP` = từ đầu tiên; `MODEL` = từ thứ hai nếu có (tên gọi tắt như `/agy`). Trống → hỏi.
2. `node _workflows/bin/studio.mjs gate <D> --require G2` — mã 3 → dừng.
3. G3 chưa `approved` → cảnh báo (storyboard còn có thể đổi → chapters đổi) và hỏi có làm trước không.
4. `node _workflows/bin/studio.mjs validate <D>/03_storyboard.json` phải ĐẠT.
5. `04_youtube_seo.md` đã `approved` → hỏi có làm lại không (G5 sẽ về `review`).

## 2. Chapters do máy tính

**Shorts (`format: short` trong brief) → bỏ qua bước này** (YouTube không hiện chapters cho Shorts); trong yêu cầu giao agy ghi `CHAPTERS: không áp dụng (Shorts)`.

```bash
node _workflows/bin/studio.mjs chapters <D>/03_storyboard.json
```

- Lấy stdout làm khối `CHAPTERS`; đọc các cảnh báo ở stderr.
- Mã thoát 1 (< 3 chương sau khi gộp chương < 10 s) → dừng: cần sửa nhãn chương ở kịch bản/storyboard trước.
- `timing_source: estimated` → ghi chú với chủ kênh: mốc giờ phải tính lại sau khi có âm thanh thật.

## 3. Nhận việc trong `<P>/STATUS.md`

Dòng `<EP>`: Giai đoạn `Thumbnail & SEO` · Phụ trách = người làm vai trò `seo` (`agy` → `Antigravity`, `claude_code` → `Claude`) · `🔄 Đang làm` · ghi chú `Gói SEO (skill 06) — Claude giao`.

## 4. Giao vai trò `seo` chạy skill 06

`touch "<scratchpad>/agy_mark"`, rồi:

```bash
node _workflows/bin/role_run.mjs seo --ep <EP> -m "<MODEL>" <<'AGY_PROMPT_EOF'
Thực hiện skill `_workflows/skills/06_youtube_packaging_seo.md` cho tập dưới đây. Đọc TOÀN BỘ file skill trước khi làm, làm đủ mọi bước, kể cả kiểm tra đầu vào và tự kiểm đầu ra.

- EP_ID: <EP>
- Hôm nay: <YYYY-MM-DD>
- Storyboard: gate <status>, timing <measured|estimated>

CHAPTERS (máy tính — giữ NGUYÊN mốc giờ, chỉ viết lại tiêu đề chương):
<dán nguyên văn stdout của lệnh chapters>

Chỉ tạo/sửa đúng 1 file: <D>/04_youtube_seo.md — giữ nguyên tên các khối yt-title (3), yt-thumb-text (3), yt-description (1), yt-tags (1); gate_status: review; không điền chosen_title/chosen_thumbnail.
AGY_PROMPT_EOF
```

(`MODEL` rỗng → bỏ `-m "<MODEL>"`.) **Giao theo vai trò `seo`:** `node _workflows/bin/studio.mjs roles --role seo --ep <EP>` cho biết kết nối chính/dự phòng (`studio.config.json`, dự án ghi đè trong `project.json → roles`). `role_run.mjs` giao cho kết nối chính; hết hạn mức (mã 6) hoặc lỗi kết nối (mã 3) thì tự chuyển sang dự phòng. Mã thoát: **0** xong → kiểm như dưới · **10** vai trò gán cho Claude → Claude tự làm đúng yêu cầu trong khối trên (bước kiểm giữ nguyên) · **11/12/13** làm theo hướng dẫn nó in · **2–6** xử lý như mục 4 của `/agy` (6 = hết hạn mức và không còn dự phòng).

## 5. Kiểm kết quả (Claude)

1. File đã đổi ngoài `04_youtube_seo.md` → báo vi phạm phạm vi.
2. `node _workflows/bin/studio.mjs seo-check <D>/04_youtube_seo.md` — CHƯA ĐẠT → giao agy sửa **một lần** (dán nguyên văn lỗi, chỉ sửa file đó); vẫn lỗi → báo chủ kênh từng lỗi.
3. Frontmatter: `gate_status: review`; `chosen_title`, `chosen_thumbnail` còn trống.
4. Đối chiếu: mốc chapters trong mô tả trùng khít khối `CHAPTERS`; nguồn tham khảo khớp các `[F#]` kịch bản dùng; mục tuân thủ đúng dữ kiện (cảnh AI realistic, `voice: tts`).

## 6. `<P>/STATUS.md` & báo cáo

- Dòng `<EP>` → Phụ trách `Chủ kênh` · `👀 Chờ duyệt` · ghi chú `G5: chọn tiêu đề/thumbnail rồi /approve <EP> G5`.
- Nhật ký: `- <ngày> · Claude (vai trò seo → <kết nối>, <model thật>) · Gói SEO <EP>.`
- Báo chủ kênh: 3 tiêu đề kèm số ký tự và đòn bẩy, phương án đề xuất, 3 chữ thumbnail, kết quả `seo-check`, có cần khai báo nội dung AI không.
