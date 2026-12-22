---
ep_id: ep00_template
file: 02_script_voice
gate: G2
gate_status: draft          # draft | review | approved | changes_requested
approved_by: null           # G2 phải duyệt TRƯỚC KHI THU ÂM
approved_at: null
gate_notes: ""
produced_by: null           # Claude (skill 03)
based_on: 01_research_or_dna.md
dna_ref: null
target_duration_sec: null
estimated_duration_sec: null   # node _workflows/bin/studio.mjs estimate-timing <ep_id> --dry
syllables: null
updated: {{CREATED}}
---

# Kịch bản thu âm — ep00_template

> **Cách đọc bảng:** mỗi dòng là một **khối thoại** (`B01`, `B02`…), đọc liền trong 1–3 hơi.
> - **Thoại đọc:** đúng từng chữ sẽ đọc. `[ngừng]` (kênh tiếng Anh: `[pause]`) = ngừng ~0,6 giây. Không dùng ký tự `|` và không xuống dòng trong ô.
> - **Kênh không nói tiếng Việt** (brief `language` ≠ `vi`): Thoại đọc và Chữ trên màn hình viết bằng ngôn ngữ của kênh. Luật dự án yêu cầu duyệt bằng tiếng Việt → thêm cột **`Dịch tiếng Việt`** ngay sau `Thoại đọc` (công cụ chỉ đọc cột Thoại đọc; tên cột không được bắt đầu bằng "Thoại"). Thoại nhiều vai → thêm cột **`Vai`** trước `Thoại đọc` (skill 03, mục "Kênh không nói tiếng Việt").
> - **Gợi ý hình ảnh:** người xem THẤY gì (Claude dùng để làm storyboard).
> - **Chữ trên màn hình:** ≤ 7 từ, chỉ từ khóa; `—` nếu không có.
> - **Ghi chú:** cảm xúc / nhịp đọc · mã số liệu `[F#]` từ hồ sơ nghiên cứu · hướng dẫn phát âm.
> - **Chương:** nhãn chương (dùng tính chapters YouTube) — các khối liên tiếp cùng chương ghi cùng nhãn.

## Lời hứa & thông điệp
- **Lời hứa của video (người xem được gì):**
- **Thông điệp cốt lõi (1 câu):**
- **Khung cấu trúc:** (DNA `…` / khung mặc định skill 03)

<!-- Shorts tạo mới: điền mục dưới theo formats/short_giai_thich/rules.md mục 1; video dài bỏ mục này. Thời gian tại G2 là ước lượng; skill 04 ghi kết quả đo/kiểm lại vào gate.notes của storyboard. -->

## Kế hoạch 0–3 giây (Shorts tạo mới)

- **Một lời hứa chính (hook và tiêu đề cùng hứa):**
- **Cụm gây tò mò cần nghe trọn:**
- **Mốc kết thúc cụm — ước lượng:** (mục tiêu ≤ 2 s; chậm nhất 3 s; chưa phải timing đã đo)
- **Cách hiện chữ:** (headline ngắn hoặc phụ đề từng cụm; nhãn tên tùy chọn)

| Khoảng thời gian dự kiến | Thoại | Hình/hành động người xem thấy | Chữ chính |
|---|---|---|---|
| 0–1 s | | | |
| 1–2 s | | | |
| 2–3 s | | | |

## Kịch bản

| ID | Chương | Thoại đọc | Gợi ý hình ảnh | Chữ trên màn hình | Ghi chú |
|---|---|---|---|---|---|
| B01 | Mở đầu | [VÍ DỤ] Câu mở đầu gây tò mò, ngắn, vào thẳng vấn đề. [ngừng] Câu thứ hai đặt cược. | [VÍ DỤ] Cận cảnh vật thể gây tò mò, ánh sáng gắt | [VÍ DỤ] TỪ KHÓA | Nhanh, chắc · [F1] |
| B02 | Mở đầu | [VÍ DỤ] Lời hứa của video trong một câu. | [VÍ DỤ] Toàn cảnh, chuyển động chậm | — | Hạ giọng, chậm lại |
| B03 | Chương 1 | [VÍ DỤ] Ý thứ nhất. | [VÍ DỤ] Sơ đồ đơn giản | [VÍ DỤ] Ý 1 | |

## Vòng lặp tò mò (open loops)
| L# | Câu hỏi treo trong đầu người xem | Mở ở | Đóng ở |
|---|---|---|---|
| L1 | | B01 | |

## Bản đồ số liệu
| F# | Dùng ở khối | Cách nói trong kịch bản |
|---|---|---|

## Phương án hook dự phòng (chủ kênh có thể đổi)
1. **(loại …)**
2. **(loại …)**

## Tự kiểm (skill 03 — mọi ô phải ✅ trước khi nộp duyệt)
- [ ] Hook: không chào hỏi trước hook; video dài nói rõ lời hứa trước giây 15; Shorts mới có kế hoạch 0–3 s theo luật Short mục 1 (formats/short_giai_thich/rules.md), ý gây tò mò nghe trọn mục tiêu ≤ 2 s/chậm nhất 3 s ở nhịp đọc tự nhiên
- [ ] Shorts mới: một lời hứa thống nhất với tiêu đề; hình mở có hành động rõ; chữ gọn một lớp chính; mốc tại G2 được ghi là ước lượng
- [ ] ≥ 3 open loops, vòng lớn nhất đóng sau 70% thời lượng
- [ ] Câu trung bình ≤ 20 âm tiết, không câu nào > 30 âm tiết
- [ ] Không còn từ/cụm trong danh sách cấm của skill 03
- [ ] Mọi số liệu có mã `[F#]` khớp bảng số liệu ở file 01
- [ ] Thời lượng ước lượng trong ±10% mục tiêu
- [ ] Chế độ A: `studio.mjs overlap` không phát hiện chuỗi trùng
- [ ] Mọi khối có Gợi ý hình ảnh; chữ trên màn hình ≤ 7 từ
