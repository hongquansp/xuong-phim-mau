---
file: rules
format_id: short_giai_thich
updated: 2026-12-05
---

# Luật kiểu phim — Short giải thích

> Tầng **kiểu phim**: đọc sau `STUDIO_RULES.md` (luật lõi), trước `rules.md` của dự án. Luật ở đây **chỉ thêm hoặc siết** luật lõi; dự án được siết thêm, không được nới.
> Thông số máy đọc (khổ 1080×1920, 30 fps, 15–180 giây, -14 LUFS, các bước và chốt): [`format.json`](format.json).
> Sửa file này cần chủ kênh đồng ý (`STUDIO_RULES.md` mục 9.7).

## 1. Ba giây đầu của Shorts tạo mới

*Chuyển nguyên văn từ mục 6.1 `STUDIO_RULES.md` ngày 2026-12-05, theo quyết định D5 của kế hoạch xưởng đa dự án (chủ kênh duyệt): đây là cách làm Short tốt nói chung, áp cho mọi dự án làm kiểu phim này.*

Áp dụng cho **Shorts bắt đầu sản xuất mới từ 2026-12-03**, theo yêu cầu chủ kênh sau khi phân tích số liệu Shorts của xưởng; không tự sửa các tập đã làm hoặc đã lên lịch. Đây là tiêu chí sản xuất để thử và cải thiện, không phải ngưỡng thuật toán. Khi DNA hoặc hướng dẫn cũ khác mục này, dùng mục này cho phần mở đầu của Shorts mới. Video dài giữ quy trình riêng.

1. **Một lời hứa chính:** hook, tiêu đề, hình mở và phần trả lời cùng một trọng tâm. Câu hỏi mà tiêu đề hứa giải đáp phải được gợi ngay ở phần mở; có thể giữ câu trả lời đến cuối nhưng không để đến cuối mới giới thiệu câu hỏi.
2. **Vào hành động ngay:** nhịp lời đầu nêu hành động, kết quả hoặc chi tiết bất thường cụ thể. Mục tiêu nghe trọn ý gây tò mò trong **≤ 2 giây**, chậm nhất trong **3 giây**; tránh mất hai giây chỉ để dẫn nhập hoặc đọc tên/chức danh. Không chèn chào hỏi, logo hay khoảng chờ trước lời. Không tăng tốc giọng để chữa câu quá dài.
3. **Hình kể chuyện từ khung 0:** có chủ thể và hành động rõ khi tắt tiếng; chuyển động/cắt cảnh phục vụ đúng ý lời. Zoom chỉ là công cụ, không thay cho chi tiết đáng xem. Không mở bằng một bảng tên và nhiều dòng chữ thay cho cảnh kể chuyện.
4. **Chữ gọn, một lớp chính:** nếu dùng headline, ưu tiên **2–5 từ, một dòng; tối đa hai dòng ngắn**. Hoặc dùng phụ đề từng cụm khớp giọng. Không chồng cả headline dài, nhãn tên lớn và phụ đề lên nhau. Tên nhân vật có thể được nói/hiện sau nhịp hook; `kicker` là tùy chọn.
5. **Chọn template theo nội dung:** ưu tiên `broll_fullscreen` + phụ đề từng cụm cho mở đầu bằng hành động; `hook_title` vẫn dùng được khi một headline ngắn có ích. Với `hook_title`, headline ngắn đọc được ngay khung 0; không bắt buộc đặt toàn bộ câu thoại lên hình. Dùng khả năng sẵn có của renderer, không đổi template chung làm thay đổi các tập cũ.
6. **Kiểm từ G2 đến G4:** G2 ghi kế hoạch 0–1 / 1–2 / 2–3 giây trong kịch bản, đánh dấu thời gian ước lượng. G3 đối chiếu `audio_timing.json` và ghi mốc bắt đầu/kết thúc cụm gây tò mò vào `gate.notes` của storyboard, nói rõ measured hay estimated. G4 xem/nghe riêng 0–3 giây cả có tiếng và tắt tiếng, kiểm khung 0 và khớp chữ–hình–giọng; chưa đạt thì sửa theo các chốt hiện có. Không ghi đã kiểm thực tế khi mới có ước lượng/ảnh tĩnh.
7. **Đúng dữ kiện:** chi tiết trong hook phải truy về hồ sơ nghiên cứu. Không thêm "duy nhất", quân số, kỷ lục hay bỏ bớt bối cảnh làm sai sự thật để gây sốc. Ví dụ cách rút gọn lời: "Đánh sang Tống trước, để giữ nước." — tên nhân vật có thể bổ sung ở nhịp sau.

Đối chiếu số liệu sau đăng (mọi kiểu phim): `STUDIO_RULES.md` mục 6.2.

## 2. Thông số & nhịp

- Khổ dọc 9:16, 1080×1920, 30 fps; tối đa **180 giây** (`studio.mjs validate` chặn storyboard dài hơn). Thời lượng cụ thể lấy `target_duration_sec` trong brief; dự án có thể siết khoảng hẹp hơn trong `rules.md` của dự án.
- Vùng an toàn: chữ tránh dải dưới 20%, phải 12%, trên 8% khung (giao diện YouTube Shorts) — renderer tự áp khi `format: short`.
- Shorts không cần chapters (`studio.mjs seo-check` bỏ qua phần này).
