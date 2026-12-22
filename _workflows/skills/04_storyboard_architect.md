# Skill 04 — Kiến trúc sư Storyboard (Storyboard Architect)

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

| | |
|---|---|
| **Người thực thi** | Claude Code (khung + timeline + prompt nháp) · Gemini qua `agy` (tối ưu prompt tạo ảnh/video) |
| **Gọi bởi** | `/build-storyboard <ep_id> [--no-agy] [model]` |
| **Đầu ra** | `03_storyboard.json` (+ `audio_timing.json`, `03_prompt_patch.json`, `03_broll_prompts.md`) |
| **Chốt sau đó** | **G3 — duyệt trước khi tốn credit tạo ảnh/video** |

## Mục tiêu

Biến kịch bản đã duyệt + mốc thời gian âm thanh thành một timeline **khớp từng khung hình ở 30 fps**: mỗi cảnh biết mình bắt đầu ở khung nào, dài bao nhiêu, dùng template gì, hiện chữ gì, cần ảnh/video gì (kèm prompt sẵn sàng dán vào Nano Banana 2 / Veo / Flow), chuyển động camera và SFX ra sao.

**Nguyên tắc vàng:** khung hình do **máy** tính (`studio.mjs scaffold-storyboard` / `retime`), con người và AI chỉ quyết định **chia cảnh và nội dung**. Không tự cộng trừ khung bằng tay.

---

## Bước 0 — Kiểm tra đầu vào (dừng nếu không đạt)

| # | Kiểm tra | Không đạt thì |
|---|---|---|
| 0.1 | `studio.mjs gate <ep_id> --require G2` thoát mã 0 | Dừng — kịch bản chưa duyệt |
| 0.2 | Có `audio_timing.json` (xem Bước 1) và khối thoại khớp 1–1 với kịch bản | `scaffold-storyboard` sẽ báo lệch → đo/ước lượng lại |
| 0.3 | `03_storyboard.json` hiện tại: là file mẫu (`[VÍ DỤ]`) → dựng mới; đã có nội dung thật → hỏi chủ kênh dựng lại (`--force`) hay chỉ cập nhật timing (`retime`) | — |
| 0.4 | Đọc brief: `format`, `style_anchor`, `dna_ref`; đọc DNA nếu có | Thiếu `style_anchor` → tự đề xuất 1 chuỗi, ghi rõ là giả định |

## Bước 1 — Nguồn thời gian (ưu tiên từ trên xuống)

| Ưu tiên | Nguồn | `timing_source` |
|---|---|---|
| 1 | `audio_timing.json` có sẵn với `source: measured` | measured |
| 2 | `uv run pipelines/audio_sync.py --ep <ep_id>` (khi script tồn tại + có file giọng) | measured |
| 3 | File theo khối `assets/voice/B01.wav…` + `ffprobe` có sẵn → Claude tự đo độ dài từng file, nối liên tiếp với khoảng nghỉ 0,2 s, ghi `audio_timing.json` (`method: per_block_files+ffprobe`) | measured |
| 4 | `node _workflows/bin/studio.mjs estimate-timing <ep_id>` | estimated |

Timing **ước lượng** dùng được để lên kế hoạch và tạo asset, **không** dùng để render bản cuối. Sau khi thu âm: đo lại → `studio.mjs retime` (giữ nguyên các cảnh, chỉ khớp lại khung).

**Shorts tạo mới — kiểm hook trước khi tạo asset:** đọc kế hoạch 0–3 s trong file 02 và mục 1 [luật kiểu phim Short](../../formats/short_giai_thich/rules.md). Đối chiếu cụm gây tò mò với `audio_timing.json`: có `words[]` thì lấy khung bắt đầu từ đầu tiên và kết thúc từ cuối của cụm; không lấy độ dài toàn B01 thay cho cụm. Ghi cụm, mốc bắt đầu/kết thúc, nguồn và độ chính xác vào `gate.notes` storyboard. Chỉ có timing từng khối thì ghi khoảng ước lượng, chưa coi là đã đo từng từ; kiểm lại bằng nghe giọng trước khi giao bản cuối. Nếu ý gây tò mò chưa nghe trọn trong 3 s, sửa lời/thu lại theo quy trình G2 thay vì tăng tốc đọc hoặc chỉ đổi zoom.

## Bước 2 — Dựng khung

```bash
node _workflows/bin/studio.mjs scaffold-storyboard <ep_id> --outro-sec <N>
```

