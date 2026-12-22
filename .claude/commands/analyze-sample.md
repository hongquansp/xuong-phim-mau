---
description: Chế độ A — bóc tách cơ học video mẫu rồi giao vai trò phan_tich_mau (mặc định agy, model mạnh nhất hiện có: Carbon high ở gói Ultra, Hydrogen high ở gói Pro) chạy skill 01 để xuất hồ sơ DNA
argument-hint: <youtube_url> <ep_id> [model]
---

Phân tích video mẫu (chế độ A — Remodel):

<dau_vao>
$ARGUMENTS
</dau_vao>

> **Định vị tập** (làm trước mọi bước): `D=$(node _workflows/bin/studio.mjs where <EP>)` = thư mục tập · `P=$(node _workflows/bin/studio.mjs where <EP> --project)` = thư mục dự án chứa tập (có `STATUS.md`, `project.json` hồ sơ kênh, `rules.md` luật riêng). Lệnh báo không thấy tập → dừng, gợi ý `/new-ep`. Bên dưới, `<D>` và `<P>` là hai đường dẫn đó; luật của dự án (`<P>/rules.md`) áp dụng cùng `STUDIO_RULES.md`.

## 1. Kiểm tra đầu vào (dừng ở bước nào không đạt)

1. Tách: `URL` = từ bắt đầu bằng `http`; `EP` = từ khớp `^ep[0-9]{2,3}_`; `MODEL` = từ còn lại nếu có, **mặc định rỗng** (`agy_run.sh` tự chọn model mạnh nhất hiện có — Carbon high ở gói Ultra, Hydrogen high ở gói Pro). Thiếu URL/EP → hỏi.
2. `URL` là YouTube (`youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`).
3. `<D>/` tồn tại — chưa có → gợi ý `/new-ep <EP>`.
4. `node _workflows/bin/studio.mjs gate <D> --require G0` — mã 3 → dừng: chủ kênh cần điền và duyệt brief.
5. Frontmatter brief: `mode: A`. Là `B` → dừng, giải thích: chủ kênh sửa `mode: A` + `sample_url`, rồi duyệt lại G0.
6. `sample_url` trong brief trống hoặc khác `URL` → hỏi chủ kênh dùng link nào; được xác nhận thì ghi vào `sample_url` (thêm `gate_notes: "sample_url cập nhật <ngày> theo xác nhận của chủ kênh"`).
7. `01_research_or_dna.md` đã `approved` → hỏi có chạy lại không (sẽ đưa G1 về `review`).
8. Dòng của `<EP>` trong `<P>/STATUS.md` không đang `🔄` bởi agent khác.

## 2. Nhận việc trong `<P>/STATUS.md`

Dòng `<EP>`: Giai đoạn `Ý tưởng` · Phụ trách `Claude → <người làm vai trò phan_tich_mau>` (`agy` → `Antigravity`) · `🔄 Đang làm` · ghi chú `Bóc tách DNA (skill 01)`.

## 3. Bóc tách cơ học (Claude)

- Có `pipelines/clone_analyzer.py` **và** `command -v uv` →
  ```bash
  uv run pipelines/clone_analyzer.py --url "<URL>" --out "<D>/raw_ref"
  ```
  (`timeout: 600000`; video dài → `run_in_background: true`). Kiểm `raw_ref/mechanical_summary.json` tồn tại và đọc nó — **không** mở file video.
- Chưa có script/công cụ, hoặc script lỗi → báo rõ lý do (nguyên văn lỗi nếu có) rồi hỏi chủ kênh:
  (a) tiếp tục chỉ với Gemini — độ tin cậy DNA tối đa `medium`; (b) dừng để cài pipeline trước. Chọn (b) → trả dòng STATUS về `⏳ Chờ` và dừng.

## 4. Giao vai trò `phan_tich_mau` chạy skill 01

`touch "<scratchpad>/agy_mark"`, rồi chạy (`run_in_background: true` — phân tích video thường > 10 phút):

