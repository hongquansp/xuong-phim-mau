---
description: Claude viết kịch bản thu âm (skill 03) từ hồ sơ nghiên cứu/DNA của tập, AI soát trước (vai trò soat_kich_ban) — chờ chủ kênh duyệt G2 trước khi thu âm
argument-hint: <ep_id>
---

Viết kịch bản thu âm cho tập:

<dau_vao>
$ARGUMENTS
</dau_vao>

> **Định vị tập** (làm trước mọi bước): `D=$(node _workflows/bin/studio.mjs where <EP>)` = thư mục tập · `P=$(node _workflows/bin/studio.mjs where <EP> --project)` = thư mục dự án chứa tập (có `STATUS.md`, `project.json` hồ sơ kênh, `rules.md` luật riêng). Lệnh báo không thấy tập → dừng, gợi ý `/new-ep`. Bên dưới, `<D>` và `<P>` là hai đường dẫn đó; luật của dự án (`<P>/rules.md`) áp dụng cùng `STUDIO_RULES.md`.

## 1. Kiểm tra đầu vào

1. `EP` = từ đầu tiên. Trống → hỏi.
2. `<D>/` tồn tại.
3. `node _workflows/bin/studio.mjs gate <D> --require G0,G1` — mã 3 → dừng, nói rõ chốt nào chưa duyệt và file cần xem.
4. Dòng `<EP>` trong `<P>/STATUS.md` không đang `🔄` bởi agent khác.

## 2. Nhận việc trong `<P>/STATUS.md`

Dòng `<EP>`: Giai đoạn `Kịch bản` · Phụ trách `Claude` · `🔄 Đang làm` · ghi chú `Viết kịch bản (skill 03)`.

## 3. Thực thi skill 03

Đọc **toàn bộ** `_workflows/skills/03_viral_scriptwriter.md` và làm đúng **từng bước** (Bước 0 → Bước 12). Những điểm không được bỏ qua:

- Bước 0.3/0.4: thiếu giọng điệu, xưng hô, CTA hay thời lượng mục tiêu → **hỏi chủ kênh trước khi viết**.
- Đọc đủ: brief, `01_research_or_dna.md`, DNA (nếu có), hồ sơ kênh `<P>/project.json` (`channel.*`, `voice`) và luật riêng `<P>/rules.md`.
- Chỉ dùng số liệu có mã `[F#]` trong hồ sơ.
- Chế độ A có transcript → `overlap` phải 0 đoạn trùng.
- `estimate-timing --dry` trong ±10% mục tiêu.

## 4. Kiểm lần cuối (máy)

```bash
node _workflows/bin/studio.mjs estimate-timing <D> --dry
# chế độ A, nếu có transcript:
node _workflows/bin/studio.mjs overlap <D>/02_script_voice.md <D>/raw_ref/transcript.txt --n 8
```

Bảng kịch bản phải được `estimate-timing` đọc ra đủ số khối (nếu báo "không thấy bảng" → sửa định dạng bảng).

## 5. AI soát kịch bản trước G2 (vai trò `soat_kich_ban` — D7)

AI soát **không thay** chủ kênh duyệt G2: chỉ ghi nhận xét để Claude sửa lỗi rõ ràng trước khi trình. Chủ kênh nói không cần soát cho tập này → bỏ qua, ghi "chưa soát" trong báo cáo. Soát **chỉ đọc**; kết quả nằm trong câu trả lời, Claude tự lưu.

