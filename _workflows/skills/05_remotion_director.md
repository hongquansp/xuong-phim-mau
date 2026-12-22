# Skill 05 — Đạo diễn Remotion (Remotion Director)

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

| | |
|---|---|
| **Người thực thi** | Claude Code |
| **Gọi bởi** | `/render <ep_id> [--final]` (sau G3 + asset đã tạo; bản nháp chạy được sớm hơn để xem trước) |
| **Đầu vào** | `03_storyboard.json` (G3 đã duyệt, `timing_source: measured` cho bản cuối), `audio_timing.json`, `assets/` |
| **Đầu ra** | Component trong `studio_remotion/src/`, bản render `<thư_mục_tập>/renders/<ep_id>_v<N>.mp4` |
| **Chốt sau đó** | G4 — chủ kênh duyệt bản dựng |

## Mục tiêu

Dựng video **hoàn toàn bằng code, từ storyboard**: mỗi `template_type` là một React component chuyển động mượt, mọi thứ tính theo số khung hình nên render lại lúc nào cũng ra đúng một kết quả, và timeline luôn khớp giọng đọc tới từng khung.

---

## Bước 0 — Kiểm tra đầu vào

| # | Kiểm tra | Không đạt thì |
|---|---|---|
| 0.1 | `studio.mjs gate <ep_id> --require G3` thoát mã 0 | Dừng |
| 0.2 | `studio.mjs validate …/03_storyboard.json` ĐẠT | Dừng, sửa storyboard (skill 04) |
| 0.3 | `timing_source: measured` | `estimated` → chỉ được render **bản nháp** (gắn chữ "NHÁP – TIMING ƯỚC LƯỢNG" ở góc) |
| 0.4 | Mọi `asset.file` tồn tại trên đĩa, `asset.status` ∈ {generated, approved} | Thiếu → cảnh đó hiện `<Placeholder>`; **bản cuối phải 0 placeholder** |
| 0.5 | Có `assets/voice/voice_full.wav` (hoặc file trong `audio.voice_file`) | Dừng với bản cuối |

## Bước 1 — Kiến trúc dự án (bắt buộc theo đúng cấu trúc)

```
studio_remotion/src/
  index.ts            registerRoot(Root)
  Root.tsx            <Composition id="Episode" component={Episode} fps={30}
                        schema={storyboardSchema} calculateMetadata={…} />
                      + 1 composition demo cho mỗi template: "T-HookTitle", "T-StatCallout"… (props mẫu)
  Episode.tsx         storyboard → <Sequence> mỗi cảnh + track giọng, nhạc, SFX
  lib/storyboard.ts   zod schema — bản sao 1-1 của _workflows/schemas/storyboard.schema.json
  lib/theme.ts        màu, font, cỡ chữ, safe-area theo format; applyTheme(tên) — Episode gọi trước khi dựng cảnh
  lib/themes.json     bộ theme của xưởng ("default" = theme gốc, không sửa)
  lib/motion.ts       cameraTransform(motion, frame, duration), transitionIn(type, frame)
  lib/assets.ts       assetUrl(ep_id, file) → staticFile(`ep/${ep_id}/${file bỏ "assets/"}`)
  templates/<Tên>.tsx một file cho mỗi template_type (bảng Bước 2)
  components/         KineticText, KenBurnsMedia, SafeArea, Placeholder, SourceLine, DraftBadge
```

- `calculateMetadata`: `durationInFrames = props.audio.total_frames`, `width/height` lấy từ storyboard.
- **Theme theo dự án:** `storyboard.theme` (scaffold chép từ `project.json → style.theme` của dự án lúc dựng khung) → không có thì theme của dự án → `default`. `render.mjs` chặn tên theme không có trong `lib/themes.json`. Thêm theme mới: thêm một mục vào `themes.json` (chỉ ghi màu khác `default`; font phải có trong `FONTS` của `theme.ts`). Không sửa `default` — mọi tập cũ dựng lại phải ra đúng như cũ.
- Storyboard truyền vào bằng `--props=../<thư_mục_tập>/03_storyboard.json`. **Không** sao chép số liệu timeline vào code.
- Asset được đồng bộ sang `public/ep/<ep_id>/` (không commit) bằng script `sync` trước khi xem/render.

## Bước 2 — Bảng ánh xạ `template_type` → Component