- Mỗi khối thoại thành 1 cảnh, khung đã khớp âm thanh; khoảng lặng giữa các khối được nhập vào cảnh đứng trước.
- `--outro-sec`: số giây kéo dài sau giọng đọc cho màn hình kết thúc (tổng cảnh outro nên 5–20 s). Mặc định 0.
- Cột Gợi ý hình ảnh của kịch bản nằm sẵn trong `notes` của từng cảnh.

## Bước 3 — Chia cảnh (nhịp hình)

Tách mỗi khối thành 1–4 cảnh theo **ranh giới cụm từ/câu** trong `voice_text`. Độ dài cảnh mục tiêu:

| Đoạn | Video dài | Shorts |
|---|---|---|
| Hook (0–15 s) | 1,5–3 s | 0,8–2 s |
| Thân bài | 3–6 s | 1,5–3 s |
| Cảnh giải thích/số liệu cần đọc | 4–7 s | 2–4 s |
| Outro | 5–20 s | 2–4 s |

Có DNA → dùng `pacing.hook_cuts_per_min`, `pacing.by_segment` thay bảng trên.

**Cách tách an toàn (không tự tính khung):**
1. Chép cảnh gốc thành N cảnh liên tiếp, **giữ nguyên `script_ref`**.
2. Chia `voice_text` theo cụm từ cho từng cảnh con.
3. Đặt `duration_frames` cho các cảnh con **trừ cảnh cuối** ≈ `(số âm tiết của cảnh / tổng âm tiết khối) × độ dài khối` — chỉ cần gần đúng.
4. `scene_id` tạm tùy ý (vd `S004a`); `asset.file` đặt theo mã tạm.
5. Chạy `node _workflows/bin/studio.mjs retime <thư_mục_tập>/03_storyboard.json` — máy dồn phần chênh vào cảnh cuối của khối, đánh số lại `S001…`, đổi tên file asset tương ứng.

Gộp: hai khối rất ngắn có thể dùng chung một cảnh — **xóa cảnh của khối sau**, máy tự nhập thời lượng vào cảnh trước.

## Bước 4 — Chọn `template_type` cho từng cảnh

| Nội dung lời đọc | Template |
|---|---|
| Câu hook đầu video | Shorts tạo mới: ưu tiên `broll_fullscreen` + phụ đề khi mở bằng hành động; dùng `hook_title` khi cần headline ngắn (luật Short mục 1). Video dài: `hook_title` |
| Mô tả, cảm xúc, bối cảnh — cần hình minh họa | `broll_fullscreen` |
| Một ý then chốt cần khắc sâu bằng chữ | `talking_point` |
| Con số / thống kê (có `[F#]`) | `stat_callout` (bắt buộc ghi nguồn trong props) |
| Trích lời người khác / chuyên gia | `quote_card` |
| So sánh A với B | `split_compare` |
| Liệt kê 3–5 mục | `list_reveal` |
| Mốc thời gian, diễn biến | `timeline` |
| Thao tác phần mềm, web | `screen_demo` |
| Bắt đầu chương mới | `chapter_card` (1–2 s, trước cảnh đầu của chương; video dài: nằm trong khoảng lặng do `audio_sync.py --chapter-gap` tạo, không đè lời đọc — skill 05) |
| Cảnh cuối, màn hình kết thúc | `outro_cta` |
| Phim hoạt hình (`format_id: phim_hoat_hinh`), **hoặc** dự án có luật nhân vật tách lớp trên nền vẽ riêng (`rules.md` của dự án — kiểu phim nào cũng vậy, kể cả Short): nhân vật nói thoại, đi/chạy, lớn lên, vung vũ khí | `anim_scene` — 1 ảnh nền **không nhân vật** + nhân vật tách lớp (`assets/cast/`, vẽ trên nền magenta `#FF00FF` rồi tách bằng `pipelines/cutout.py`); mỗi lớp ghi `role` đúng tên vai để nhún khi nói; chuyển động bằng `path`/`scale`/`rotate` (skill 05). Dự án có **thư viện tư thế dùng chung** (kinh thánh nhân vật, mục ảnh tham chiếu) → lớp nhân vật cố định lấy từ thư viện (chép vào `assets/cast/` của tập, giữ tên file), chỉ viết prompt tờ tư thế cho nhân vật/tư thế mới của tập. Cảnh đông người/toàn cảnh vẫn dùng `broll_fullscreen`; cảnh then chốt cần chuyển động thật dùng clip Veo (`ai_video`, `assets/broll/Vxx.mp4`) |
| Diễn biến trận đánh, đường tiến quân, vây/chặn (lịch sử, quân sự) | `battle_map` — cần 1 ảnh bản đồ nền không mũi tên/không chữ (prompt: "bird’s-eye folk-print map… absolutely no arrows, no text") đặt vị trí các mốc địa lý theo % khung; vẽ xong thì đo tọa độ trên ảnh rồi điền `arrows`/`marks`/`places` (skill 05) |

