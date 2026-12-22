---
file: rules
format_id: video_dai
updated: 2026-12-05
---

# Luật kiểu phim — Video dài

> Tầng **kiểu phim**: đọc sau `STUDIO_RULES.md` (luật lõi), trước `rules.md` của dự án. Luật ở đây **chỉ thêm hoặc siết** luật lõi; dự án được siết thêm, không được nới.
> Thông số máy đọc (khổ 1920×1080, 30 fps, ≥ 60 giây, -14 LUFS, các bước và chốt): [`format.json`](format.json).
> Sửa file này cần chủ kênh đồng ý (`STUDIO_RULES.md` mục 9.7). Các mục dưới chỉ gom lại cách làm đã có trong skill 03–06 và mục 5–6 của luật lõi, không thêm luật mới.

## 1. Thông số & thời lượng

- Khổ ngang 16:9, 1920×1080, 30 fps. Thời lượng = `target_duration_sec` trong brief; không kéo dài bằng câu độn — chỉ giữ nội dung đã đối chiếu.
- Cảnh dài quá 12 giây (trừ `outro_cta`) → cân nhắc tách cảnh (`studio.mjs validate` cảnh báo).

## 2. Mở đầu & cấu trúc

- Hook trong **15 giây đầu** (luật lõi mục 2); câu hook dùng `hook_title` (skill 04). Luật 3 giây đầu của Shorts (`formats/short_giai_thich/rules.md`) không bắt buộc cho video dài.
- Chia chương: **≥ 3 chương**, mỗi chương ≥ 10 giây; mốc chapters trong mô tả lấy đúng từ `studio.mjs chapters`, không ước lượng tay (luật lõi mục 5).
- Gom từ các Shorts đã làm được, nhưng mỗi phần phải có lời nối và giá trị bổ sung, không ghép thô.

## 3. Kiểm bản dựng

- Giao `agy` xem/nghe kiểm thì gửi bản nén riêng ≤ 100 MB (vd 1280×720, CRF 30 cho khoảng 7 phút) — bản gốc quá nặng thì `agy` không mở được. Bản nén chỉ để kiểm, không đăng.
- Kiểm cả nhịp chuyển chương và mốc chapters trên bản dựng, không chỉ ảnh tĩnh.