| template_type | Component | `template_props` | Chuyển động chuẩn |
|---|---|---|---|
| `hook_title` | `HookTitle` | `headline` (≤ 7 từ; Shorts mới ưu tiên 2–5 từ theo luật Short mục 1; `\n` = xuống dòng chủ động), `highlight_words[]`, `kicker?` (nhãn tên tùy chọn), `text_position?` (Shorts: `bottom` mặc định hoặc `top`), `sub?` | Nền: asset + camera_motion. Renderer hiện đủ headline ngay khung 0 (thu 106%→100% trong 8 khung), cỡ 104, dải tối sau vùng chữ. Shorts mới không bắt buộc dùng template này hoặc đưa cả câu thoại lên hình. Video dài giữ cách dựng riêng |
| `broll_fullscreen` | `BrollFullscreen` | `caption?`, `caption_position?` (`bottom`\|`top`\|`center`), `badge?` (nhãn cố định ở đỉnh khung, vd `TRUYỀN THUYẾT` / `SỰ THẬT` — thêm từ ep07), `badge_tone?` (`legend` vàng \| `fact` chàm), `caption_style?` + `sticker_tone?` (mục **Kiểu chữ cho Shorts**), `still_file?` + `still_prompt?` (cảnh clip Veo: ảnh khung đầu và prompt vẽ nó — thêm 2026-12-06 cho kiểu phim `phim_hoat_hinh`) | Media phủ kín (`objectFit: cover`) + camera_motion suốt cảnh; caption trượt lên 6 khung; badge hiện đủ ngay khung đầu cảnh, caption `top` xếp ngay dưới badge. Clip (`asset.file`) chưa có mà `still_file` đã có → dựng bằng ảnh khung đầu (máy `static` tự đổi thành `slow_zoom_in`); `render.mjs` không tính là thiếu và in danh sách cảnh dùng ảnh thay clip; `export-prompts` in prompt khung đầu ngay dưới prompt clip |
| `talking_point` | `TalkingPoint` | `text` (≤ 12 từ), `emphasis[]`, `background?` (`asset`\|`solid`\|`blur`) | Hiện từng từ khớp `words[]` của audio_timing (nếu có), nếu không: so le 3 khung/từ |
| `stat_callout` | `StatCallout` | `value`, `prefix?`, `suffix?`, `decimals?`, `label`, `source` (**bắt buộc**), `fact_id`, `value_text?` | Đếm 0→value trong 24–36 khung, `Easing.out(Easing.cubic)`; nhãn hiện sau 6 khung; dòng nguồn nhỏ ở đáy. `value_text` (vd khoảng "300–500"): hiện nguyên chuỗi, không đếm, chữ tự thu cho vừa một dòng — dùng khi số là một khoảng (đếm 0→500 kèm prefix "300–" sẽ hiện sai "300–175") |
| `quote_card` | `QuoteCard` | `quote`, `author`, `role?`, `source` | Dấu ngoặc vẽ ra, câu trích hiện theo dòng, tác giả hiện sau cùng |
| `split_compare` | `SplitCompare` | `left{title, items[], asset?}`, `right{…}`, `verdict?` | Hai panel trượt vào từ hai bên 10 khung, từng dòng so le 6 khung, kết luận "pop" cuối cảnh |
| `list_reveal` | `ListReveal` | `title?`, `items[]` (3–5), `numbered`, `reveal_frames?[]`, `max_width?` (mặc định `"85%"`; `"100%"` để mỗi mục nằm một dòng) | Mỗi mục hiện đúng `reveal_frames[i]` (khớp lúc đọc) hoặc chia đều |
| `timeline` | `Timeline` | `events[{date, label}]`, `highlight_index?` | Đường kẻ chạy theo tiến độ, mốc "pop" khi đường chạm tới |
| `screen_demo` | `ScreenDemo` | `focus[{at_frame, x, y, w, h}]` (tỉ lệ 0–1), `cursor?` | Zoom tới vùng focus bằng `spring`, làm tối vùng ngoài 40% |
| `chapter_card` | `ChapterCard` | `number`, `title`, `wipe_out` (mặc định true) | Wipe vào/ra, tổng 30–60 khung. Video dài: đặt thẻ vào khoảng lặng trước chương (`audio_sync.py --chapter-gap 1.8`), thẻ vào bằng `crossfade` (cảnh trước nằm dưới khi quét vào), `wipe_out: false` + cảnh đầu chương vào bằng `crossfade` — không lộ nền trống, không đè/cắt giữa câu đầu chương (lỗi AI kiểm ep18 draft_v2) |
| `outro_cta` | `OutroCta` | `cta_text`, `next_video_hint`, `end_screen_layout` (`video_left_subscribe_right`\|`two_videos`\|`video_center`) | Nền chuyển động nhẹ; **để trống** đúng vùng đặt phần tử màn hình kết thúc của YouTube |
| `battle_map` | `BattleMap` | `arrows[]` {`side`: `ta`|`dich`, `pts`: [[x,y],…] (0–1, ≥ 2 điểm, nối mượt), `from?`, `dur?`, `width?`, `label?`, `label_at?`} · `marks[]` {`kind`: `clash` (dấu giao tranh) | `siege` (vòng vây, `r`) | `block` (vạch chặn, `angle`), `at`, `from?`, `label?`} · `places[]` {`text`, `at`, `from?`} · `legend_ta?`, `legend_dich?`, `legend_pos?` (`tl`|`tr`|`bl`|`br`), `title?`, `note?` (mặc định "Sơ đồ minh họa, không theo tỉ lệ") — thêm từ ep09 theo đề xuất của chủ kênh · `safe_top?` (tỉ lệ chiều cao — mép trên của tiêu đề và chú giải góc trên; **Shorts mới đặt 0,09** để tránh dải giao diện 8% trên; không đặt = như cũ — thêm 2026-12-07) | Sơ đồ trận đánh kiểu sách giáo khoa trên ảnh bản đồ nền (asset vẽ **không mũi tên, không chữ**): mũi tên tiến quân vẽ dần theo `from`/`dur` (quân ta **đỏ**, quân địch **xanh**), dấu giao tranh "pop", vòng vây vẽ vòng, địa danh do Remotion vẽ; nền zoom nhẹ 1→1,035 (bỏ qua `camera_motion`). Có phụ đề — đặt `subtitle_y` ≈ 0,93 và giữ nhãn khỏi dải đó. Tọa độ đo trên chính ảnh bản đồ; builder có thể đổi từ khóa lời đọc thành `from` |
| `rubik_cube` | `RubikCube` | `setup` (chuỗi nước áp từ khối nguyên màu trước cảnh) · `moves[]` {`m`, `at`, `dur?`} · `play?` {`alg`, `from`, `to`} tua nhanh · `hl[]` viên làm nổi (chữ cái mặt gốc: `DF`, `DFR`; `centers`/`edges`/`corners`/`layer:U`) + `hl_from?` · `grey?` (`rest` = tô xám ngoài `hl`) · `explode?` · `yaw?`/`pitch?`/`bottom?`/`pos?`/`scale?`/`spin?` · `arrows?` · `strip?` + `strip_label?` + `strip_from?` (dải chỉ hiện từ nước thứ n — bỏ nước chỉnh tầng trên đứng trước công thức) · `counter?` {`label`, `at[]`, `of?`, `from?`} · `top2d?` (`all`\|`edges`\|`corners`) · `panels[]` {`setup`, `hl`, `grey`, `label`, `colors`, `from`, `bottom`} · `colors?` — thêm 2026-12-15, bảng đầy đủ ở đầu file · **khối 2x2** (thêm 2026-12-18, ep44): `mini: true` = chỉ vẽ 8 viên góc khép sát (bộ mô phỏng 3x3 giữ nguyên; màu mỗi mặt do người dựng tự tính theo góc mốc, không có viên tâm) · `mini: {at, dur?}` = cảnh biến khối 3x3 thành 2x2 (viên cạnh + tâm bay ra, góc khép lại); áp cho khối chính, `panels` (`pn.mini` ghi đè, vd `mini: false` để đặt khối 3x3 cạnh khối 2x2) và `top2d` (lưới 2×2, `top2d_arrows` dùng i, j ∈ {-1, 1}) | Khối Rubik 3x3 dựng bằng mã (bộ mô phỏng `lib/rubik.ts`, đúng quy ước file hướng dẫn: x = R, y = U, z = F). Mọi mốc khung tính từ đầu cảnh; mỗi nước xoay 9 khung (nửa vòng 13, cả khối 14) kèm mũi tên trắng trên mặt trước; dải chữ cái nước ở góc trên phải sáng nước đang làm; `on_screen_text` thành thẻ chữ góc trên trái. Có phụ đề — khối mặc định đặt ở 0,44 chiều cao, đặt `subtitle_y` ≈ 0,87 để phụ đề nằm dưới khối và trên thanh 7 bước. Cảnh có ảnh nền (`asset.file`, vd mặt bàn): khối có bóng đổ mềm để trông như đặt trên bàn. Trạng thái khối của từng cảnh do máy sinh từ chuỗi nước, không vẽ tay |

