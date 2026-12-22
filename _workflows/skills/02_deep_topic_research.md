# Skill 02 — Nghiên cứu chủ đề chuyên sâu (Deep Topic Research)

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

| | |
|---|---|
| **Người thực thi** | Gemini qua `agy` (model theo lệnh, mặc định của `agy`) |
| **Gọi bởi** | `/research <ep_id> [model]` |
| **Chế độ** | B — Chủ đề gốc (cũng dùng cho chế độ A khi tập cần số liệu mới) |
| **Đầu ra** | `<thư_mục_tập>/01_research_or_dna.md` (PHẦN B) |
| **Chốt sau đó** | G1 — chủ kênh duyệt hồ sơ |

## Mục tiêu

Tạo một hồ sơ mà người viết kịch bản **tin được từng con số**: số liệu đã kiểm chứng, câu chuyện cụ thể "đắt giá", góc nhìn phản biện công bằng, và nguyên liệu cho hook. Chất lượng hơn số lượng: 10 số liệu chắc chắn hơn 30 số liệu trôi nổi.

---

## Bước 0 — Kiểm tra đầu vào (dừng nếu không đạt)

| # | Kiểm tra | Không đạt thì |
|---|---|---|
| 0.1 | `00_input_brief.md` tồn tại và `gate_status: approved` | Dừng, không tạo file, ghi lý do |
| 0.2 | Brief có `topic` hoặc mục "Ý tưởng / câu hỏi trung tâm" không trống | Dừng như trên |
| 0.3 | Có truy cập web không? | Có → làm đủ quy trình. **Không** → vẫn viết hồ sơ từ kiến thức sẵn có nhưng: mọi số liệu đánh dấu `⚠ chưa kiểm chứng`, **không ghi URL**, `confidence: low`, nói rõ ở B10 |
| 0.4 | `dna_ref` trong brief (nếu có) | Đọc để biết cấu trúc video sẽ cần loại nguyên liệu nào (vd: DNA dạng "top 5" cần 5 mục có số liệu) |

Đọc thêm từ brief: khán giả, thông điệp cốt lõi, yêu cầu riêng, từ khóa chính.

## Bước 1 — Đóng khung câu hỏi nghiên cứu

- **1 câu hỏi chính** mà video trả lời (cụ thể, trả lời được, người xem quan tâm).
- **3–7 câu hỏi phụ**, mỗi câu sẽ thành một phần của video.
- Ghi vào B1.

## Bước 2 — Quét đa chiều (6 lăng kính)

Với mỗi lăng kính, tìm ít nhất 1–2 phát hiện:

| Lăng kính | Tìm gì |
|---|---|
| **Số liệu** | Thống kê chính thức, khảo sát, báo cáo ngành, benchmark |
| **Bối cảnh / lịch sử** | Vì sao vấn đề tồn tại, đã thay đổi thế nào, mốc quan trọng |
| **Chuyên gia / học thuật** | Nghiên cứu, ý kiến người có chuyên môn thật |
| **Người dùng thật** | Trải nghiệm, phàn nàn, câu hỏi lặp lại (diễn đàn, bình luận) — chỉ làm "tiếng nói người dùng", **không** làm nguồn số liệu |
| **Phản biện / rủi ro** | Ai không đồng ý, vì sao; mặt trái; giới hạn của dữ liệu |
| **Góc Việt Nam** | Số liệu, ví dụ, giá cả, quy định, văn hóa tại Việt Nam |

## Bước 3 — Phân loại & lọc nguồn

| Bậc | Loại nguồn | Được dùng làm |
|---|---|---|
| 1 | Nghiên cứu bình duyệt, cơ quan thống kê, văn bản pháp luật, tài liệu chính thức của nhà sản xuất | Số liệu chính |
| 2 | Báo chí lớn uy tín, báo cáo ngành có phương pháp rõ | Số liệu (nên đối chiếu bậc 1) |
| 3 | Blog/kênh chuyên gia có tên tuổi | Diễn giải, ví dụ — số liệu phải truy ngược nguồn gốc |
| 4 | Diễn đàn, mạng xã hội, nội dung không rõ tác giả | Chỉ minh họa trải nghiệm, **không** làm bằng chứng |

Loại bỏ: nguồn không ngày tháng cho dữ liệu thay đổi nhanh, trang tổng hợp lại không dẫn nguồn, nội dung do AI tạo không kiểm chứng.

## Bước 4 — Kiểm chứng số liệu (quy tắc vàng)

Một số liệu chỉ vào bảng B2 với độ tin cậy **cao** khi:
1. **Truy về nguồn gốc** (primary) — không dừng ở bài báo trích lại; HOẶC có **≥ 2 nguồn độc lập** khớp nhau.
2. Ghi **ngày của dữ liệu** (không phải ngày bài viết), **đơn vị**, **phạm vi** (toàn cầu / Việt Nam / mẫu khảo sát bao nhiêu người).
3. **Còn mới:** lĩnh vực thay đổi nhanh (AI, công nghệ, giá cả) ≤ 24 tháng; nếu cũ hơn, ghi rõ và nói lý do vẫn dùng.
4. Hai nguồn mâu thuẫn → ghi cả hai, nêu lý do chênh lệch, không tự chọn một.
5. Không đạt các điều trên → độ tin cậy `trung bình/thấp` và ghi `⚠ chưa kiểm chứng` ở cột Phát biểu.

