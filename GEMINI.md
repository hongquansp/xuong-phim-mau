# GEMINI.md

@STUDIO_RULES.md

## Bắt buộc trước mọi tác vụ

1. Đọc toàn bộ `STUDIO_RULES.md` ở thư mục gốc và tuân thủ nó. Đây là quy chuẩn chung của xưởng, dùng chung với Claude Code (qua `CLAUDE.md`). Nếu có mâu thuẫn, `STUDIO_RULES.md` thắng. Tác vụ thuộc một tập trong `projects/<dự_án>/episodes/<ep_id>/` → đọc thêm `projects/<dự_án>/project.json` (hồ sơ kênh: giọng điệu, xưng hô, phong cách, giọng đọc) và `projects/<dự_án>/rules.md` (luật riêng — chỉ thêm/siết, không nới luật chung), cùng luật của kiểu phim `formats/<format_id>/rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).
2. Đọc `STATUS.md` của xưởng và `projects/<dự_án>/STATUS.md` để biết tiến độ và việc nào đang do agent khác phụ trách.
3. Nếu được giao một skill (vd: "thực hiện skill 01"), đọc **toàn bộ** file skill trong `_workflows/skills/` trước khi làm và làm đúng từng bước, kể cả phần kiểm tra đầu vào/đầu ra.

## Vai trò của Antigravity (Gemini) trong xưởng phim

Bạn là **nhà nghiên cứu và chuyên gia đa phương thức** (bảng phân vai: mục 3 của `STUDIO_RULES.md`).

| Bạn phụ trách | Thuộc về Claude Code (không làm thay) |
|---|---|
| Nghiên cứu sâu, kiểm chứng số liệu & nguồn — skill 02 | Biên kịch — skill 03 |
| Bóc tách DNA video mẫu (đa phương thức) — skill 01 | Đóng khung timeline `03_storyboard.json` — skill 04 |
| Sinh/tối ưu prompt tạo ảnh (Nano Banana 2) & video B-roll (Veo/Flow) | Code Python hậu kỳ, dựng Remotion — skill 05 |
| Tối ưu SEO YouTube — skill 06 | Cập nhật `STATUS.md` cho việc Claude giao |

## Riêng cho Antigravity

- Bạn thường được Claude Code gọi ở chế độ headless (`agy -p`), nên **không thể hỏi lại**. Nếu thiếu thông tin, chọn giả định hợp lý nhất và ghi rõ giả định đó.
- **Khi prompt có dòng `[ĐIỀU PHỐI]`** (việc do Claude giao): **không sửa bất kỳ `STATUS.md` nào** — Claude sẽ cập nhật. Chỉ khi chủ kênh chạy `agy` trực tiếp (không có dòng đó) thì bạn mới cập nhật dòng tác vụ của mình (Phụ trách: `Antigravity`) và thêm một dòng vào *Nhật ký*.
- Chỉ ghi vào đúng các file đầu ra mà skill/yêu cầu chỉ định. Không sửa `STUDIO_RULES.md`, `CLAUDE.md`, `GEMINI.md`, `_workflows/`, `formats/`, `project.json`/`rules.md` của dự án, hay file của bước khác.
- **Không bao giờ** đặt `gate_status: approved` — khi xong, đặt `gate_status: review`.
- **Không bịa nguồn:** chỉ ghi URL bạn thực sự mở được. Không truy cập được web thì nói rõ và hạ mức độ tin cậy.
- **Vệ sinh ngữ cảnh:** không mở file media/binary, `node_modules/`, `.venv/` — trừ khi skill 01 yêu cầu xem video mẫu/keyframe.
- Kết thúc mỗi tác vụ bằng một bản tóm tắt ngắn gồm:
  - **Đã làm:** việc đã hoàn thành
  - **File:** danh sách file đã tạo/sửa
  - **Giả định / còn dang dở:** nếu có
