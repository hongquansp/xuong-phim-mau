---
file: rules
format_id: phim_hoat_hinh
updated: 2026-12-05
status: đã duyệt — chủ kênh duyệt cùng G0 tập ep12_thanh_giong_hoat_hinh (/approve, 2026-12-05)
---

# Luật kiểu phim — Phim hoạt hình

> Tầng **kiểu phim**: đọc sau `STUDIO_RULES.md` (luật lõi), trước `rules.md` của dự án. Luật ở đây **chỉ thêm hoặc siết** luật lõi; dự án được siết thêm, không được nới.
> Thông số máy đọc (khổ 1920×1080, 30 fps, 120–420 giây, mặc định 270 giây, -14 LUFS, các bước và chốt): [`format.json`](format.json).
> Sửa file này cần chủ kênh đồng ý (`STUDIO_RULES.md` mục 9.7). Kiểu phim này là giai đoạn 4 của kế hoạch xưởng đa dự án (`_workflows/plans/2026-12-05_ke-hoach-xuong-da-du-an.md`), phong cách mặc định: truyện tranh động + vài clip Veo.

## 1. Thông số & thời lượng

- Khổ ngang 16:9, 1920×1080, 30 fps, 3–5 phút (`target_duration_sec` trong brief). Không kéo dài bằng cảnh độn.
- Mở đầu: hook trong **15 giây đầu** (luật lõi mục 2) bằng một cảnh kịch tính hoặc câu hỏi của nhân vật — không chào hỏi, không giới thiệu kênh.
- **≥ 3 chương**, mỗi chương ≥ 10 giây; mốc chapters lấy từ `studio.mjs chapters` (luật lõi mục 5).

## 2. Kịch bản thoại

- Bảng khối có thêm cột **Vai**, đặt trước cột "Thoại đọc": `| ID | Vai | Thoại đọc | Gợi ý hình | Chữ trên màn hình | Ghi chú đọc |`. Mỗi khối **một người nói**.
- Vai là **Người dẫn** hoặc một tên trong danh sách vai của brief (mục "Danh sách vai & giọng"). Viết đúng tên đó — công cụ lồng tiếng chọn giọng theo tên vai.
- Lời người dẫn nối mạch, chuyển thời gian; thoại nhân vật ngắn (thường ≤ 20 âm tiết một khối), tự nhiên, hợp tuổi và tính cách. Lời người dẫn nên ≤ 60% tổng âm tiết.
- Truyện dân gian/truyền thuyết: kể theo bản phổ biến đã có trong hồ sơ G1; người dẫn rào "truyền thuyết kể", "dân gian kể" ở chỗ kỳ ảo; không trình bày truyền thuyết như sử thật. Chi tiết truyện phải truy được về hồ sơ G1 (thay cho bảng số liệu của phim tài liệu); số liệu thật (năm, di sản…) vẫn theo luật lõi mục 7.
- Hợp xem cả gia đình: không máu, không thi thể, không cảnh giết chóc chi tiết; đánh nhau thể hiện bằng quân giặc ngã, bỏ chạy, vũ khí rơi.

## 3. Hình ảnh & chuyển động

- Theo kinh thánh nhân vật / bảng vai của dự án; vai mới phải có trong bảng vai của tập **trước khi** vẽ cảnh.
- Cảnh hoạt hình dựng từ **ảnh nền không nhân vật** + **nhân vật tách lớp** (vẽ trên nền một màu magenta `#FF00FF`, nhân vật không có màu tím/hồng; tách nền bằng `pipelines/cutout.py` → PNG trong suốt ở `assets/cast/`; dựng bằng khuôn `anim_scene`) để dựng chuyển động: đi, chạy, nhún khi nói, xoay vũ khí, hiện/ẩn. Cảnh đông người, toàn cảnh có thể dùng ảnh liền một khối như video thường.
- Nhân vật đang nói thì có dấu hiệu nói (nhún/nảy nhẹ theo lời) — khuôn dựng tự làm theo mốc lời đọc của vai đó.
- **Clip Veo/Flow** (6–10 clip, cảnh then chốt): chủ kênh tạo từ **khung đầu đã duyệt G3** + prompt trong `03_broll_prompts.md`, tải về `assets/broll/Vxx.mp4`. Clip phải đúng bảng vai, không chữ, không người thật; clip lỗi mặt/nhân vật thì thay bằng cảnh dựng tách lớp, không giữ.
- Ảnh AI không có chữ (luật lõi mục 5); chữ tiếng Việt do khuôn dựng vẽ.

## 4. Lồng tiếng

- Mỗi vai **một giọng cố định** cả phim, ghi trong brief (`tts_voices`). Không dùng giọng giống người thật có thể nhận diện (luật lõi mục 7).
- Thử giọng (`elevenlabs_tts.py audition`) trước khi tạo cả phim; giọng trẻ em phải nghe rõ là trẻ em, giọng người dẫn giữ giọng quen của kênh nếu có.
- Bật khai báo "nội dung bị thay đổi hoặc tổng hợp" khi đăng (giọng AI + hình AI).

## 5. Kiểm bản dựng

- Ngoài mục kiểm của video dài (`formats/video_dai/rules.md` mục 3: bản nén ≤ 100 MB cho `agy`), kiểm thêm: đúng giọng đúng vai, nhân vật nói đúng lúc (nhún khi nói), viền tách nền không lem màu magenta, clip Veo khớp bảng vai và nối mượt với cảnh dựng.