**Tuyệt đối không bịa URL.** Chỉ ghi URL bạn đã thực sự mở được. Không chắc → ghi tên nguồn + "(chưa mở được link)".

## Bước 5 — Dẫn chứng đắt giá (3–5 câu chuyện)

Một dẫn chứng "đắt" khi đủ **4 yếu tố**: *cụ thể* (ai, ở đâu, khi nào), *bất ngờ* (trái kỳ vọng), *có cảm xúc* (được/mất của con người), *hình ảnh hóa được* (dựng được B-roll). Ghi vào bảng B3, kèm gợi ý hình ảnh.

## Bước 6 — Góc nhìn phản biện

- **Steelman ≥ 2 quan điểm ngược** — trình bày ở dạng mạnh nhất, công bằng.
- Giới hạn của dữ liệu (mẫu nhỏ, tài trợ, định nghĩa khác nhau).
- Những điều **chưa ai biết chắc** — nói rõ là chưa biết.

## Bước 7 — Hiểu lầm phổ biến & sự thật bất ngờ

3–5 cặp *"Nhiều người nghĩ… / Thực tế…"* kèm mã `F#`. Đây là nguyên liệu chính cho hook và open loop.

## Bước 8 — Khoảng trống nội dung

Nếu tìm được: các video YouTube tiếng Việt cùng chủ đề đang nói gì, **chưa nói gì**, sai ở đâu. Đó là lý do người xem nên xem video *của mình*.

## Bước 9 — Từ khóa

Từ khóa chính (khớp brief nếu đã có), 5–10 từ khóa phụ, các câu hỏi người dùng hay tìm, biến thể không dấu/viết sai phổ biến.

## Bước 10 — 3 góc kể chuyện

Đề xuất 3 góc khác nhau (vd: điều tra, so sánh, hành trình cá nhân), mỗi góc gồm: câu hook gợi ý (1 câu, **không** sáo rỗng), số liệu/dẫn chứng chủ lực, cảm xúc chủ đạo. Claude chọn khi viết kịch bản — bạn **không** viết kịch bản.

## Bước 11 — Ghi file

`<thư_mục_tập>/01_research_or_dna.md`: điền **PHẦN B** (B0–B10), **xóa PHẦN A**. Frontmatter:
`gate_status: review`, `produced_by: Antigravity (skill 02)`, `model: <id>`, `confidence: <low|medium|high>`, `updated: <hôm nay>`.

## Bước 12 — Tự kiểm đầu ra

- [ ] Câu hỏi chính rõ ràng; câu hỏi phụ bao được toàn bộ video
- [ ] Bảng B2: **≥ 8 số liệu** (video ≤ 3 phút: ≥ 4), đánh mã `F1…Fn` liên tục
- [ ] Mọi dòng B2 có nguồn + ngày; dòng thiếu kiểm chứng có `⚠`
- [ ] Không có URL nào bạn chưa mở được
- [ ] ≥ 3 dẫn chứng đắt giá đủ 4 yếu tố
- [ ] ≥ 2 quan điểm phản biện được trình bày công bằng
- [ ] Có mục góc Việt Nam (hoặc giải thích vì sao không áp dụng)
- [ ] B10 ghi rõ giả định, giới hạn, mức truy cập web
- [ ] `gate_status: review`; không sửa file nào khác

## Kênh không nói tiếng Việt (brief `language` ≠ `vi`, vd `en`)

Ngôn ngữ: brief `language` → `project.json → channel.language` → `vi`. Các bước trên vẫn áp dụng, thay các điểm sau:

- **Hồ sơ vẫn viết tiếng Việt** (chủ kênh duyệt G1). Trích dẫn tiếng Anh quan trọng giữ nguyên văn và kèm nghĩa tiếng Việt trong ngoặc. Tên người, địa danh, tác phẩm giữ tên gốc.
- **"Góc Việt Nam"** (bước 2, tự kiểm) → **góc của khán giả kênh** theo `channel.audience` (vd khán giả Mỹ/Anh: ví dụ, đơn vị, văn hóa của họ). Không áp dụng thì ghi lý do.
- **Bước 8 — khoảng trống nội dung:** xét các video cùng chủ đề **bằng ngôn ngữ của kênh**.
- **Bước 9 — từ khóa:** viết bằng ngôn ngữ của kênh, theo cách người xem đó tìm. Thay "biến thể không dấu" bằng biến thể chính tả, số nhiều, cách gọi khác.
- **Bước 10 — 3 góc kể chuyện:** câu hook gợi ý viết bằng ngôn ngữ của kênh, kèm nghĩa tiếng Việt.
- Giai thoại phổ biến mà sử liệu không xác nhận (vd "quả táo rơi trúng đầu") ghi rõ ở bước 7: phần nào là sự thật, phần nào là giai thoại, nguồn nói vậy.

## Bàn giao

Tóm tắt theo `GEMINI.md`, thêm: số số liệu đã kiểm chứng / chưa kiểm chứng, 1 phát hiện bất ngờ nhất, 1 rủi ro thông tin lớn nhất.
