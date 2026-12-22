# STUDIO_RULES.md — Quy chuẩn chung của Xưởng phim

> **Luật lõi** cho mọi agent (Claude Code, Antigravity `agy`) và mọi dự án con trong xưởng.
> `CLAUDE.md` và `GEMINI.md` đều trỏ về file này. Nếu có mâu thuẫn, file này thắng.
> Chỉ sửa file này khi chủ kênh đồng ý.
>
> Cập nhật lần cuối: 2026-12-05 · v4 — **chế độ đơn giản của ứng dụng: duyệt gộp & ủy quyền trước** (mục 4.1; chủ kênh giao toàn quyền quyết định các chỗ cần duyệt khi hoàn thiện ứng dụng) · v3 — **xưởng đa dự án** (kế hoạch `_workflows/plans/2026-12-05_ke-hoach-xuong-da-du-an.md`, chủ kênh duyệt): đổi tên từ `PROJECT_RULES.md`; thông tin kênh chuyển sang `projects/<id>/project.json`; luật riêng của kênh ở `projects/<id>/rules.md`; thông số và luật riêng từng kiểu phim ở `formats/<id>/` (mục 6.1 chuyển sang `formats/short_giai_thich/rules.md`, phần sau đăng thành mục 6.2); lớp vai trò AI (mục 3) · v2 (2026-12-03): chuẩn 3 giây đầu cho Shorts (mục 6.1), model `agy` tự chọn theo gói, Codex vẽ ảnh dự phòng (mục 3)

---

## 1. Dự án con & thứ tự ưu tiên luật

Xưởng chia **3 tầng** (sơ đồ ở mục 8):

| Tầng | Chứa gì | Ai sửa |
|---|---|---|
| **Lõi** | File này, quy trình & chốt duyệt, skill, schema, công cụ, khuôn dựng, **luật tuân thủ** | Chỉ người làm xưởng (chủ kênh duyệt) |
| **Kiểu phim** (`formats/<id>/`) | Các bước, thông số kỹ thuật, luật riêng của kiểu phim | Người làm xưởng |
| **Dự án con** (`projects/<id>/`) | Hồ sơ kênh `project.json`, luật riêng `rules.md`, nhân vật, các tập, `STATUS.md` | Chủ dự án, qua `/new-project` |

**Thứ tự ưu tiên:** Lõi > Kiểu phim > Dự án (`rules.md`) > Brief từng tập. Lớp dưới **chỉ được thêm hoặc siết luật, không được nới** (vd: không dự án nào tắt được chốt duyệt hay luật chống chép lời video mẫu).

**Thông tin kênh** (tên, ngách, khán giả, giọng điệu, xưng hô, CTA, lịch đăng, giọng đọc, phong cách hình) nằm trong `projects/<id>/project.json` — schema `_workflows/schemas/project.schema.json`. Ô còn `[ĐIỀN]` thì agent **không tự bịa**: lấy từ `00_input_brief.md` của tập đang làm; brief cũng trống thì Claude hỏi chủ kênh, còn `agy` (headless, không hỏi được) chọn giả định hợp lý và ghi rõ.

**Chốt P0 — Hồ sơ dự án:** `project.json → gate` phải `approved` (chỉ chủ kênh) trước khi tạo tập đầu tiên của dự án.

**Mã tập là duy nhất trong cả xưởng** — mọi lệnh nhận mã tập và tự tìm dự án chứa nó (`node _workflows/bin/studio.mjs where <ep_id>`).

## 2. Định vị xưởng phim

Dự án là một **xưởng phim bán tự động**: AI làm bản nháp và các việc cơ học, **con người duyệt ở mọi chốt chuyển giao**. Không bước nào được tự động chạy tiếp khi chốt trước đó chưa được chủ kênh duyệt.

Xưởng hỗ trợ **2 chế độ sản xuất song song**, khai báo trong `00_input_brief.md` (`mode: A` hoặc `mode: B`):

