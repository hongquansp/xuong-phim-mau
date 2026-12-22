# Skill 01 — Bóc tách DNA video mẫu (Clone DNA Extractor)

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

| | |
|---|---|
| **Người thực thi** | Gemini qua `agy` — mặc định model mạnh nhất hiện có — **Carbon (high)** ở gói Ultra, **Hydrogen (high)** ở gói Pro (`/analyze-sample … [model]`) |
| **Gọi bởi** | `/analyze-sample <youtube_url> <ep_id>` (Claude chạy bóc tách cơ học trước, rồi giao skill này) |
| **Chế độ** | A — Remodel |
| **Đầu ra** | `<thư_mục_tập>/01_research_or_dna.md` (PHẦN A) + `templates_dna/dna_<ngach>_<mo_ta>.json` |
| **Chốt sau đó** | G1 — chủ kênh duyệt DNA |

## Mục tiêu

Giải mã **vì sao video mẫu giữ được người xem** và đóng gói thành một **công thức tái sử dụng được**: hook, nhịp cắt cảnh, cấu trúc, chuyển ý, bố cục chữ, tâm lý học thị giác, âm thanh. DNA là bản trừu tượng của **cách làm**, không phải bản sao nội dung.

> **Ranh giới đạo đức & pháp lý (bắt buộc):** không chép lời thoại vào file DNA, không mô tả để tái tạo y hệt thumbnail/intro/câu cửa miệng của kênh gốc. Viết mọi thứ ở dạng **mẫu trừu tượng** mà một chủ đề khác cũng dùng được.

---

## Bước 0 — Kiểm tra đầu vào (dừng nếu không đạt)

| # | Kiểm tra | Không đạt thì |
|---|---|---|
| 0.1 | `<thư_mục_tập>/00_input_brief.md` tồn tại, `mode: A`, `gate_status: approved` | Dừng. Ghi lý do vào bản tóm tắt cuối, không tạo file nào |
| 0.2 | URL là YouTube (`youtube.com/watch`, `youtu.be/`, `youtube.com/shorts/`) | Dừng như trên |
| 0.3 | `<thư_mục_tập>/raw_ref/mechanical_summary.json` tồn tại | **Không dừng.** Ghi `pacing.measured: false`, mức tin cậy tối đa `medium`, nêu rõ trong `confidence.limitations` |
| 0.4 | `raw_ref/keyframes/` và `raw_ref/transcript.txt` | Không dừng — dùng nếu có, ghi lại đã dùng gì trong `analysis_inputs` |
| 0.5 | Đọc `templates_dna/README.md` (mục lục) | Nếu đã có DNA cùng video nguồn → cập nhật bản cũ thay vì tạo trùng; nói rõ trong tóm tắt |

**Nguồn dữ liệu theo thứ tự ưu tiên:**
1. Số đo cơ học trong `mechanical_summary.json` — **luôn thắng** ước lượng bằng mắt.
2. Xem trực tiếp video từ URL (nếu công cụ của bạn xem được).
3. Keyframes (`raw_ref/keyframes/*.jpg`) + transcript có mốc thời gian.
4. Metadata trang (tiêu đề, mô tả, chapters của video mẫu).

Ghi rõ nguồn của **mọi con số**: `(đo)` hay `(ước lượng)`.

## Bước 1 — Nạp số đo cơ học

Từ `mechanical_summary.json` lấy: số cảnh, độ dài cảnh trung bình/trung vị, số lần cắt/phút toàn video và 15 giây đầu, phân bố theo đoạn, tốc độ nói, tỉ lệ im lặng, loudness.
Nếu `by_segment` chưa có, tự tính từ `cuts_sec` theo các đoạn: 0–5%, 5–25%, 25–50%, 50–75%, 75–95%, 95–100%.

## Bước 2 — Giải phẫu Hook (0–15 giây)

Chia 15 giây đầu thành các **beat** (mỗi lần đổi hình hoặc đổi ý là một beat; thường 4–10 beat). Với mỗi beat ghi:

- `t_start`–`t_end` (giây, 1 chữ số thập phân)
- **Hình:** người xem thấy gì (cỡ cảnh, chuyển động, màu chủ đạo)
- **Chức năng của lời:** nói *làm gì* (đặt câu hỏi, nêu kết quả trước, đặt cược, phủ định niềm tin…) — **không chép lời**
- **Chữ trên màn hình:** kiểu chữ, vị trí, số từ (không chép nội dung nếu là câu đặc trưng của kênh)
- **Thủ thuật tâm lý:** curiosity gap, pattern interrupt, stakes, social proof, result-first, contrarian, open loop, faces/eye-contact…

Sau đó xác định:
- `hook_type`: `question | bold_claim | result_first | story_cold_open | contrarian | stakes | demo | mixed`
- **Lời hứa của video** ở dạng công thức: *"Xem hết sẽ biết [X] mà [đa số không biết / làm sai]"*
- **Khung hình đầu tiên:** vì sao nó giữ mắt trong 1 giây đầu (chuyển động? khuôn mặt? tương phản? vật lạ?)

## Bước 3 — Nhịp độ

- Bảng chỉ số (Bước 1) + nhận xét **nhịp thay đổi thế nào**: tăng tốc ở đâu, chậm lại ở đâu, vì sao (cảm xúc, giải thích khó, cao trào).
- Phát hiện **chu kỳ re-hook**: cứ bao nhiêu giây lại có một điểm kích thích mới (đổi cảnh lớn, câu hỏi mới, SFX, zoom)?
- So với chuẩn ngách (nếu biết) — nhanh hơn hay chậm hơn.

## Bước 4 — Cấu trúc & điểm giữ chân

Chia video thành các phần theo % thời lượng (vd: Hook 0–3%, Bối cảnh 3–12%, …). Với mỗi phần: mục đích kể chuyện + **thiết bị giữ chân** đang dùng.
Liệt kê **retention_devices** (≥ 3) với vị trí %: open loop, mini-payoff, tease "lát nữa", countdown/danh sách đánh số, twist, callback, cliffhanger trước chương mới…

## Bước 5 — Nghệ thuật chuyển ý

Mô tả cách video **nối hai ý** mà người xem không thấy hụt hơi — ở dạng **mẫu trừu tượng tiếng Việt**, ví dụ:
- "Hệ quả → câu hỏi *vì sao* → chương mới trả lời"
- "Phủ định kỳ vọng: tưởng là A, hóa ra là B"
- "Nhắc lại lời hứa ở mốc giữa video, kèm một điều mới"
Đồng thời ghi kiểu chuyển cảnh hình ảnh (`transitions`): cắt thẳng, whip, zoom xuyên, match cut… với tỉ lệ ước tính và khi nào dùng.

## Bước 6 — Bố cục chữ & đồ họa

Mật độ chữ (`none|low|medium|high`), số từ tối đa mỗi thẻ chữ, vị trí hay dùng (giữa, 1/3 dưới, góc), phong cách (font đậm/mảnh, viền, nền), **logic nhấn mạnh** (tô màu từ khóa? phóng to con số? gạch chân?), cách hiển thị số liệu và nguồn.

## Bước 7 — Tâm lý học thị giác

≥ 3 quan sát cụ thể, mỗi quan sát gồm **hiện tượng → tác dụng**: khuôn mặt & ánh mắt, tương phản màu, hướng chuyển động dẫn mắt, nhiệt độ màu theo cảm xúc, punch-in vào từ khóa, tỉ lệ B-roll minh họa trực tiếp so với ẩn dụ, nhịp "đẹp – xấu" xen kẽ…

## Bước 8 — Âm thanh

Kiểu nhạc nền và số lần đổi nhạc, mật độ SFX (`none|low|medium|high`) và các loại SFX (whoosh, pop, riser, impact…), cách dùng **khoảng lặng** để nhấn mạnh.

**Giọng đọc (`audio.voice_profile`)** — mô tả đủ để chọn một giọng AI cùng *phong cách*: giới tính, độ tuổi ước lượng, cao độ (trầm/trung/cao), tốc độ (dùng `speech.units_per_sec` nếu có số đo), năng lượng, cảm xúc chủ đạo, cách nhấn và ngắt nghỉ, giọng vùng miền, và đó là người thật hay giọng TTS. Chỉ mô tả điều bạn thực sự nghe/thấy được; không nghe được âm thanh → ghi rõ "không nghe được" và để `null`. **Không** đề xuất nhân bản giọng của video mẫu.