```bash
node _workflows/bin/role_run.mjs phan_tich_mau --ep <EP> -m "<MODEL>" <<'AGY_PROMPT_EOF'
Thực hiện skill `_workflows/skills/01_clone_dna_extractor.md` cho tập dưới đây. Đọc TOÀN BỘ file skill trước khi làm, làm đủ mọi bước, kể cả kiểm tra đầu vào (Bước 0) và tự kiểm đầu ra (Bước 13).

- EP_ID: <EP>
- URL video mẫu: <URL>
- Dữ liệu cơ học: <<D>/raw_ref/mechanical_summary.json | KHÔNG CÓ — chủ kênh đồng ý phân tích chỉ bằng Gemini, độ tin cậy tối đa medium>
- Keyframes: <<D>/raw_ref/keyframes/ | không có>
- Transcript: <<D>/raw_ref/transcript.txt | không có>
- Hôm nay: <YYYY-MM-DD>

Chỉ tạo/sửa đúng 2 file:
1. <D>/01_research_or_dna.md — điền PHẦN A, xóa PHẦN B, gate_status: review
2. templates_dna/dna_<ngach>_<mo_ta>.json — đúng _workflows/schemas/dna.schema.json, dna_id trùng tên file
AGY_PROMPT_EOF
```

(`MODEL` rỗng → bỏ `-m "<MODEL>"`.) **Giao theo vai trò `phan_tich_mau`:** `node _workflows/bin/studio.mjs roles --role phan_tich_mau --ep <EP>` cho biết kết nối chính/dự phòng (`studio.config.json`, dự án ghi đè trong `project.json → roles`). `role_run.mjs` giao cho kết nối chính; hết hạn mức (mã 6) hoặc lỗi kết nối (mã 3) thì tự chuyển sang dự phòng. Mã thoát: **0** xong → kiểm như dưới · **10** vai trò gán cho Claude → Claude tự làm đúng yêu cầu trong khối trên (bước kiểm giữ nguyên) · **11/12/13** làm theo hướng dẫn nó in · **2–6** xử lý như mục 4 của `/agy` (6 = hết hạn mức và không còn dự phòng). Vai trò này cần khả năng xem video — Claude Code không có, nên mã 10 không xảy ra với cấu hình hợp lệ.

## 5. Kiểm kết quả (Claude)

1. File đã đổi: `find . -type f -newer "<scratchpad>/agy_mark" -not -path './.git/*' -not -path '*/raw_ref/*'`. File ngoài 2 đầu ra → báo chủ kênh là vi phạm phạm vi (không tự xóa).
2. `node _workflows/bin/studio.mjs validate templates_dna/<file>.json` — lỗi → giao agy sửa **một lần** (cùng model, liệt kê nguyên văn lỗi, chỉ sửa file JSON đó); vẫn lỗi → báo chủ kênh.
3. `01_research_or_dna.md`: frontmatter `gate_status: review` (agy tự đặt `approved` → đưa về `review`, báo vi phạm), đã xóa PHẦN B, đủ A0–A12, `dna_file` đúng đường dẫn.
4. Có transcript → kiểm không chép lời:
   ```bash
   node _workflows/bin/studio.mjs overlap templates_dna/<file>.json <D>/raw_ref/transcript.txt --n 8
   node _workflows/bin/studio.mjs overlap <D>/01_research_or_dna.md <D>/raw_ref/transcript.txt --n 11
   ```
   Có trùng → giao agy diễn giải lại các đoạn đó (một lần), rồi kiểm lại.
5. Thêm một dòng vào bảng "Mục lục" của `templates_dna/README.md` (Claude làm — agy không sửa file này).

## 6. `<P>/STATUS.md` & báo cáo

- Dòng `<EP>` → Phụ trách `Chủ kênh` · `👀 Chờ duyệt` · ghi chú `G1: duyệt 01_research_or_dna.md + templates_dna/<file> → /approve <EP> G1`.
- Nhật ký: `- <ngày> · Claude (vai trò phan_tich_mau → <kết nối>, <model thật>) · Bóc tách DNA video mẫu cho <EP> → templates_dna/<file>.`
- Báo chủ kênh: loại hook + cơ chế, nhịp (cắt/phút, đo hay ước lượng), 3 quy tắc đáng giá nhất, mức tin cậy, danh sách file, kết quả kiểm trùng, việc cần làm tiếp (`/approve <EP> G1` rồi `/make-script <EP>`).