### Chế độ A — Remodel từ video mẫu

Học **cách làm** của một video thành công, rồi kể **nội dung của mình**.

- **Được học:** cấu trúc giữ chân khán giả, nhịp cắt cảnh, kỹ thuật hook 15 giây đầu, nghệ thuật chuyển ý, bố cục chữ, tâm lý học thị giác, mật độ âm thanh. Kết quả được đóng gói thành file DNA trong `templates_dna/` để tái sử dụng.
- **Tuyệt đối cấm:**
  - Sao chép hoặc dịch lại lời thoại của video mẫu. Kịch bản không được có chuỗi **≥ 8 âm tiết liên tiếp** trùng transcript video mẫu (kiểm bằng `node _workflows/bin/studio.mjs overlap`).
  - Dùng lại footage, hình ảnh, nhạc, thumbnail, câu cửa miệng, intro đặc trưng hoặc nhận diện thương hiệu của kênh gốc.
  - Nhắc tên/ám chỉ kênh gốc theo cách khiến khán giả tưởng là cùng một kênh.
- Video remodel phải mang **giá trị mới thực chất** (dữ liệu, ví dụ, góc nhìn riêng) — YouTube không kiếm tiền với "nội dung dùng lại" thiếu giá trị bổ sung.

### Chế độ B — Sản xuất từ chủ đề/nội dung gốc

Bắt đầu từ một ý tưởng, nghiên cứu sâu (skill 02), rồi viết kịch bản. Chế độ B **có thể mượn** một file DNA có sẵn trong `templates_dna/` (khai báo `dna_ref` trong brief) để áp nhịp độ đã được kiểm chứng.

## 3. Phân vai agent

| Năng lực | Gemini — Antigravity CLI (`agy`) | Claude Code |
|---|---|---|
| Vai chính | Nhà nghiên cứu & chuyên gia đa phương thức | Điều phối pipeline, biên kịch & kỹ sư hậu kỳ |
| Nghiên cứu | Nghiên cứu sâu, kiểm chứng số liệu và nguồn (skill 02) | Đọc hồ sơ, đặt câu hỏi bổ sung |
| Video mẫu | Bóc tách DNA đa phương thức (skill 01) | Chạy script bóc tách cơ học, kiểm file DNA |
| Kịch bản | — | Biên kịch giàu cảm xúc (skill 03) |
| Storyboard | Tối ưu prompt tạo ảnh (Nano Banana 2) & video B-roll (Veo/Flow) | Đóng khung `03_storyboard.json` khớp thời lượng âm thanh (skill 04) |
| Dựng video | — | Code Python hậu kỳ, dựng bằng Remotion (skill 05) |
| Xuất bản | Gói SEO YouTube: tiêu đề, thumbnail, mô tả, tags (skill 06) | Tính chapters tự động, kiểm số liệu gói SEO |
| STATUS.md | Chỉ sửa khi chủ kênh chạy `agy` trực tiếp | Ghi mọi tác vụ mình làm **và** mọi tác vụ mình giao cho `agy` |

**Chủ kênh:** điền brief, **duyệt mọi chốt**, thu âm (hoặc chọn giọng TTS), tạo asset bằng công cụ AI theo prompt đã duyệt, upload và lên lịch.

**Chọn model cho `agy`** (tài khoản Gemini **quay về gói Pro** từ 2026-11-30 — chủ kênh báo; gói có thể đổi qua lại): từ đầu tiên của `/agy` có thể là tên họ model `hydrogen` (mức `-low|-medium|-high|-xhigh`) hoặc `flash` (mức `-low|-medium|-high`); gói Ultra có thêm `carbon`, `argon` (mức tới `-high`) và `neon` (tới `-xhigh`). Chỉ ghi tên họ thì mức là `high`. **Mặc định cho mọi tác vụ giao `agy` (kể cả skill 01, 02, 04, 06) là model mạnh nhất tài khoản đang có** — `agy_run.sh` tự chọn theo `agy models`: **Carbon (high)** khi có gói Ultra, không thì **Hydrogen (high)** — nên đổi gói không cần sửa cấu hình. Danh sách thực tế lấy từ `agy models` (gói Pro hiện còn `claude-opus-4-6-thinking`, `claude-sonnet-4-6`, `gpt-oss-120b-medium` — gọi bằng ID đầy đủ). Model không có → `agy_run.sh` báo mã 3 kèm danh sách hiện có.