```bash
node _workflows/bin/role_run.mjs soat_kich_ban --ep <EP> --read-only --title "Soát kịch bản <EP> trước G2" <<'AGY_PROMPT_EOF'
Soát kịch bản thu âm của tập <EP> TRƯỚC khi chủ kênh duyệt G2. CHỈ ĐỌC — không tạo/sửa file nào, không duyệt.
Đọc: <D>/02_script_voice.md · <D>/01_research_or_dna.md · <D>/00_input_brief.md · formats/<format_id>/rules.md · <P>/rules.md

Liệt kê từng vấn đề theo dạng "B## · vấn đề · đề xuất sửa", xếp nặng trước:
1. Dữ kiện: mọi con số, tên, năm, khẳng định trong cột Thoại đọc phải khớp một dòng [F#] của hồ sơ nghiên cứu — chỉ ra chỗ không có [F#], lệch số, nói quá ("duy nhất", kỷ lục…) hay bỏ bối cảnh làm sai nghĩa.
2. Mở đầu: Shorts — kế hoạch 0–3 giây theo formats/short_giai_thich/rules.md mục 1 (một lời hứa, vào hành động ngay, ý gây tò mò nghe trọn ≤ 2–3 giây); video dài — lời hứa trước giây 15.
3. Một lời hứa: hook, tiêu đề dự kiến và phần kết cùng một trọng tâm.
4. Chế độ A (nếu có <D>/raw_ref/transcript.txt): đoạn nào nghe giống lời video mẫu.
5. Ngôn ngữ của kênh (brief `language`; mặc định tiếng Việt): câu khó đọc thành tiếng, từ/tên riêng/số dễ đọc sai; kênh tiếng Anh — câu không tự nhiên như người bản xứ nói, và (nếu `rules.md` của dự án yêu cầu) cột `Dịch tiếng Việt` dịch sai/thiếu nghĩa.
6. Luật riêng của dự án (<P>/rules.md): đối chiếu từng điều bắt buộc về câu mở, câu thứ hai, câu kết và các dòng phải ghi trong kịch bản. Thiếu dòng hoặc trái luật = lỗi nặng, dẫn số mục của luật.

Dòng cuối: "KẾT LUẬN: ĐẠT để trình G2" hoặc "KẾT LUẬN: CẦN SỬA — <n> lỗi nặng".
AGY_PROMPT_EOF
```

- **Mã 0:** lưu nguyên văn câu trả lời vào `<D>/02_script_review.md` với frontmatter `file: 02_script_review` · `ep_id` · `role: soat_kich_ban` · `reviewed_by: <kết nối, model thật>` · `date` · `note: "AI soát — không phải chốt duyệt"`. Sửa trong kịch bản các lỗi **dữ kiện** và lỗi rõ ràng (rồi chạy lại mục 4); điểm Claude không đồng ý → giữ nguyên, ghi lý do vào cuối file soát để chủ kênh xem.
- **Mã 10** (vai trò soát đang gán cho Claude — cùng người viết): soát lại một lượt riêng theo đúng danh sách trên và lưu như mã 0, nhưng báo chủ kênh nên gán `soat_kich_ban` cho model khác (`studio.mjs roles` cảnh báo ⚠).
- **Mã khác** (hết hạn mức, lỗi): không chặn G2 — ghi "chưa soát được (<lý do>)" vào báo cáo.

## 6. `<P>/STATUS.md` & báo cáo

- Dòng `<EP>` → Phụ trách `Chủ kênh` · `👀 Chờ duyệt` · ghi chú `G2: duyệt kịch bản TRƯỚC KHI THU ÂM → /approve <EP> G2`.
- Nhật ký: `- <ngày> · Claude · Viết kịch bản <EP>: <số khối> khối, ~<thời lượng ước lượng>; AI soát: <kết nối> — <n> điểm, đã sửa <m>.`
- Báo chủ kênh: kết quả AI soát (kết luận, điểm đã sửa, điểm Claude giữ nguyên kèm lý do, đường dẫn `02_script_review.md`); rồi theo mục "Bàn giao" của skill 03: thời lượng ước lượng so với mục tiêu, hook đã chọn + 2 phương án dự phòng, 3 open loop chính, giả định, câu hỏi cho chủ kênh, cách thu âm khuyến nghị (theo khối `assets/voice/B01.wav`…).