| `anim_scene` | `AnimScene` | `layers[]` {`file` (`assets/cast/*.png` trong suốt, cắt sát viền — `pipelines/cutout.py`), `at` [x,y] = **điểm chân** (giữa cạnh dưới ảnh, 0–1), `h` (chiều cao theo khung, mặc định 0,5), `path?` [[khung,x,y],…], `ease?` (`inout`|`linear`), `scale?` [[khung,s],…], `rotate?` (độ hoặc [[khung,độ],…]) + `pivot?` [px,py] trong ảnh, `flip?`, `turn_at?` [khung…], `bob?` (`idle` mặc định | `walk` | `run` | `gallop` | `float` | `none`), `role?` (tên vai đúng cột Vai của kịch bản) hoặc `talk_blocks?` [mã khối], `file_talk?` (ảnh há miệng), `enter?`/`exit?` (`fade`|`pop`|`left`|`right`|`up`|`down`|`none` — `none` = hiện/ẩn **tức thì** đúng khung đó; đổi tư thế = lớp cũ `exit: none` + lớp mới `enter: none` cùng một khung) + `enter_at?`/`exit_at?`, `z?`, `shadow?`, `glow?`, `opacity?`, `card?` (khung tranh viền giấy + bóng, không bóng chân)} · `on_screen_text` → hộp chữ, mặc định ở đỉnh khung (`caption_position?` `top`|`center`|`bottom`; `caption_style?` `box`|`sticker`|`alert` + `sticker_tone?` — mục **Kiểu chữ cho Shorts** dưới bảng) · `bg_scroll?` (phần chiều rộng khung/giây — cảnh chạy, phi ngựa) · `bg_blur?` (px, vd 6–14 — xóa phông nền cho cận cảnh nhân vật, thêm 2026-12-07) · `bg_zoom?` + `bg_focus?` [x,y] (phóng nền quanh một điểm — nhiều góc máy trên cùng một nền, không giật khung khi cắt; thêm 2026-12-07) · `fx[]` {`kind`: `speed_lines`|`dust`|`flash`|`shake`|`rays`, `from?`, `dur?`, `at?`, `color?`} — thêm 2026-12-05 cho kiểu phim `phim_hoat_hinh` | Cảnh hoạt hình tách lớp: nền = `asset.file` (ảnh/clip **không nhân vật**), `camera_motion` áp cho cả sân khấu (nền + nhân vật cùng zoom/lia). Mọi mốc khung tính **từ đầu cảnh**. Nhân vật có `role` nhún nhẹ theo từng tiếng khi vai đó nói (mốc `words[]` của audio_timing + bảng khối → vai do `render.mjs` đọc từ cột Vai). Phụ đề hiện như cảnh ảnh, lời nhân vật có nhãn tên người nói. Ảnh nhân vật thiếu: bản nháp hiện khung đứt nét có tên file, bản cuối bị chặn (render.mjs đếm cả `layers[].file`). `export-prompts` liệt kê mọi ảnh tách lớp kèm cảnh dùng và trỏ tới `03_cast_prompts.md` (prompt các tờ tư thế) nếu có. Dựng thử: `node scripts/render.mjs <ep> --still <khung>` |

