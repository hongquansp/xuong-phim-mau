---
ep_id: ep00_template
file: 00_input_brief
gate: G0
gate_status: draft          # draft | review | approved | changes_requested
approved_by: null           # chỉ chủ kênh — duyệt bằng: /approve <ep_id> G0
approved_at: null
gate_notes: ""
created: {{CREATED}}
# ---- Thông số tập (máy đọc được — giữ đúng dạng key: value) ----
mode: B                     # A = Remodel từ video mẫu · B = Sản xuất từ chủ đề gốc
format: long                # long (16:9) | short (9:16, ≤ 180 giây) — khớp storyboard_format của kiểu phim
format_id: null             # kiểu phim: formats/<id>/ (format.json + rules.md) — /new-ep điền sẵn
language: vi                # ngôn ngữ lời thoại, phụ đề, gói đăng (vi | en) — /new-ep điền theo project.json → channel.language
target_duration_sec: 600    # thời lượng mục tiêu (giây)
sample_url: null            # bắt buộc nếu mode A — link YouTube video mẫu
dna_ref: null               # tùy chọn: templates_dna/dna_xxx.json để mượn nhịp độ (mode B)
topic: ""                   # chủ đề tập này
main_keyword: ""            # từ khóa chính (dùng cho tiêu đề, mô tả, kiểm SEO)
voice: human                # human (tự thu) | tts (giọng AI — phải khai báo nội dung tổng hợp nếu giả người thật)
speech_rate_sps: 3.8        # tốc độ đọc (âm tiết/giây) để ước lượng thời lượng; hiệu chỉnh sau lần thu đầu
publish_date: null          # YYYY-MM-DD
---

# Brief đầu vào — ep00_template

> **Chủ kênh điền file này.** Xong thì gõ `/approve ep00_template G0`. Các bước sau không chạy khi G0 chưa duyệt.
> Mục nào không áp dụng thì ghi "—". Không chắc thì ghi điều mình đang phân vân vào mục 8.

## 1. Chế độ sản xuất

- [ ] **A — Remodel từ video mẫu:** học cấu trúc, nhịp, bố cục của video mẫu; nội dung và lời thoại hoàn toàn của mình.
- [ ] **B — Từ chủ đề gốc:** nghiên cứu → kịch bản mới.

*(Đánh dấu một ô và sửa `mode:` ở frontmatter cho khớp.)*

## 2. Đầu vào chính

### Nếu chế độ A — Video mẫu
- **Link:** [ĐIỀN — trùng `sample_url`]
- **Vì sao chọn video này** (số view, tỉ lệ giữ chân, điều gì làm bạn ấn tượng): [ĐIỀN]
- **Muốn học điều gì nhất** (hook, nhịp cắt, cách kể, bố cục chữ…): [ĐIỀN]
- **Chủ đề của MÌNH sẽ kể bằng cấu trúc đó:** [ĐIỀN — khác hoặc cùng chủ đề, nhưng nội dung phải của mình]
- **Tuyệt đối không lấy gì** (ngoài các điều cấm chung ở mục 2 `STUDIO_RULES.md`): [ĐIỀN hoặc "—"]

### Nếu chế độ B — Ý tưởng gốc
- **Ý tưởng / câu hỏi trung tâm:** [ĐIỀN]
- **Góc tiếp cận riêng** (điều mình biết/nghĩ mà video khác chưa nói): [ĐIỀN]
- **Tài liệu sẵn có** (link, file, trải nghiệm cá nhân): [ĐIỀN]

## 3. Khán giả của tập này

- **Ai xem:** [ĐIỀN — nếu trống, dùng hồ sơ kênh `project.json` của dự án (`channel.*`)]
- **Họ đã biết gì / chưa biết gì:** [ĐIỀN]
- **Sau khi xem, họ sẽ** (nghĩ / cảm / làm gì khác đi): [ĐIỀN]

## 4. Thông điệp cốt lõi (1 câu)

> [ĐIỀN — nếu khán giả chỉ nhớ đúng một câu, đó là câu gì?]

## 5. Phong cách

- **Giọng điệu tập này:** [ĐIỀN — để trống = theo kênh]
- **Phong cách hình ảnh** (`style_anchor` — một chuỗi tiếng Anh gắn vào mọi prompt B-roll để đồng bộ):
  `[ĐIỀN — vd: cinematic, soft natural light, muted teal and amber palette, 35mm film grain]`
- **Theme dựng (màu, font):** [ĐIỀN hoặc "default"]

## 6. Yêu cầu riêng & ràng buộc

- [ĐIỀN — vd: phải nhắc sản phẩm X, không nhắc đối thủ Y, có đoạn demo màn hình, có tài trợ (khai báo quảng cáo trả phí)…]

## 7. Lời kêu gọi (CTA) của tập

- **Giữa video:** [ĐIỀN hoặc "theo kênh"]
- **Cuối video** (dẫn sang video nào?): [ĐIỀN]

## 8. Câu hỏi mở / điều đang phân vân

- [ĐIỀN hoặc "—"]