**Codex (ChatGPT Plus) — công cụ vẽ ảnh dự phòng** (chủ kênh đồng ý 2026-11-30): khi `agy` không vẽ được ảnh (hết hạn mức tạo ảnh — lỗi 429, hoặc công cụ ảnh lỗi), Claude được dùng Codex CLI để vẽ ảnh B-roll **đã qua G3**, không cần hỏi lại.
- Codex chỉ là **công cụ do Claude gọi**, không phải agent thứ ba: không nhận việc trong `STATUS.md`, không viết/sửa file dự án. Luôn chạy chỉ đọc: `codex exec --skip-git-repo-check --ephemeral -s read-only -c model_reasoning_effort="low" -i <ảnh tham chiếu>… -` (prompt qua stdin).
- File chạy: `codex.exe` trong extension ChatGPT của Cursor (`%USERPROFILE%\.cursor\extensions\openai.chatgpt-*\bin\windows-x86_64\`; số phiên bản trong tên thư mục đổi khi extension cập nhật). Ảnh ra ở `%USERPROFILE%\.codex\generated_images\<phiên>\` → Claude chép vào `assets/broll/_goc/`, phóng lên khung chuẩn rồi kiểm bằng mắt như ảnh của `agy`.
- Giữ nhất quán: luôn kèm `-i` ảnh tham chiếu của dự án (dự án có nhân vật: bảng vai của tập — xem `rules.md` của dự án) và 1–2 ảnh đã duyệt cùng lớp hình; prompt nhắc khuôn nhân vật/phong cách + điều cấm (không chữ, không máu, không người thật/thương hiệu).
- Dùng hạn mức tạo ảnh của tài khoản ChatGPT Plus — ghi vào Nhật ký số ảnh đã vẽ bằng Codex (và `studio.mjs log-usage tao_anh --connection codex --units <số ảnh> --unit ảnh`). Ảnh do Codex tạo vẫn là "tự tạo bằng AI" (`asset.source_license`) và tính vào khai báo nội dung tổng hợp.

**Lớp vai trò AI** (từ 2026-12-05, quyết định D1/D7 của kế hoạch xưởng đa dự án): bảng trên là **cách gán hiện nay** của các vai trò trong `_workflows/roles.json` (14 vai trò AI, mỗi vai trò ghi khả năng bắt buộc, + 3 vai trò người). Kết nối (công cụ/model và khả năng, **không chứa khóa**) và cách gán mặc định nằm ở `studio.config.json`; dự án ghi đè trong `project.json → roles`. Xem và kiểm: `node _workflows/bin/studio.mjs roles` · đổi: `/roles`.
- Các lệnh pipeline giao việc **theo vai trò** qua `_workflows/bin/role_run.mjs`: kết nối chính hết hạn mức (mã 6) hoặc lỗi thì tự chuyển sang dự phòng; vai trò gán cho Claude → Claude tự làm. Mọi lần gọi `agy` vẫn đi qua `agy_run.sh`.
- Chỉ kết nối đủ khả năng mới gán được cho vai trò; vai trò người (duyệt, quản trị, sản xuất) chỉ gán cho người.
- **AI soát không bao giờ thay người duyệt.** Vai trò soát (`soat_kich_ban` trước G2, `kiem_ban_dung` trước G4) chỉ ghi nhận xét, nên dùng kết nối khác vai trò được soát.
- Lượt dùng ghi vào `.studio/history.jsonl` theo vai trò và nhóm hạn mức: `studio.mjs usage`.

## 4. Pipeline, file trung gian & chốt duyệt

Mọi chuyển giao giữa các agent **đi qua file trung gian định chuẩn** trong thư mục tập `projects/<dự_án>/episodes/<ep_id>/` — không truyền nội dung chỉ qua lời nhắn. Mỗi file `.md` trung gian có frontmatter chốt duyệt:

```yaml
gate: G2
gate_status: draft        # draft | review | approved | changes_requested
approved_by: null         # chỉ chủ kênh
approved_at: null         # YYYY-MM-DD
gate_notes: ""
```

`03_storyboard.json` mang cùng thông tin trong trường `gate`.

| Bước | Giai đoạn (`STATUS.md` của dự án) | Ai làm | Skill / Lệnh | File đầu ra | Chốt |
|---|---|---|---|---|---|
| — | (một lần cho mỗi dự án) | Chủ kênh + Claude | `/new-project` | `projects/<id>/project.json` | **P0** Hồ sơ dự án |
| 0 | Ý tưởng | Chủ kênh | `/new-ep` | `00_input_brief.md` | **G0** Brief |
| 1A | Ý tưởng | Claude → `agy` | skill 01 · `/analyze-sample` | `01_research_or_dna.md` + `templates_dna/dna_*.json` | **G1** DNA |
| 1B | Ý tưởng | `agy` | skill 02 · `/research` | `01_research_or_dna.md` | **G1** Nghiên cứu |
| 2 | Kịch bản | Claude | skill 03 · `/make-script` | `02_script_voice.md` | **G2** Kịch bản — bắt buộc trước khi thu âm |
| 3 | Sản xuất | Chủ kênh | — | `assets/voice/*` + `audio_timing.json` | — (kiểm kỹ thuật mục 6) |
| 4 | Sản xuất | Claude + `agy` | skill 04 · `/build-storyboard` | `03_storyboard.json` + `03_broll_prompts.md` | **G3** Storyboard — trước khi tốn credit tạo ảnh/video |
| 5 | Sản xuất | Chủ kênh | Nano Banana 2 · Veo/Flow | `assets/broll/*` | — |
| 6 | Sản xuất | Claude | skill 05 | bản render trong `renders/` | **G4** Bản dựng |
| 7 | Thumbnail & SEO | `agy` | skill 06 · `/pack-seo` | `04_youtube_seo.md` | **G5** Xuất bản |
| 8 | Lên lịch → Đã đăng | Chủ kênh | — | — | — |

**Quy tắc chốt duyệt:**

1. Chỉ **chủ kênh** được duyệt: gõ `/approve <ep_id> <G0–G5>` (P0: `/approve <project_id> P0`) hoặc tự sửa frontmatter. Agent **không bao giờ** tự đặt `gate_status: approved`. Chủ kênh duyệt bằng lời trong hội thoại → Claude ghi kèm nguyên văn vào `gate_notes`.
2. Agent làm xong một file thì đặt `gate_status: review` và đổi trạng thái tập trong `STATUS.md` của dự án sang `👀 Chờ duyệt`.
3. Lệnh của bước sau **từ chối chạy** khi chốt của bước trước chưa `approved`.
4. Sửa lại một file đã duyệt → trả về `review`, mọi bước phía sau phải duyệt lại.

### 4.1. Chế độ đơn giản — duyệt gộp & ủy quyền trước

Ứng dụng Xưởng Phim có **chế độ đơn giản** cho người dùng thường: chỉ thấy 4 bước *Ý tưởng → Kịch bản → Bản nháp → Xuất bản* (logic: `_workflows/lib/autopilot.mjs`). Mỗi nút của chủ kênh là một **quyết định duyệt gộp** nhiều chốt, kèm **ủy quyền trước** cho chặng tự động ngay sau đó:

| Nút của chủ kênh | Duyệt | Ủy quyền trước (chặng tự chạy) |
|---|---|---|
| **Tạo kênh** (sau khi xem lại hồ sơ) | P0 | — |
| **Gửi ý tưởng** | G0 (brief điền từ ý tưởng + hồ sơ kênh) | `kich_ban`: nghiên cứu (hoặc bóc DNA video mẫu) → viết kịch bản; G1 chờ duyệt gộp |
| **Duyệt kịch bản** | G1 + G2 | `ban_nhap`: giọng → storyboard → vẽ ảnh (tốn hạn mức) → bản nháp; G3 chờ duyệt gộp |
| **Xuất bản** (sau khi xem bản nháp) | G1–G3 còn lại + G4 (bản nháp mới nhất) | bản cuối + master, gói SEO, 3 ảnh bìa |
| **Chốt gói đăng** | G5 (tiêu đề + ảnh bìa đã chọn) | — |

1. Ủy quyền ghi trong `<tập>/autopilot.json` (ai, lúc nào, nội dung, chốt được phủ) — **chỉ ứng dụng ghi khi chủ kênh bấm**. Agent không sửa file này (`api_run.mjs` chặn ghi; lời giao việc của `agy_run.sh` cấm).
2. Ủy quyền trước **không phải là duyệt**: chốt được phủ vẫn ở `review`; `studio.mjs gate --require` coi chốt `review` có ủy quyền là đạt (in "Ủy quyền trước: …") để chặng chạy tiếp. Chốt chỉ thành `approved` khi chủ kênh bấm nút duyệt gộp ở bước sau. Chốt `draft`/`changes_requested` không được ủy quyền phủ.
3. Agent vẫn **không bao giờ** tự đặt `approved`. Mọi lần duyệt gộp đi qua `_workflows/lib/gates.mjs` (ghi `approved_by`, `gate_notes` nói rõ nút nào, lúc nào).
4. Yêu cầu sửa bằng lời (kịch bản / bản nháp / gói đăng) ghi vào `autopilot.json → requests`; sửa kịch bản thì G2 trả về `changes_requested` rồi agent sửa và đặt lại `review`. Luật 4 ở trên vẫn áp dụng.
5. Chạy nền ở chế độ đơn giản: agent không hỏi lại được — chỗ cần quyết thì chọn theo hồ sơ kênh và ghi rõ giả định. Mọi luật khác (mục 2, 5–7, luật kiểu phim, luật dự án) giữ nguyên.
6. Video làm dở ở chế độ chuyên gia mở bằng chế độ đơn giản: nút **Tiếp tục** = chủ kênh ủy quyền chặng đang dở (đúng nội dung bảng trên).

## 5. Quy chuẩn metadata

### Tiêu đề
- Tối đa **100 ký tự** (giới hạn YouTube); nên giữ **≤ 60 ký tự** để không bị cắt trên di động.
- Từ khóa chính đặt ở nửa đầu tiêu đề.
- Không clickbait sai sự thật — nội dung phải đúng với tiêu đề và thumbnail.

### Mô tả
- Tối đa **5.000 ký tự**.
- 2 dòng đầu (~150 ký tự) phải tóm được giá trị video và chứa từ khóa chính — đây là phần hiển thị trước "Xem thêm".
- **Chapters:** mốc đầu tiên là `00:00`, ít nhất **3 mốc**, mỗi chương dài **≥ 10 giây**. Mốc giờ lấy từ `03_storyboard.json` (`studio.mjs chapters`), không ước lượng tay.
- **Hashtag:** 3 hashtag đầu tiên sẽ hiển thị cạnh tiêu đề; quá 60 hashtag thì YouTube bỏ qua toàn bộ.

### Tags
- Tổng cộng **≤ 500 ký tự**. Ưu tiên từ khóa chính + biến thể chính tả/không dấu.

### Thumbnail
- Kích thước: video dài **1280×720** (16:9), chiều rộng tối thiểu 640 px; **Shorts 1080×1920 (9:16, khổ dọc)** — kệ Shorts trên kênh cắt ảnh bìa thành ô dọc (~2:3, cắt giữa), ảnh 16:9 chỉ còn một dải giữa (lỗi ep10, ep13 — chủ kênh phát hiện và yêu cầu sửa 2026-12-07). Chữ và chủ thể của ảnh bìa Shorts nằm trong khoảng 10–90% chiều cao, chữ ở phần trên, căn giữa. Dung lượng **≤ 2 MB**, định dạng JPG/PNG. Dựng: `node scripts/render.mjs <ep_id> --thumbs` (tự chọn khổ theo khung video).
- Chữ trên thumbnail **≤ 5 từ**, đọc được ở kích thước nhỏ trên điện thoại.
- Chữ tiếng Việt thêm bằng phần mềm thiết kế, không để AI tạo ảnh vẽ chữ (dễ sai dấu).

## 6. Quy chuẩn kỹ thuật

Bảng dưới là chuẩn nền tảng chung. Thông số cụ thể (khổ, thời lượng, các bước và chốt) và luật riêng của từng kiểu phim nằm ở `formats/<format_id>/format.json` + `rules.md`; tập ghi kiểu phim ở `format_id` trong brief (brief cũ chỉ có `format`: `short` = `short_giai_thich`, `long` = `video_dai`).

| | Video dài | Shorts |
|---|---|---|
| Tỉ lệ | 16:9 | 9:16 (dọc) |
| Độ phân giải | 1920×1080 trở lên | 1080×1920 |
| Tốc độ khung hình | **30 fps** | **30 fps** |
| Thời lượng | [ĐIỀN mục tiêu] · khi trống: `target_duration_sec` trong brief | Tối đa 3 phút |
| Âm lượng | ~ -14 LUFS (mức YouTube chuẩn hóa) | ~ -14 LUFS |

- **Khung hình là đơn vị gốc của timeline.** Trong `03_storyboard.json`, `start_frame`/`duration_frames` là số nguyên và có thẩm quyền; `start_sec`/`duration_sec` chỉ để người đọc (= khung ÷ 30, làm tròn 3 chữ số).
- Các cảnh phủ kín timeline: không hở, không chồng; tổng khung = `audio.total_frames`. Bản dựng cuối chỉ được làm từ storyboard có `timing_source: measured` (đo từ file thu âm thật).
- Schema: `_workflows/schemas/`. Kiểm tra mọi file JSON bằng `node _workflows/bin/studio.mjs validate <file>` trước khi bàn giao.

### 6.1. Ba giây đầu của Shorts tạo mới → `formats/short_giai_thich/rules.md` mục 1

Đã chuyển nguyên văn sang luật của kiểu phim Short ngày 2026-12-05 (quyết định D5 của kế hoạch xưởng đa dự án, chủ kênh duyệt). Mọi chỗ trước đây dẫn "mục 6.1" nay đọc ở file đó.

### 6.2. Đối chiếu số liệu sau đăng

Áp dụng cho mọi dự án và kiểu phim (trước đây là đoạn "Sau đăng" của mục 6.1). Đối chiếu các video ở cùng tuổi, ưu tiên mốc 24 giờ / 48 giờ / 7 ngày khi có dữ liệu; ghi riêng nguồn Studio/API, giờ chụp và ngày Analytics đã xử lý tới. Đọc cùng **Ở lại xem + thời lượng/tỷ lệ xem trung bình + đường giữ chân**, không lấy tổng giờ xem chia lượt xem để kết luận phần thân tốt. Không coi tỷ lệ lượt xem có tương tác/tổng lượt xem là "Ở lại xem", không khẳng định ngưỡng 60–65% hay trần 1.000–1.500 lượt là quy luật. Dùng các tập mới để kiểm giả thuyết mở đầu rồi điều chỉnh theo bằng chứng.

## 7. Tuân thủ

- Chỉ dùng nhạc, hình ảnh, footage có giấy phép hoặc tự sản xuất; ghi nguồn trong mô tả khi giấy phép yêu cầu. Giấy phép ghi trong `asset.source_license` của storyboard.
- Tuân thủ Nguyên tắc cộng đồng của YouTube.
- Nội dung chân thực được tạo/chỉnh sửa bằng AI (giọng, khuôn mặt, cảnh quay giả lập người thật/sự kiện thật) phải bật **khai báo "nội dung bị thay đổi hoặc tổng hợp"** khi upload.
- Không tạo hình/giọng giống người thật có thể nhận diện, nhân vật/thương hiệu có bản quyền trong prompt AI.
- Khai báo đúng trạng thái "Dành cho trẻ em".
- Chế độ A: tuân thủ các điều cấm ở mục 2. Video mẫu tải về chỉ để phân tích, nằm trong `raw_ref/` (không commit) và xóa khi tập đã đăng.
- Mọi số liệu trong kịch bản phải truy được về một dòng trong bảng số liệu của `01_research_or_dna.md`.

> Các giới hạn ở mục 5–6 có thể thay đổi theo chính sách YouTube — kiểm tra lại YouTube Help khi nghi ngờ và cập nhật file này.

## 8. Quy ước file & thư mục

```
STUDIO_RULES.md  luật lõi (file này) · STATUS.md  bảng xưởng: việc chung + bảng các dự án + nhật ký chung
studio.config.json  kết nối AI (không chứa khóa) + cách gán vai trò mặc định của xưởng
_workflows/                         ── LÕI ──
  skills/        6 master prompt (SOP) cho từng công đoạn
  schemas/       JSON Schema: storyboard, DNA, audio_timing, project, format
  roles.json     danh mục vai trò AI/người + khả năng bắt buộc
  bin/           studio.mjs (kiểm tra/xuất/dự án/vai trò), role_run.mjs (giao việc theo vai trò), agy_run.sh (gọi agy), api_run.mjs (gọi API chính thức), job_run.mjs (việc nền của ứng dụng), setup.mjs (kiểm máy), build_release.mjs (đóng gói), dashboard.mjs (mở ứng dụng)
  app/           ứng dụng Xưởng Phim chạy trên máy (server.mjs + public/) — mở bằng Xuong-Phim.cmd, hướng dẫn: HUONG_DAN.md
  lib/           paths.mjs — nguồn sự thật về đường dẫn (bản Python: pipelines/studio_paths.py) · roles.mjs — phân giải vai trò → kết nối · gates.mjs (chốt duyệt) · vault.mjs (kho khóa) · connectors.mjs (API chính thức) · tools.mjs · schema.mjs
  templates/     episode/ (khuôn tập) · project/ (khuôn dự án, có HƯỚNG DẪN · GỢI Ý · VÍ DỤ) — không sửa khi làm tập/dự án
  plans/         kế hoạch thay đổi xưởng
templates_dna/   thư viện DNA nhịp độ & bố cục dùng chung mọi dự án
pipelines/       công cụ Python: bóc băng, cắt cảnh, đồng bộ âm thanh, TTS, số liệu YouTube
studio_remotion/ dựng video bằng React/Remotion — theme dựng theo dự án: src/lib/themes.json
formats/<id>/    ── KIỂU PHIM ── format.json (thông số, các bước) · rules.md (luật riêng của kiểu phim)
projects/<id>/                      ── DỰ ÁN CON (một kênh) ──
  project.json   hồ sơ kênh (chốt P0) · rules.md  luật riêng · STATUS.md  tiến độ các tập
  characters/    kinh thánh nhân vật + ảnh tham chiếu · research/  khảo sát riêng của kênh
  episodes/<ep_id>/  00_input_brief.md → 01_research_or_dna.md → 02_script_voice.md
                 → 03_storyboard.json (+ audio_timing.json, 03_broll_prompts.md)
                 → 04_youtube_seo.md → 05_metrics.md (số liệu sau đăng)
                 assets/ raw_ref/ renders/   (media — không commit)
.studio/         trạng thái chạy (không commit): current_project, running/, jobs/ (việc nền của ứng dụng), history.jsonl, analytics/<dự án>/
.secrets/        khóa đăng nhập + kho khóa API vault.json mã hóa DPAPI (không commit, agent không mở)
```

- **Mã dự án:** chữ thường, không dấu, gạch dưới (vd `kenh_lich_su`, `vu_tru_bao_la`). Tạo bằng `/new-project`.
- **Mã tập (`ep_id`):** `epNN_ten_khong_dau` — chữ thường, số, gạch dưới (vd: `ep10_tran_thu_do`). **Duy nhất trong cả xưởng**; mỗi dự án tự đánh số. Tạo bằng `/new-ep`.
- Các file khác do người đặt tên: `YYYY-MM-DD_ten-khong-dau`.
- File DNA: `templates_dna/dna_<ngach>_<mo-ta-ngan>.json`, chữ thường, gạch dưới.
- Không lưu mật khẩu, API key, token trong repo.
- **Vệ sinh ngữ cảnh:** agent không mở file media/binary (`*.mp4`, `*.wav`, …), `node_modules/`, `.venv/`. Làm việc qua bản tóm tắt dạng văn bản/JSON. Ngoại lệ duy nhất: skill 01 được xem video mẫu/keyframe để phân tích đa phương thức.

## 9. Quy tắc phối hợp giữa các agent

Dự án có hai agent: **Claude Code** (điều phối) và **Antigravity CLI (`agy`)**.

1. **`STATUS.md` là bảng điều phối, có hai cấp.** `STATUS.md` ở gốc = việc chung của xưởng + bảng các dự án + nhật ký chung; `projects/<id>/STATUS.md` = mỗi tập của dự án một dòng (tạo bằng `/new-ep`), cột *Giai đoạn* và *Phụ trách* đổi theo bước đang làm. Trước khi làm, đọc `STATUS.md` của xưởng **và** của dự án liên quan; khi nhận việc, ghi tên mình vào *Phụ trách* và đổi trạng thái sang `🔄 Đang làm`. Mã việc `T-xxx` đánh số liên tục trên toàn xưởng.
2. **Không sửa việc của agent khác.** Không chỉnh file đang thuộc một tác vụ `🔄 Đang làm` của agent kia.
3. **Ai làm thì người đó cập nhật.** Xong việc: cập nhật dòng của mình trong bảng và thêm một dòng vào *Nhật ký* (mới nhất ở trên). **Ngoại lệ:** việc Claude giao cho `agy` (qua `/agy` hoặc lệnh pipeline) do Claude cập nhật `STATUS.md` trước khi giao và sau khi kiểm kết quả; prompt giao việc có dòng `[ĐIỀU PHỐI]` và `agy` không sửa `STATUS.md` trong tác vụ đó.
4. **Giao việc qua CLI:** Claude gọi `agy` bằng `/agy [model] <yêu cầu>` hoặc qua các lệnh pipeline (giao theo vai trò bằng `_workflows/bin/role_run.mjs`, mục 3); mọi lần gọi `agy` đều đi qua `_workflows/bin/agy_run.sh` (chế độ headless `agy -p`). Khi chạy headless, `agy` không hỏi lại được — nếu thiếu thông tin, nêu rõ giả định trong kết quả.
5. **Kết quả phải kiểm chứng được:** khi kết thúc tác vụ, liệt kê các file đã tạo/sửa và những gì còn dang dở. Claude kiểm file `agy` tạo ra (tồn tại, đúng schema, đúng skill) trước khi báo chủ kênh.
6. **Chốt duyệt là của chủ kênh** (mục 4). Không agent nào tự duyệt hay bỏ qua chốt.
7. **Không tự ý sửa `STUDIO_RULES.md`, `formats/*/rules.md` hay `rules.md` của dự án** — đề xuất thay đổi trong *Nhật ký* của `STATUS.md` để chủ kênh duyệt.