**`anim_scene` phần thêm** (2026-12-11 — `templates/AnimExtras.tsx`, bảng props đầy đủ ở đầu file; cảnh không khai báo thì không đổi): `swarm[]` đàn ong/chim từ hai hình vỗ cánh (`files` [a, b] vẽ quay trái, `n`, `size`, `path` tâm đàn, `spread`, `z` ≥ 30 = trước nhân vật, `streak` = rượt theo hàng dài) · `rope` sợi dây có độ căng (`from`, `to`, `pull`, `w`) · `scent` làn hương (`path`, `color`) · `multi` nhiều bản của một ảnh hiện dần (`points` hoặc `n` + `area` + `size`) · `source_note` dòng nguồn nhỏ ở đỉnh khung · `fx` thêm loại `straw` (rơm bay). `render.mjs` báo thiếu ảnh cả với `swarm[].files` và `multi.file`.

**`anim_scene` nhãn, phiếu, không khí** (2026-12-12 — `templates/AnimSigns.tsx`, bảng props đầy đủ ở đầu file; cảnh không khai báo thì không đổi): `labels[]` nhãn giấy dán theo phối cảnh (`quad` 4 góc **đo trên ảnh nền thật**, tự đi theo `bg_zoom`/`bg_focus`; `stamp_at`, `peel`, `flip_to`, `fly`, `fly_in`, `path`) — nhãn trên một lớp chuyển động thì khai báo ở `layers[].label` (`quad` theo ảnh của lớp + `aspect` rộng/cao) · `order` thanh đơn hàng 3 chặng · `phieu` tờ phiếu hiện từng dòng · `fleet` bảng ảnh lặp đếm được (`grey` = số cái hỏng) · `tracers` · `paint` nét cọ · `mist` sương (nằm giữa lớp `z` 0–4 và lớp `z` ≥ 5) · `ripple` · `shadow_wipe` · `snow` · `smoke` · `heat` · `scribble` · `cam` máy quay theo điểm + `places` + `route` · lớp có `dark` (bóng đen) · `source_note_y`, `source_note_size` hạ/phóng dòng nguồn khi cảnh có chữ ở đỉnh · `fx` thêm loại `burst` (chớp sao nhỏ tại một điểm: đầu nòng, tiếng gõ) — dùng thay `flash` khi không muốn phủ trắng cả khung. Cảnh `static` có `shake` thì thêm `bg_zoom` ≥ 1.03 để không lộ mép. Đo tọa độ trước khi bố cục: kẻ lưới 0,05 lên ảnh đã cắt 9:16 và lên từng ảnh tách nền.

**`anim_scene` học bạ, sơ đồ, chữ phấn** (2026-12-12 — `templates/AnimCards.tsx`, bảng props đầy đủ ở đầu file; cảnh không khai báo thì không đổi): `hocba` quyển học bạ (`mode` `cover` bìa có `title`/`year`, `tilt` ~10 = dựng đứng, 46 = nằm trên bàn, `close_at` trang gập thành bìa · `page` trang kẻ dòng có `field`/`rows` viết tay hiện dần, ảnh thẻ `photo`, ô `box` có tiêu đề + chữ máy đánh `text`/`type_from`/`type_dur`, `stamps` dấu đỏ/xanh/lớn, `flip_at` lật trang, `trail` dấu chân mèo theo quãng đường tới hồng tâm · `strip` dải bảng điểm, giá trị là dấu đỏ) · `pointers[]` mũi tên sơ đồ phát sáng vẽ dần (`trace` = nét chấm cho dây luồn bên trong) · `labels[]` có `style: "chalk"` = chữ phấn viết dần trên bảng (tọa độ trên ảnh nền, `\n` xuống dòng) · `strike_at` gạch chéo đỏ trên nhãn giấy · `doc_frame` viền hồ sơ + nhãn đỉnh khung (vd "THEO CIA" — lời kể của một bên). Mỗi cảnh phát thêm tiếng bằng `template_props.sfx_extra` `[{name, offset_frames, gain_db}]` (ngoài `sfx_cue`). Học bạ/bìa đặt trong vùng 0,25–0,75 chiều cao: đáy khung Shorts bị chữ của YouTube che.

