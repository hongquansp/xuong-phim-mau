---
description: Chế độ B — giao vai trò nghien_cuu (mặc định agy) chạy skill 02 nghiên cứu sâu chủ đề của tập → hồ sơ nghiên cứu chờ duyệt G1
argument-hint: <ep_id> [model]
---

Nghiên cứu chủ đề cho tập:

<dau_vao>
$ARGUMENTS
</dau_vao>

> **Định vị tập** (làm trước mọi bước): `D=$(node _workflows/bin/studio.mjs where <EP>)` = thư mục tập · `P=$(node _workflows/bin/studio.mjs where <EP> --project)` = thư mục dự án chứa tập (có `STATUS.md`, `project.json` hồ sơ kênh, `rules.md` luật riêng). Lệnh báo không thấy tập → dừng, gợi ý `/new-ep`. Bên dưới, `<D>` và `<P>` là hai đường dẫn đó; luật của dự án (`<P>/rules.md`) áp dụng cùng `STUDIO_RULES.md`.

## 1. Kiểm tra đầu vào

1. `EP` = từ đầu tiên; `MODEL` = từ thứ hai nếu có (tên gọi tắt như `/agy`), không có → model mặc định của agy. Trống → hỏi.
2. `<D>/` tồn tại; `node _workflows/bin/studio.mjs gate <D> --require G0` thoát mã 0 — không thì dừng.
3. Brief có `topic` hoặc mục "Ý tưởng / câu hỏi trung tâm" — trống → dừng, nhờ chủ kênh bổ sung.
4. Brief `mode: A` → hỏi xác nhận: chế độ A thường đi `/analyze-sample`; nghiên cứu bổ sung sẽ **ghi đè** `01_research_or_dna.md` nếu file đó đã có PHẦN A. Nếu chủ kênh muốn giữ cả hai → yêu cầu agy ghi PHẦN B vào cuối file, giữ nguyên PHẦN A.
5. `01_research_or_dna.md` đã `approved` → hỏi có làm lại không (G1 sẽ về `review`).

## 2. Nhận việc trong `<P>/STATUS.md`

Dòng `<EP>`: Giai đoạn `Ý tưởng` · Phụ trách = người làm vai trò `nghien_cuu` (`agy` → `Antigravity`, `claude_code` → `Claude`) · `🔄 Đang làm` · ghi chú `Nghiên cứu (skill 02) — Claude giao`.

## 3. Giao vai trò `nghien_cuu`

`touch "<scratchpad>/agy_mark"`, rồi chạy (`run_in_background: true` — nghiên cứu sâu thường > 10 phút):

```bash
node _workflows/bin/role_run.mjs nghien_cuu --ep <EP> -m "<MODEL>" <<'AGY_PROMPT_EOF'
Thực hiện skill `_workflows/skills/02_deep_topic_research.md` cho tập dưới đây. Đọc TOÀN BỘ file skill trước khi làm, làm đủ mọi bước, kể cả kiểm tra đầu vào (Bước 0) và tự kiểm đầu ra (Bước 12).

- EP_ID: <EP>
- Brief: <D>/00_input_brief.md (đã duyệt G0)
- DNA tham chiếu: <dna_ref trong brief | không có>
- Hôm nay: <YYYY-MM-DD>

Chỉ tạo/sửa đúng 1 file: <D>/01_research_or_dna.md — điền PHẦN B, xóa PHẦN A, gate_status: review.
AGY_PROMPT_EOF
```

(`MODEL` rỗng → bỏ `-m "<MODEL>"`.) **Giao theo vai trò `nghien_cuu`:** `node _workflows/bin/studio.mjs roles --role nghien_cuu --ep <EP>` cho biết kết nối chính/dự phòng (`studio.config.json`, dự án ghi đè trong `project.json → roles`). `role_run.mjs` giao cho kết nối chính; hết hạn mức (mã 6) hoặc lỗi kết nối (mã 3) thì tự chuyển sang dự phòng. Mã thoát: **0** xong → kiểm như dưới · **10** vai trò gán cho Claude → Claude tự làm đúng yêu cầu trong khối trên (bước kiểm giữ nguyên) · **11/12/13** làm theo hướng dẫn nó in · **2–6** xử lý như mục 4 của `/agy` (6 = hết hạn mức và không còn dự phòng).

## 4. Kiểm kết quả (Claude)

1. File đã đổi (`find . -type f -newer "<scratchpad>/agy_mark" -not -path './.git/*'`) — ngoài file đầu ra → báo vi phạm phạm vi.
2. Frontmatter `gate_status: review`, `produced_by`, `model`, `confidence`.
3. Bảng B2: đủ số lượng tối thiểu, mã `F1…Fn` liên tục, dòng nào cũng có nguồn + ngày; đếm số dòng `⚠ chưa kiểm chứng`.
4. **Kiểm ngẫu nhiên 2–3 URL** trong B2 (nếu Claude có công cụ đọc web): link sống và nội dung khớp số liệu. URL chết/không khớp → ghi rõ trong báo cáo.
5. Thiếu nghiêm trọng (vd < 50% số liệu tối thiểu, không có phản biện) → giao agy bổ sung **một lần** với danh sách thiếu.

## 5. `<P>/STATUS.md` & báo cáo

- Dòng `<EP>` → Phụ trách `Chủ kênh` · `👀 Chờ duyệt` · ghi chú `G1: duyệt hồ sơ nghiên cứu → /approve <EP> G1`.
- Nhật ký: `- <ngày> · Claude (vai trò nghien_cuu → <kết nối>, <model thật>) · Nghiên cứu chủ đề cho <EP>.`
- Báo chủ kênh: câu hỏi chính, số số liệu đã/chưa kiểm chứng, phát hiện bất ngờ nhất, rủi ro thông tin, kết quả kiểm URL, bước tiếp (`/approve <EP> G1` rồi `/make-script <EP>`).
