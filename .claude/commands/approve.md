---
description: (Chỉ chủ kênh) Duyệt hoặc trả về một chốt G0–G5 của một tập, hoặc chốt P0 (hồ sơ dự án) của một dự án
argument-hint: <ep_id> <G0|G1|G2|G3|G4|G5> | <project_id> P0  [tra-ve] [ghi chú]
disable-model-invocation: true
---

Chốt duyệt của chủ kênh:

<dau_vao>
$ARGUMENTS
</dau_vao>

> **Chốt P0** (từ thứ hai là `P0`): từ thứ nhất là **mã dự án** — làm theo mục "Chốt P0" ở cuối file, bỏ qua phần định vị tập.

> **Định vị tập** (chốt G0–G5, làm trước mọi bước): `D=$(node _workflows/bin/studio.mjs where <EP>)` = thư mục tập · `P=$(node _workflows/bin/studio.mjs where <EP> --project)` = thư mục dự án chứa tập (có `STATUS.md`, `project.json` hồ sơ kênh, `rules.md` luật riêng). Lệnh báo không thấy tập → dừng, gợi ý `/new-ep`. Bên dưới, `<D>` và `<P>` là hai đường dẫn đó; luật của dự án (`<P>/rules.md`) áp dụng cùng `STUDIO_RULES.md`.

> Lệnh này là **chữ ký duyệt của chủ kênh**. Chỉ thực hiện khi chính chủ kênh gõ lệnh. Claude không bao giờ tự gọi lệnh này, tự duyệt thay, hay suy diễn "chắc chủ kênh đồng ý".

## 1. Tách tham số

- `EP` = từ thứ nhất; `GATE` = từ thứ hai (`G0`…`G5`, không phân biệt hoa thường). Thiếu → hỏi.
- Từ thứ ba là `tra-ve` / `trả-về` / `reject` → **TRẢ VỀ**; còn lại → **DUYỆT**. Phần còn lại = `GHI_CHU`.

| Chốt | File | Nơi ghi trạng thái |
|---|---|---|
| G0 | `00_input_brief.md` | frontmatter |
| G1 | `01_research_or_dna.md` | frontmatter |
| G2 | `02_script_voice.md` | frontmatter |
| G3 | `03_storyboard.json` | trường `gate` |
| G4 | (bản render) | chỉ `<P>/STATUS.md` |
| G5 | `04_youtube_seo.md` | frontmatter |

## 2. Kiểm trước khi DUYỆT

- File tồn tại (trừ G4).
- **G0:** brief có `mode`, `format`, `target_duration_sec`, và `topic` (B) hoặc `sample_url` (A); liệt kê các mục `[ĐIỀN…]` còn trống — còn thiếu thì hỏi chủ kênh vẫn duyệt hay bổ sung trước.
- **G1–G5:** trạng thái hiện tại nên là `review`. Là `draft`/`changes_requested` → cảnh báo "agent chưa nộp duyệt" và hỏi xác nhận.
- **G3:** `node _workflows/bin/studio.mjs validate <D>/03_storyboard.json` phải ĐẠT — không duyệt storyboard lỗi. `timing_source: estimated` → nhắc: duyệt để tạo asset được, nhưng phải khớp lại timing trước khi render.
- **G4:** hỏi đường dẫn bản render chủ kênh đã xem.
- **G5:** `node _workflows/bin/studio.mjs seo-check <D>/04_youtube_seo.md` phải ĐẠT; `chosen_title` và `chosen_thumbnail` trống → hỏi chủ kênh chọn (1/2/3) và ghi vào frontmatter.
- Chốt đứng trước chưa `approved` (vd duyệt G3 khi G2 chưa) → cảnh báo và hỏi.

`node _workflows/bin/studio.mjs gate <D>` để xem toàn cảnh.

## 3. Ghi

Chỉ sửa đúng các trường trạng thái — **không đụng nội dung**:

- **DUYỆT:** `gate_status: approved`, `approved_by: Chủ kênh`, `approved_at: <hôm nay>`, `gate_notes: "<GHI_CHU>"` (giữ ghi chú cũ nếu `GHI_CHU` trống). JSON: `gate.status`, `gate.approved_by`, `gate.approved_at`, `gate.notes`.
- **TRẢ VỀ:** `GHI_CHU` bắt buộc (hỏi nếu trống) → `gate_status: changes_requested`, `approved_by: null`, `approved_at: null`, `gate_notes: "<GHI_CHU>"`.
  Các chốt **phía sau** đang `approved` sẽ phải duyệt lại → liệt kê, hỏi xác nhận rồi đưa chúng về `review`.

## 4. Cập nhật `<P>/STATUS.md`

Dòng `<EP>`:

| Kết quả | Phụ trách | Trạng thái | Ghi chú |
|---|---|---|---|
| Duyệt G0 | Claude | ⏳ Chờ | `G0 ✅ — tiếp: /analyze-sample <url> <EP>` (A) hoặc `/research <EP>` (B) |
| Duyệt G1 | Claude | ⏳ Chờ | `G1 ✅ — tiếp: /make-script <EP>` |
| Duyệt G2 | Chủ kênh | ⏳ Chờ | `G2 ✅ — tiếp: thu âm (assets/voice/B01.wav…) rồi /build-storyboard <EP>` |
| Duyệt G3 | Chủ kênh | ⏳ Chờ | `G3 ✅ — tiếp: tạo asset theo 03_broll_prompts.md, /pack-seo <EP>, rồi /render <EP> --final` |
| Duyệt G4 | Antigravity | ⏳ Chờ | `G4 ✅ — tiếp: /pack-seo <EP> (nếu chưa có)` |
| Duyệt G5 | Chủ kênh | ⏳ Chờ | Giai đoạn → `Lên lịch`; `G5 ✅ — upload & đặt lịch` |
| Trả về Gn | agent đã làm file đó | ⏳ Chờ | `Gn ↩️ <GHI_CHU>` |

Nhật ký: `- <hôm nay> · Chủ kênh (Claude ghi) · <Duyệt|Trả về> G<n> tập <EP><: ghi chú>.`

## 5. Báo lại

Một dòng xác nhận + bảng `studio.mjs gate` sau khi ghi + bước tiếp theo.

## Chốt P0 — Hồ sơ dự án

1. `PROJECT` = từ thứ nhất; `node _workflows/bin/studio.mjs projects` phải có dự án đó. Hồ sơ: `projects/<PROJECT>/project.json`.
2. **Kiểm trước khi DUYỆT:** `node _workflows/bin/studio.mjs validate projects/<PROJECT>/project.json` phải ĐẠT; liệt kê các ô còn `[ĐIỀN]` (thường ở `channel.*`) — còn thiếu thì hỏi chủ kênh vẫn duyệt hay bổ sung trước. Các mã trong `formats` phải có thư mục `formats/<mã>/`.
3. **Ghi** (chỉ trường `gate`): DUYỆT → `status: "approved"`, `approved_by: "Chủ kênh"`, `approved_at: "<hôm nay>"`, `notes: "<GHI_CHU>"`. TRẢ VỀ → `GHI_CHU` bắt buộc, `status: "changes_requested"`, `approved_by/approved_at: null`. Validate lại.
4. **STATUS:** bảng "Các dự án" trong `STATUS.md` của xưởng → cột P0; Nhật ký `projects/<PROJECT>/STATUS.md`: `- <hôm nay> · Chủ kênh (Claude ghi) · <Duyệt|Trả về> P0 hồ sơ dự án<: ghi chú>.`
5. **Báo lại:** một dòng xác nhận + bước tiếp: `/new-ep <ep_id>` (dự án đang chọn: `studio.mjs project <PROJECT>`).