**`anim_scene` bàn làm việc, màn hình, tivi** (2026-12-12 — dạng "Bạn tự xây X" khung cố định — `templates/AnimDesk.tsx`, bảng props đầy đủ ở đầu file; cảnh không khai báo thì không đổi): `screen` giao diện TỰ VẼ dán theo phối cảnh vào 4 góc màn hình đo trên ảnh nền (`quad` + `steps[]` theo mốc khung: `chat` bong bóng gõ dần · `page` trang có nút bấm · `tabs` tab chồng chất · `shop`/`paid` trang bán vé có dòng chữ giấu `hidden` tại `hidden_uv`, kính lúp `magnify_at`/`magnify` hiện từng chữ `reveal`, khoanh đỏ `flag_at` · `pay` chờ duyệt · `done`) — không vẽ giống trang/ứng dụng thật; máy quay nhắm dòng chữ giấu bằng tọa độ (u,v) quy ra khung · `tv` tivi bản tin bật sáng (`on_at`, dòng đỏ `line`) · `tags[]` chữ máy dựng trên sân khấu (`think` bong bóng nghĩ, `button` nút cam nhấp nháy, `stamp` dấu đỏ, `note` chữ viết tay gõ dần, `stat` hộp số liệu; `size`) · `receipt` cuộn hóa đơn nhả từ khe máy in · `night` [[khung, 0–1]] trời tối (lớp `z` ≥ 85 nằm trên lớp tối — mặt trăng) · lớp có `hue` (đổi màu cả lớp) · `music: "off"` tắt hẳn nhạc nền trong cảnh (Episode.tsx, dốc 6 khung) · `places` thêm phần tử thứ 5 = hệ số cỡ chữ và `places_z` (60 = nổi trên nhân vật). Tay "bạn" (ảnh cánh tay thò từ trên xuống): `h` phải đủ dài để mép trên cánh tay luôn ngoài khung nhìn của `cam`; khi đường từ trên xuống che mặt nhân vật thì cho tay thò ngang từ mép trái bằng `rotate: -90` + `pivot: [0.5, 1]` (xoay quanh đầu ngón).