- Giữ tỉ lệ gần `template_type_mix` của DNA (nếu có).
- **Không** để một template lặp > 3 cảnh liên tiếp — chèn pattern interrupt.
- `template_props`: điền đúng bảng props trong skill 05.
- Shorts mới: tỷ lệ template của DNA không buộc cảnh đầu dùng `hook_title`. Nếu dùng `broll_fullscreen` + phụ đề, đặt `on_screen_text: null` và không thêm `caption` lặp lời; nếu dùng caption riêng thì đặt `subtitles: false`. Nếu dùng `hook_title`, headline ngắn, `kicker` tùy chọn. Chốt bố cục 0–3 s theo luật Short mục 1 trước khi gửi prompt tạo ảnh.

## Bước 5 — Chữ, camera, chuyển cảnh, SFX

- **`on_screen_text`:** từ cột Chữ trên màn hình, ≤ 7 từ; `null` nếu không có. Chữ luôn do Remotion vẽ — **không** để AI vẽ chữ vào ảnh. Kênh không nói tiếng Việt (brief `language`): chữ trên hình, `caption`, `title`, nhãn bản đồ… viết bằng ngôn ngữ của kênh, lấy từ cột Chữ trên màn hình (không lấy phần "· Chữ:" của cột `Dịch tiếng Việt`).
- **`camera_motion`:** ảnh tĩnh **luôn có chuyển động** (`slow_zoom_in/out`, `ken_burns`, `pan_*`, `parallax`); đổi hướng xen kẽ giữa các cảnh liền nhau; `punch_in` cho từ khóa nhấn mạnh; video AI thường `static` (chuyển động đã có trong clip).
- **`transition_in`:** mặc định `cut` (≥ 80% số cảnh). Chuyển cảnh đặc biệt chỉ ở ranh giới chương hoặc khoảnh khắc cảm xúc; tối đa 1 chuyển cảnh không-cut trong 5 cảnh liền.
- **`sfx_cue`:** `whoosh_*` cho chuyển cảnh không-cut, `pop_*` khi chữ/số hiện ra, `riser_*` trước tiết lộ, `impact_*` cho hook. `gain_db` ≤ -6 (dưới giọng đọc). Mật độ theo `audio.sfx_density` của DNA; mặc định ≤ 1 SFX / 10 giây ở thân bài.

## Bước 6 — Asset & prompt nháp

**Chọn `asset.kind`:**
- `ai_image` + camera_motion: mặc định (rẻ, nhanh).
- `ai_video` (Veo/Flow): chỉ khi **chuyển động là nội dung** (nước chảy, người đi, máy chạy) — tốn credit; mỗi clip ≤ 8 s.
  - Clip do chủ kênh tạo (kiểu phim `phim_hoat_hinh`): `visual_asset_prompt` = prompt **chuyển động**; ghi thêm `template_props.still_file` (`assets/broll/Vxx_start.png`) + `still_prompt` = ảnh khung đầu Claude vẽ sau G3. Chưa có clip thì bản dựng dùng ảnh khung đầu (skill 05).
- Prompt các tờ tư thế nhân vật tách lớp (mọi tập dùng `anim_scene`) viết ở `03_cast_prompts.md`, nộp cùng chốt G3: mỗi tờ ghi tên ảnh gốc, số tư thế (`cutout.py --split --parts N`) và tên file `assets/cast/*.png` từng tư thế theo thứ tự trái → phải. Lớp lấy từ thư viện tư thế của dự án ghi đường dẫn nguồn, không viết prompt.
- `screen_capture` / `own_footage`: thao tác thật, sản phẩm thật — prompt là mô tả cần quay gì.
- `stock`: cần ảnh/clip thực tế không nên giả lập — prompt là từ khóa tìm kiếm; bắt buộc ghi `source_license` trước render.
- `text_only`: template chữ/đồ họa thuần (`stat_callout`, `list_reveal`…), `visual_asset_prompt: null`.
- **Tái sử dụng:** cảnh cùng bối cảnh dùng chung một `asset.file` (đổi `camera_motion` để khác nhau) — tiết kiệm credit.