## Bước 9 — Ánh xạ sang template của xưởng

Ước tính % thời lượng theo 11 `template_type` của xưởng (xem skill 05):
`hook_title, broll_fullscreen, talking_point, stat_callout, quote_card, split_compare, list_reveal, timeline, screen_demo, chapter_card, outro_cta` — tổng ≈ 100.

## Bước 10 — Quy tắc tái sử dụng (`reusable_rules`, ≥ 7)

Mỗi quy tắc phải **hành động được và đo được**, ví dụ tốt/xấu:
- ✅ "Trong 15 giây đầu đổi hình mỗi 1,5–2,5 giây; không cảnh nào > 3 giây."
- ✅ "Mỗi 45–60 giây mở một câu hỏi mới trước khi đóng câu hỏi cũ."
- ✅ "Số liệu luôn hiện thành thẻ chữ lớn ≤ 4 từ, đồng thời với lúc đọc số."
- ❌ "Làm video hấp dẫn." / "Dùng hook mạnh." (mơ hồ — không chấp nhận)

## Bước 11 — Danh sách KHÔNG được sao chép (`do_not_copy`, ≥ 3)

Những yếu tố **đặc trưng nhận diện** của video/kênh gốc: câu mở đầu/kết thúc cố định, câu cửa miệng, intro/logo animation, nhân vật/linh vật, bố cục thumbnail đặc trưng, câu chuyện cá nhân của tác giả, nhạc hiệu, trò đùa riêng.

## Bước 12 — Ghi file

1. **`templates_dna/dna_<ngach>_<mo_ta>.json`** — đúng [`dna.schema.json`](../schemas/dna.schema.json):
   - Dòng đầu: `"$schema": "../_workflows/schemas/dna.schema.json"`, `"schema_version": "1.0"`
   - `dna_id` trùng tên file; `analyzed_at` = hôm nay (YYYY-MM-DD); `analysis_inputs.model` = model bạn đang chạy
   - **Không có lời thoại nguyên văn** của video mẫu ở bất kỳ trường nào
2. **`<thư_mục_tập>/01_research_or_dna.md`** — điền **PHẦN A** (A0–A12), **xóa PHẦN B**. Frontmatter:
   `gate_status: review`, `produced_by: Antigravity (skill 01)`, `model: <id>`, `dna_file: templates_dna/<file>.json`, `confidence: <mức>`, `updated: <hôm nay>`
   - Được trích tối đa vài cụm **≤ 10 từ** để minh họa phân tích, đặt trong ngoặc kép và ghi *(trích để phân tích — không dùng lại)*.
3. Nếu chạy được lệnh shell: `node _workflows/bin/studio.mjs validate templates_dna/<file>.json` và sửa tới khi **ĐẠT**. Nếu không chạy được, nói rõ — Claude sẽ kiểm.

## Bước 13 — Tự kiểm đầu ra (tất cả phải đúng)

- [ ] File JSON hợp lệ, đúng schema, `dna_id` = tên file
- [ ] Bảng hook phủ liên tục 0 → ~15 giây, ≥ 3 beat (video dài) — Shorts: phủ 0 → 3 giây đầu chi tiết hơn
- [ ] Mọi con số có ghi `(đo)` hoặc `(ước lượng)`; `pacing.measured` đúng sự thật
- [ ] ≥ 7 `reusable_rules`, quy tắc nào cũng hành động được
- [ ] ≥ 3 `do_not_copy`
- [ ] Không có câu nào của video mẫu dài > 10 từ trong file `.md`; **không** có trong file `.json`
- [ ] `confidence.level` và `limitations` phản ánh đúng dữ liệu đầu vào (thiếu số đo cơ học → tối đa `medium`)
- [ ] Frontmatter `gate_status: review` — **không** `approved`
- [ ] Không sửa file nào khác ngoài 2 file đầu ra

## Bàn giao

Kết thúc bằng tóm tắt theo `GEMINI.md`, thêm 3 dòng:
- **Hook:** loại + 1 câu mô tả cơ chế
- **Nhịp:** X lần cắt/phút (đo/ước lượng)
- **3 quy tắc đáng giá nhất** cho tập này