**`anim_scene` mặt cắt lòng đất, lao động theo nhịp lời đọc** (2026-12-13; cảnh không khai báo thì không đổi): lớp có `file_talk` + `talk_blocks` = hai tư thế đổi nhau theo từng tiếng của lời đọc (cuốc giơ ↔ cuốc bổ; hai ảnh phải cùng khung, cùng điểm chân), thêm `alt_at` [khung…] cho nhát cuốc trong khoảng lặng · `taps[]` {`at`, `beats` [khung…], `r`} vòng tiếng gõ lan trong đất — phát tiếng cùng mốc bằng `sfx_extra`, tâm vòng ở đầu lưỡi cuốc và `r` ≤ 0,14 để không đè mặt người · `pointers[].color` (mũi tên thước đo, phe ta) · `caption_instant: true` hộp chữ có ngay ở khung 0 (cảnh mở đầu Shorts) · `fx` `dust` có `color`. **Đặt người vào hầm nhỏ:** `bg_zoom`/`bg_focus` chỉ phóng NỀN, không phóng lớp → đổi tọa độ và cỡ lớp theo cùng phép phóng (x' = fx + (x − fx)·z); cỡ nhân vật quy theo cỡ ĐẦU để một người không đổi cỡ giữa các tờ tư thế; `multi.points` neo ở **mép trên** ảnh (y chân = y + h). Tiếng động lấy từ ElevenLabs hay rất nhỏ → kiểm đỉnh bằng `ffmpeg -af volumedetect`, nâng về khoảng −3 dBFS trước khi đặt `gain_db`.

**`anim_scene` tranh có chiều sâu** (2026-12-14 — tập dùng tranh chi tiết vẽ liền nhân vật thay vì lớp tách nền; cảnh không khai báo `depth` thì không đổi): `uv run pipelines/depth_motion.py --ep <tập>` đo độ sâu từng tranh (Depth Anything V2 small), tách 2–3 lớp, vá phần bị che (LaMa), dời/phóng từng lớp, thêm khói bụi và tàn lửa → `assets/motion/<cảnh>.mp4`; khuôn dựng dùng clip đó thay ảnh nền. Chạy hết trên máy, không tốn hạn mức; ~25 phút cho 42 cảnh. Props: `depth` (`cuts`, `pan`, `zoom`, `extra` phóng riêng từng lớp, `focus`, `view` lia/cắt cận, `ground`), `air` (`embers`, `haze`, `color`), `smoke_close` — bảng đầy đủ ở đầu file script. Thứ tự: vẽ xong tranh → `--probe` (3 khung mỗi cảnh ở `assets/motion/_thu/`) → soi viền quanh đầu, búi tóc, đường cắt trên mặt đất, vật nào đang lớn dần → chỉnh → chạy thật. Đổi tranh, đổi `depth`/`air` hoặc khớp lại timing thì chạy lại (chỉ dựng lại cảnh đã đổi; `render.mjs` chặn bản cuối khi clip thiếu hoặc ngắn hơn cảnh). Đặt `haze` ≤ 0,2 khi nhân vật chính đứng ở lớp xa, không thì khói phủ mờ mặt. Kèm theo: `tags[].style: "gold"` chữ vàng không hộp, `layers[].drop` bóng đổ theo hình dáng đồ vật trên mặt bàn, `audio.music_gain_db` trong storyboard nâng/hạ cả nhạc nền.

**`anim_scene` tua băng, nhạc hạ, tranh uốn liền** (2026-12-14; cảnh không khai báo thì không đổi): `fx` `{kind: "rewind", from, dur}` tua băng (vạch nhiễu, hình giật ngang nhạt màu, ◀◀ giữa khung) cho chỗ quay lại thời gian · `music: "low"` còn 30% nhạc (cạnh `"off"` = tắt hẳn) · tranh chiều sâu: viền sáng quanh tóc/vai hoặc chân bị méo → `depth.cuts: []` (không tách lớp, uốn cả tranh theo độ sâu); cảnh dưới nước không có mặt đất → `depth.ground: [2, 3]`; nhân vật sát mép trên mà khung có chữ đỉnh → `view` neo y = 0 để phóng không đẩy đầu lên dưới chữ. Khoảng lặng trước cú đỉnh: cắt tiếng động cảnh trước đúng độ dài cảnh (đổi **tên file** mới, không ghi đè file dùng chung), không thì đuôi tiếng tràn sang. Cụm phụ đề ngắt xấu: thêm vào `subtitle_compounds.txt` rồi chạy lại `audio_sync.py` đúng tham số cũ, so giọng và mốc giờ phải y hệt.

**`anim_scene` hình toán học dựng bằng mã** (2026-12-16 — con số 142857 — `templates/AnimMath.tsx`, bảng props đầy đủ ở đầu file; cảnh không khai báo `math` thì không đổi): `math: {bg?, items[]}` — chữ số do máy vẽ nên luôn đúng, không để AI vẽ số. `bg` `paper` (vở ô ly) · `chalk` (bảng phấn) · `night` · `dark` · không có = giữ ảnh nền. Mục: `phone` điện thoại máy tính tự vẽ (không logo; `press` mốc bấm từng phím theo lời đọc, `result`, `hl`/`lit` sáng chữ số theo lời, `hand` tay giữ máy + ngón trỏ bấm, `dim_keys` làm mờ phím khi cận màn hình) · `digits` (`stone` khắc đá phát sáng, `tile` thẻ số…) · `stream` khối số lặp chạy ra mép (`prefix` trôi cùng) · `eq` phép tính hiện từng vế theo mốc (`max_w` tự co cho vừa — cảnh có máy quay đẩy vào đặt ~0,75) · `ring` vòng số / `lantern` đèn kéo quân có hình nhân (`rot` chữ số đứng trước, `spin`, `flip9`, `unflip_at`) · `cycle` vòng số dư (`run` chấm sáng chạy, `start.dir` hướng mũi tên vào, `outs.style: "ink"` chữ mực trên vở) · `chat` khung chat hư cấu (`bubbles`, `typing`) · `stamp` · `check` · `lines` · `label`. Mỗi chữ số một màu cố định (`DIGIT`). Thêm `caption_hidden: true` = không vẽ hộp chữ `on_screen_text` (khi chữ đã nằm trong hình dựng bằng mã). Ảnh kiểm: soát chữ số không tràn mép màn hình/khung khi máy quay đẩy vào, chữ trên nền vở phải là mực sẫm.

**`anim_scene` nhánh rối nước** (thêm 2026-12-11; chỉ dùng khi chủ kênh chọn cách vẽ này): cảnh có `template_props.water: {y}` được dựng bằng `templates/WaterStage.tsx` — rối bật lên/chìm xuống khớp mặt nước, bóng soi, gợn sóng, nước bắn, thẻ đánh giá gõ theo lời (`review`), hàng sao, khói, ngày đêm trôi nhanh, máy quay theo mốc `cam` (thay `camera_motion`). Bảng props đầy đủ ở đầu file đó. Rối vẽ tới hông, không vẽ nước, không vẽ bóng. Cảnh không có `water` chạy đúng như trước. Với ảnh nền vẽ liền nhân vật: `pose` đổi tư thế cùng góc máy, `ripple_mask` chỉ làm gợn vùng nước (mặt người không bị méo). `cutaway` = mặt cắt sông: ảnh nền là lòng sông CẠN, nước do máy vẽ nên mực nước hạ xuống được thật và nước đục trong dần được; thuyền là ảnh tách nền, nằm trên mặt nước (`on_water`) và mắc lại ở `stop_y`.

Thêm template mới = thêm vào enum trong `storyboard.schema.json` + zod schema + component + composition demo + một dòng ở bảng này — **cùng một lần sửa**.

## Bước 3 — `camera_motion` (lib/motion.ts)

Tính bằng `interpolate(frame, [0, duration], …, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })`:

| Giá trị | Biến đổi |
|---|---|
| `static` | không đổi |
| `slow_zoom_in` / `slow_zoom_out` | scale 1.00 ↔ 1.08 suốt cảnh |
| `punch_in` | scale 1.00 → 1.15 trong 6 khung đầu (`Easing.out`), giữ nguyên |
| `pan_left/right/up/down` | scale nền 1.10 + dịch 0 → ±4% |
| `ken_burns` | scale 1.00 → 1.10 + dịch nhẹ về điểm nhấn |
| `parallax` | 2 lớp nền/tiền cảnh dịch khác tốc độ (thiếu lớp → `ken_burns`) |
| `shake_light` | lệch 2–4 px trong 8 khung bằng `random(seed)` của Remotion |

## Bước 4 — `transition_in` mà không làm lệch timeline

**Timeline là bất khả xâm phạm:** tổng thời lượng luôn = `audio.total_frames`.

- `cut`: không làm gì.
- Chuyển cảnh có chồng hình (`crossfade`, `whip`, `zoom_through`, `slide_*`, `glitch`): **kéo dài `<Sequence>` của cảnh TRƯỚC thêm T khung** (T = 6–10) nằm dưới cảnh sau; cảnh sau chạy hiệu ứng vào trong T khung đầu của chính nó. Không cảnh nào bị dời mốc bắt đầu.
- `fade_from_black`: cảnh tự mờ từ đen trong 8–12 khung đầu.
- **Không** dùng `TransitionSeries` theo cách mặc định (nó rút ngắn tổng thời lượng → lệch giọng đọc).

## Bước 5 — Âm thanh

- **Giọng đọc:** 1 track từ khung 0, không cắt, không đổi tốc độ.
- **Nhạc nền:** ducking theo `audio_timing.blocks`: khi đang đọc ≈ -20 dB dưới giọng, khoảng lặng nâng lên; chuyển mức trong 8 khung.
- **SFX:** mỗi `sfx_cue` là một `<Sequence from={start_frame + offset_frames}>` chứa audio từ `assets/sfx/<name>.wav`, `volume = 10^(gain_db/20)`.
- Âm lượng cuối (-14 LUFS) chuẩn hóa **sau** render bằng `studio_remotion/scripts/master.mjs` (`render.mjs --final` tự gọi: đo → tăng/giảm âm + limiter, trần ≈ -1,8 dBFS → đo lại, bù tới khi lệch ≤ 0,3 LU), không chỉnh bằng tay trong Remotion. Chuẩn lại một file có sẵn: `node scripts/master.mjs <vào.mp4> <ra_master.mp4>`.

## Bước 6 — Chữ, font, safe-area

- Font **Be Vietnam Pro** (qua `@remotion/google-fonts`, subset `vietnamese`), `line-height ≥ 1.25` để dấu không chạm dòng trên.
- Video dài: giữ chữ trong vùng an toàn 90% khung.
- Shorts: tránh 20% dưới, 12% phải, 8% trên (giao diện YouTube che).
- Phụ đề cứng (tùy chọn, khuyến nghị cho Shorts): ≤ 2 dòng, ≤ 32 ký tự/dòng, khớp `words[]`.
  **Đã có sẵn** (từ 2026-11-27): `components/Subtitles.tsx` — **tự bật khi `audio_timing.json` có `words[]`** (giọng TTS tạo bằng `elevenlabs_tts.py synth` → `audio_sync.py`). Hiện từng cụm 1–3 âm tiết (≤ 15 ký tự, ngắt ở dấu câu), chữ trắng đậm viền đen, ở 70% chiều cao (Shorts) / 80% (video dài), **chỉ trên cảnh `broll_fullscreen`/`screen_demo`** (template có chữ lớn tự che phụ đề). Cảnh có mặt/chủ thể nằm đúng dải đó → đặt `template_props.subtitle_y` (0–1, vd `0.45`) cho riêng cảnh đó. Cảnh đã hiện nguyên lời bằng chú thích lớn (vd từng câu thơ) → `template_props.subtitles: false` để tắt phụ đề riêng cảnh đó (thêm từ ep08). Ảnh kiểm phải soát phụ đề đè mặt nhân vật (nhãn tên người nói nằm **trên** dòng phụ đề — cảnh có nhân vật nên đặt `subtitle_y` vào vùng trời/khoảng trống phía trên đầu, vd 0,26–0,3).
- **Kiểu chữ cho Shorts** (thêm 2026-12-06, mượn ý tưởng bộ mẫu mã nguồn mở `mg-styles-15` — giấy phép MIT, kiểu "Variety Captions" — viết lại trong `components/StyledCaption.tsx` và `Subtitles.tsx`; mặc định giữ như cũ nên tập cũ dựng lại không đổi):
  - `template_props.caption_style: "sticker"` — chữ "hoa" kiểu gameshow: font tròn đậm Baloo 2 (có dấu tiếng Việt), viền màu + viền trắng + khối nổi + tô chuyển sắc + bóng đổ; từng chữ cái rơi xuống, xoay nhẹ rồi nảy, sau đó lắc lư. Tông: `sticker_tone` `pink` (mặc định) \| `blue` \| `green` \| `orange`. Dùng cho **từ khóa ngắn ≤ 3 từ**: nhãn đề mục ("FIX 1"), tiếng hô ("EUREKA!"), con số then chốt. Chữ dài tự thu nhỏ.
  - `template_props.caption_style: "alert"` — băng cảnh báo: dải sọc vàng–đen trên/dưới, chữ đỏ nghiêng viền trắng, trượt vào + rung 10 khung đầu. Dùng cho khoảnh khắc "toang"/cảnh báo ("HISTORY BREAKING", "GOLF: CANCELLED") — tối đa 1–2 lần mỗi tập để giữ sức nặng.
  - `storyboard.subtitle_style: "karaoke"` (cảnh ghi đè bằng `template_props.subtitle_style`) — cả cụm phụ đề trắng, **từ đang đọc sáng vàng** (#FFE23A, khác màu nhãn tên) và phóng nhẹ 1,1. Mặc định `phrase` = như cũ.
  - Áp cho `anim_scene` và `broll_fullscreen` (on_screen_text / caption). Vị trí theo `caption_position` như hộp chữ; `bottom` chừa ~23% đáy cho giao diện Shorts và phụ đề. Ảnh kiểm: soát chữ sticker/alert không chồng phụ đề, không che mặt.
  **Không ngắt đôi từ ghép:** âm tiết có `join_next: true` (do `audio_sync.py` đánh dấu theo `subtitle_compounds.txt` của tập — skill 03) luôn đi cùng âm tiết sau; một từ ghép đứng riêng được vượt tới 4 âm tiết / 19 ký tự. Nhạc nền tự tắt dần 0,5 s cuối video (`Episode.tsx`).
  **Kênh không nói tiếng Việt** (brief `language`, vd `en` — `render.mjs` đặt `render.lang`): phụ đề gộp tối đa 3 từ / 18 ký tự (một cụm dài vượt tới 4 từ / 22 ký tự); chữ cố định của khuôn dựng (`CHƯƠNG` → `CHAPTER`, `Nguồn:` → `Source:`, chú giải bản đồ) tự đổi theo `src/lib/i18n.ts` — thêm chữ cố định mới thì thêm vào file này, không viết cứng tiếng Việt trong template. Nhãn chỉ có ở bản nháp (NHÁP, THIẾU ASSET, khung màn hình kết thúc) giữ tiếng Việt cho chủ kênh đọc. Font Be Vietnam Pro đọc được cả chữ Latinh tiếng Anh.

## Bước 7 — Quy tắc code (bắt buộc)

- Mọi chuyển động suy ra từ `useCurrentFrame()` — **cấm** CSS animation/transition, `setTimeout`, `Date.now()`, `Math.random()` (dùng `random(seed)`).
- `<Img>` cho ảnh, `<OffthreadVideo>` cho video (render ổn định), luôn qua `staticFile()`.
- `<Sequence premountFor={30}>` để asset tải trước.
- Props của component được zod kiểm; thiếu props → `<Placeholder>` ghi rõ `scene_id` + lỗi, không crash cả video.
- Không đặt số khung "cứng" ngoài các hằng số chuyển động chuẩn ở trên.

## Bước 8 — Kiểm tra & render

Luôn qua `scripts/render.mjs` (tự validate storyboard, nạp asset bằng `--public-dir`, kiểm số khung):

```bash
cd studio_remotion
npm run check                                   # tsc --noEmit
node scripts/render.mjs <ep_id> --stills        # ảnh kiểm → <thư_mục_tập>/renders/stills/
node scripts/render.mjs <ep_id>                 # bản nháp
node scripts/render.mjs <ep_id> --final         # bản cuối + master -14 LUFS (chặn nếu chưa đủ điều kiện)
```

- **Chuẩn 3 giây đầu (Shorts tạo mới từ 2026-12-03):** áp dụng mục 1 [luật kiểu phim Short](../../formats/short_giai_thich/rules.md), thay yêu cầu cũ bắt buộc cả câu hook và nhãn tên ở khung 0. Xem/nghe riêng đoạn 0–3 s có tiếng, rồi tắt tiếng: hành động rõ từ khung 0; ý gây tò mò nghe trọn mục tiêu ≤ 2 s, chậm nhất 3 s; một lớp chữ chính dễ đọc, khớp lời và không che chủ thể. Kiểm cả đoạn chuyển động, không chỉ ảnh đầu; ghi kết quả thực tế hoặc phần chưa kiểm trong báo cáo G4.
- **Cách dựng bằng template hiện có:** `broll_fullscreen` + phụ đề: `on_screen_text: null`, không thêm `caption` lặp lời, có `words[]` khớp âm thanh. Dùng caption riêng thì `subtitles: false`. Dùng `hook_title` thì giữ headline ngắn, `kicker` tùy chọn, bỏ `sub` nếu làm rối hình; headline vẫn đọc được từ khung 0. Không sửa component chung chỉ để ép các tập cũ theo chuẩn mới.
- **Ảnh mở:** kiểm khung 0 của mọi bản cuối. Với Shorts mới, đối chiếu thêm hình/chữ ở các nhịp 1 s và 2 s trong đoạn xem trước; ảnh tĩnh chỉ kiểm bố cục, không thay kiểm giọng và chuyển động.
- **Ảnh kiểm:** đầu mỗi chương + mọi cảnh `hook_title`/`stat_callout`/`split_compare`/`list_reveal`/`timeline` → Claude tự xem ảnh, kiểm chữ tràn, dấu tiếng Việt (kênh tiếng Anh: chính tả, không sót chữ tiếng Việt trên hình), safe-area, chữ đè lên mặt người.
- **Video:** script in `✓ 1920×1080 · 30 fps · N khung (cần N)` — số khung phải trùng `audio.total_frames`.
- `--final` tạo thêm `_master.mp4` đã chuẩn hóa -14 LUFS — **upload file master**. Dòng `✓ Bản master … LUFS · đỉnh … dBFS` phải trong khoảng -14 ± 0,5 LUFS; ra `⚠` thì không giao, tìm nguyên nhân.

## Tự kiểm đầu ra

- [ ] `tsc` sạch; mọi template có composition demo chạy được
- [ ] Độ dài video = `audio.total_frames` khung (sai 0 khung)
- [ ] 0 placeholder, 0 badge "NHÁP" ở bản cuối
- [ ] Ảnh kiểm không có chữ tràn, sai dấu, chữ trong vùng giao diện YouTube
- [ ] Shorts mới: đã kiểm đoạn 0–3 s có tiếng và tắt tiếng theo luật Short mục 1; cụm gây tò mò nghe trọn trong 3 s; không chồng nhiều lớp chữ; báo cáo nêu kết quả kiểm thực tế
- [ ] Giọng đọc rõ trên nhạc; SFX không át lời
- [ ] Loudness ≈ -14 LUFS

Báo chủ kênh: đường dẫn bản render, độ dài, các cảnh đáng xem kỹ, nhắc duyệt **G4** (`/approve <ep_id> G4`).