**Công thức prompt (tiếng Anh, 1 đoạn):**
`[Chủ thể] + [Hành động] + [Bối cảnh] + [Cỡ cảnh/bố cục] + [Ánh sáng] + [Phong cách = style_anchor] + [Bảng màu] + [Ống kính] + (video: [Chuyển động camera đơn lẻ, liên tục]) + "no text, no watermark, no logo"`

- Bố cục chừa **khoảng trống** ở vùng sẽ đặt chữ (vd "subject on the right third, negative space on the left").
- Tỉ lệ khung `asset.aspect_ratio` khớp `format` (16:9 / 9:16).
- `negative_prompt`: text, watermark, logo, extra fingers, distorted faces, + điều cần tránh riêng.
- **Cấm:** người thật nhận diện được, người nổi tiếng, nhân vật/thương hiệu có bản quyền, logo thật. Cảnh giả lập sự kiện/người thật trông như thật → ghi `notes: "AI realistic — cần khai báo nội dung tổng hợp"`.

## Bước 7 — Kiểm & khớp

```bash
node _workflows/bin/studio.mjs retime    <thư_mục_tập>/03_storyboard.json
node _workflows/bin/studio.mjs validate  <thư_mục_tập>/03_storyboard.json
```

Sửa tới khi **ĐẠT** (0 lỗi ✗). Xem kỹ từng cảnh báo ⚠ — giữ lại cảnh báo nào thì phải có lý do.

## Bước 8 — Tối ưu prompt bằng Gemini (bỏ qua nếu `--no-agy`)

Claude giao cho `agy` (qua `agy_run.sh`) với yêu cầu:
- Đọc `03_storyboard.json`, brief (`style_anchor`), DNA (nếu có), mục 7 `STUDIO_RULES.md`.
- Với mỗi cảnh có asset AI: viết lại `visual_asset_prompt` tối ưu cho đúng công cụ (Nano Banana 2: chi tiết bố cục, ánh sáng, chất liệu, nhất quán phong cách giữa các cảnh; Veo/Flow: một chuyển động camera liên tục, mô tả diễn biến theo thời gian, ≤ 8 s), `negative_prompt`, và có thể đổi `generator`.
- **Chỉ ghi** file `<thư_mục_tập>/03_prompt_patch.json`:
  ```json
  { "episode_id": "<ep_id>", "scenes": { "S001": { "visual_asset_prompt": "…", "negative_prompt": "…", "generator": "nano_banana_2" } } }
  ```
- **Không** sửa `03_storyboard.json`.

Sau đó Claude gộp — máy từ chối mọi trường ngoài 3 trường được phép:

```bash
node _workflows/bin/studio.mjs merge-prompts <thư_mục_tập>/03_storyboard.json <thư_mục_tập>/03_prompt_patch.json
```

## Bước 9 — Xuất danh sách prompt & bàn giao

```bash
node _workflows/bin/studio.mjs export-prompts <thư_mục_tập>/03_storyboard.json
```

→ `03_broll_prompts.md` (gom theo file asset, sẵn sàng copy). Đặt `gate.status: "review"`, `gate.notes` tóm tắt quyết định chính.

## Tự kiểm đầu ra

- [ ] `validate` ĐẠT; tổng khung = `audio.total_frames`; `timing_source` đúng sự thật
- [ ] Hook (15 s đầu) đúng nhịp mục tiêu; không cảnh thân bài nào > 12 s trừ khi có lý do
- [ ] Shorts mới: kế hoạch 0–3 s đúng một lời hứa; mốc cụm gây tò mò được ghi trong `gate.notes` với nguồn/độ chính xác; bố cục ít chữ, không chồng headline và phụ đề
- [ ] Không template lặp > 3 cảnh liền; chuyển cảnh không-cut ≤ 20%
- [ ] Mọi ảnh tĩnh > 2 s có `camera_motion` ≠ `static`
- [ ] Mọi cảnh `stat_callout` có số liệu + nguồn khớp `[F#]`
- [ ] Prompt không chứa người thật/thương hiệu/chữ; tỉ lệ khung đúng `format`
- [ ] Số asset cần tạo (theo `export-prompts`) hợp lý với ngân sách — báo con số cho chủ kênh
- [ ] Không còn `[VÍ DỤ]`; `gate.status: "review"`

Báo chủ kênh: số cảnh, độ dài cảnh trung bình, số asset theo loại (ảnh/video/stock/quay màn hình), cảnh nào cần khai báo nội dung AI, nhắc **duyệt G3 trước khi tạo asset** (`/approve <ep_id> G3`).
