# pipelines/ — Công cụ Python tự động hóa

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

> **Trạng thái (2026-11-26):** đã cài `uv` 0.13 (Python 3.12 do uv quản lý), `ffmpeg`/`ffprobe` 9.1, `yt-dlp` (kèm bộ giải JS, dùng Node). Hai script dưới đây đã chạy thử đạt.
> Mỗi script khai báo thư viện ngay trong file (PEP 723) — `uv run` tự cài lần đầu, không cần venv dùng chung.

## 1. `clone_analyzer.py` — bóc tách cơ học video mẫu (dùng bởi `/analyze-sample`, skill 01)

```bash
uv run pipelines/clone_analyzer.py --url <youtube_url> --out <thư_mục_tập>/raw_ref
# tùy chọn: --max-height 720 · --threshold 27 (thấp = nhạy cắt cảnh hơn) · --reuse (không tải lại)
```

| Bước | Công cụ | Kết quả trong `raw_ref/` (không commit) |
|---|---|---|
| Tải video ≤ 720p + metadata | yt-dlp | `source.mp4`, `source.info.json` |
| Phụ đề: do người làm → tự động (ngôn ngữ gốc) | yt-dlp | `source.*.vtt` → `transcript.txt` (`[mm:ss] câu`) |
| Phát hiện cắt cảnh | PySceneDetect (ContentDetector) | danh sách mốc cắt |
| 1 khung hình/cảnh, rộng 480 px (giữ hết cảnh 15 s đầu, tối đa 150) | ffmpeg | `keyframes/K0001_12.40s.jpg` … |
| Độ to, tỉ lệ im lặng | ffmpeg `ebur128`, `silencedetect` | — |
| **Tổng hợp** | — | **`mechanical_summary.json`** ← file duy nhất agent đọc |

`mechanical_summary.json` gồm: thông tin video, `chapters` của video mẫu, `shots` (số cảnh, độ dài TB/trung vị, cắt/phút toàn bài và 15 s đầu, `by_segment` theo 0–5–25–50–75–95–100%), `cuts_sec`, `speech` (tốc độ nói, tỉ lệ im lặng), `loudness`, `keyframes[]`, `transcript_file`, `transcript_source`, phiên bản công cụ.

Chưa có: tự chép lời bằng Whisper khi video không có phụ đề (khi đó `transcript_file: null`, skill 01 ghi giới hạn).
Video mẫu chỉ dùng để phân tích; xóa `raw_ref/` khi tập đã đăng (mục 7 `STUDIO_RULES.md`).

## 2. `audio_sync.py` — đo thời lượng giọng đọc thật (dùng bởi `/build-storyboard`, skill 04)

```bash
uv run pipelines/audio_sync.py --ep <ep_id>
# tùy chọn: --gap 0.25 (nghỉ giữa hai khối, giây) · --no-trim · --threshold -45dB · --tempo 1.0
#          --chapter-gap 0 (nghỉ THÊM trước khối mở chương mới — cột "Chương" của kịch bản đổi)
```

- **Video dài có thẻ chương:** `--chapter-gap 1.8` chèn thêm 1,8 giây lặng trước mỗi khối mở chương (khối đầu tiên không tính) → thẻ chương (`chapter_card`, ~60 khung) đặt vào khoảng lặng đó, không đè lên lời đọc của chương mới (lỗi AI kiểm ep18 draft_v2: thẻ 45 khung đè câu đầu rồi cắt cảnh giữa câu). Thẻ nên vào bằng `crossfade` và đặt `wipe_out: false` khi cảnh sau vào bằng `crossfade` (skill 05). Mặc định 0 — tập cũ không đổi.
- **Khoảng lặng riêng sau một khối** (thêm 2026-12-11): `--pause B06=0.4,B11=1` chèn thêm giây lặng ngay SAU khối đó — chỗ cho câu đùa, tiếng động hay khoảnh khắc cảm xúc. Khối cuối không nhận (không có khối đứng sau).
- **Cân âm lượng từng khối** (thêm 2026-12-11): `--level -18` đưa mỗi khối về quanh -18 LUFS, chừa ±1,5 dB cho câu to câu nhỏ. Nên bật khi kịch bản có cột `Diễn` hoặc nhiều vai: câu đọc thì thầm/thở dài có thể nhỏ hơn câu hô tới 17 dB. Không truyền hai tùy chọn này thì kết quả y hệt bản cũ.

- **Cách thu:** mỗi khối thoại một file, đặt đúng ID kịch bản: `assets/voice/B01.wav`, `B02.wav`… (wav/flac/mp3/m4a/aac/ogg).
- Script cắt khoảng lặng đầu/cuối mỗi file, chuẩn hóa 48 kHz mono, nối thành `assets/voice/voice_full.wav` (chèn `--gap` giữa các khối), ghi `audio_timing.json` (`source: "measured"`), đo loudness và **tốc độ đọc thật** (âm tiết/giây — đặt vào `speech_rate_sps` của brief tập sau), rồi tự kiểm schema.
- Sau đó: `node _workflows/bin/studio.mjs scaffold-storyboard …` (storyboard mới) hoặc `retime …` (storyboard đã có).
- **Mốc từng từ (phụ đề):** khi có `assets/voice/B01.align.json`… (giọng TTS tạo bằng `elevenlabs_tts.py synth`), script ghi thêm `words[]` cho từng khối — đã dời theo phần cắt lặng đầu, `--tempo` và vị trí khối. Remotion tự hiện phụ đề từng cụm khi có `words[]`. Giọng thu tay chưa có mốc từng từ (cần forced alignment — xem mục 4).
- **Từ ghép trong phụ đề:** tiếng Việt viết tách âm tiết nên máy không biết "hạm đội" là một từ. Đặt `<thư_mục_tập>/subtitle_compounds.txt` (mỗi dòng một từ ghép/tên riêng, `#` là chú thích — Claude soạn theo kịch bản) → script đánh dấu `join_next` để phụ đề không ngắt đôi từ. Không có file thì phụ đề vẫn chạy, chỉ có thể tách đôi vài từ.
- **Ngôn ngữ:** số âm tiết và tốc độ đọc đếm theo ngôn ngữ của tập — brief `language` → `project.json → channel.language` → `vi` (`speech_lang.py`, bản Node `_workflows/lib/lang.mjs`; kiểm hai bản khớp: `node _workflows/bin/studio.mjs syllables --selftest`). Tiếng Anh: đếm cụm nguyên âm mỗi từ, số đọc thành chữ ("1666" = sixteen sixty-six); `subtitle_compounds.txt` chỉ cần cho tên riêng nhiều chữ.
- **Chưa hỗ trợ:** tự căn một file thu liền với kịch bản — hãy cắt thành từng khối (Audacity/CapCut: đánh dấu rồi xuất từng đoạn).

## 3. `elevenlabs_tts.py` — giọng đọc AI (khi brief đặt `voice: tts`)

```bash
uv run pipelines/elevenlabs_tts.py account | models [--lang en] | voices --lang vi [--gender female]   # kênh tiếng Anh: --lang en
uv run pipelines/elevenlabs_tts.py audition --ep <ep_id> --voices <id>,<owner_id:id>   # file thử → assets/voice/_audition/
uv run pipelines/elevenlabs_tts.py synth --ep <ep_id>                                  # B01.mp3… theo tts_* trong brief
uv run pipelines/audio_sync.py --ep <ep_id>                                            # rồi đo như giọng thu tay
```

- **Key:** biến môi trường `ELEVENLABS_API_KEY`, hoặc dòng `ELEVENLABS_API_KEY=...` trong file `.env` ở gốc dự án (đã gitignore). Script không in key.
- **Quyền cần bật cho key:** Text to Speech · Voices (Read; Write nếu muốn thêm giọng thư viện vào tài khoản) · Models (Read) · User (Read, để xem số ký tự còn lại).
- `synth` chỉ tạo lại khối có lời thay đổi (lưu dấu trong `assets/voice/_tts_manifest.json`) để tiết kiệm ký tự. `[ngừng]` / `[pause]` → khoảng nghỉ.
- **Ngôn ngữ đọc:** `audition`/`synth` tự lấy ngôn ngữ của tập (brief `language` → `project.json → channel.language`), gửi `language_code` tương ứng, chọn model đọc được ngôn ngữ đó và câu nghe thử cùng ngôn ngữ. Tập tiếng Việt cũ không bị tạo lại giọng (chữ ký trong manifest giữ nguyên).
- Brief: `tts_voice_id`, `tts_model` (mặc định `eleven_v3`), tùy chọn `tts_stability`, `tts_similarity`, `tts_style`, `tts_speed`.
- Gói Free của ElevenLabs không có giấy phép thương mại — cần gói trả phí nếu video bật kiếm tiền. Không nhân bản giọng người khác.
- **Nhiều vai (phim hoạt hình):** kịch bản có cột `Vai` + brief có `tts_voices: "Người dẫn=<id>; Gióng bé=<id>@1.22; …"` (kênh tiếng Anh: tên vai tiếng Anh, người dẫn là `Narrator`) → mỗi khối đọc bằng giọng của vai đó (`@hệ_số` = nâng/hạ cao độ giữ âm sắc, 0,5–2,0, qua ffmpeg `rubberband` — dùng cho giọng trẻ em). Kênh có dàn nhân vật cố định: ghi `project.json → voice.cast_voices`, `/new-ep` chép vào `tts_voices` của brief. Vai chỉ có trong một tập (vd nhân vật lịch sử): skill 03 chọn từ `voice.guest_voices` và ghi `tts_voices` ở frontmatter `02_script_voice.md` (trùng tên vai thì brief thắng). Thiếu giọng cho một vai → dừng trước khi tốn ký tự. Tập cũ không có cột Vai chạy như trước.

## 3b. `cutout.py` — tách nền nhân vật (phim hoạt hình)

```bash
uv run pipelines/cutout.py <ảnh_nền_magenta.png> [...] --out <thư_mục_tập>/assets/cast [--split] [--preview]
```

- Ảnh nhân vật vẽ trên nền một màu magenta `#FF00FF` → PNG trong suốt, khử viền hồng, cắt sát hình (khuôn `anim_scene` neo nhân vật ở giữa cạnh dưới ảnh).
- `--split`: tờ vẽ nhiều tư thế xếp hàng ngang → `<tên>_1.png`, `<tên>_2.png`… (trái → phải). `--preview`: ảnh soát viền trên nền xám/tối ở `_preview/`.
- Nhân vật trên nền magenta không được có màu tím/hồng (sẽ bị thủng) — script cảnh báo khi còn ám màu nền > 0,3%. Nhân vật có tím/hồng (vd quân Ân viền tím than) → vẽ trên nền xanh lá `#00FF00` và chạy `--key green`.

## 3c. `depth_motion.py` — tranh tĩnh thành clip có chiều sâu (cảnh `anim_scene` có `depth`)

```bash
uv run pipelines/depth_motion.py --ep <ep_id> --probe            # 3 khung mỗi cảnh → assets/motion/_thu/ (soi trước)
uv run pipelines/depth_motion.py --ep <ep_id> [--scenes S001,S002] [--jobs 4] [--force]
```

Mặt nước: `depth.ripple {at, r, flat, beats, amp}` bẻ cong chính mặt nước trong tranh tại các khung `beats` — dùng thay `template_props.ripple` (vòng trắng phẳng, chỉ hợp tranh hoạt hình).

Chạy hết trên máy (CPU), không gọi dịch vụ ngoài; lần đầu tải hai mô hình từ Hugging Face: Depth Anything V2 small và LaMa ONNX (đều Apache-2.0). Kết quả `assets/motion/<cảnh>.mp4` + `motion.json`; `_depth/`, `_va/` là bộ nhớ đệm. Cách dùng trong khuôn dựng: skill 05, mục "tranh có chiều sâu".

## 4. Dự kiến thêm

| Script | Việc |
|---|---|
| Whisper cho `clone_analyzer.py` | Chép lời video mẫu không có phụ đề |
| Căn file thu liền | Forced alignment (Whisper) để không phải cắt theo khối |
| `asset_check.py` | Kiểm kích thước/tỉ lệ khung của asset so với storyboard |
| `thumbnail_check.py` | Thumbnail 1280×720, ≤ 2 MB, xem trước ở 168×94 px |

(Chuẩn hóa -14 LUFS bản cuối đã nằm trong `studio_remotion/scripts/render.mjs --final`.)

## yt_analytics.py — số liệu sau đăng (kết nối kênh, chỉ đọc)

**Mỗi dự án con là một kênh riêng** (bật `youtube.analytics` trong `project.json`). Đọc số liệu YouTube qua **YouTube Data API v3 + YouTube Analytics API** bằng OAuth, quyền **chỉ đọc** (`yt-analytics.readonly`, `youtube.readonly`). Chỉ dùng thư viện chuẩn Python — không cài thêm gói.

| Lệnh | Việc |
|---|---|
| `uv run pipelines/yt_analytics.py [--project <id>] auth` | Đăng nhập Google cho kênh của dự án (mặc định: dự án đang chọn; mở trình duyệt, chọn đúng kênh) |
| `uv run pipelines/yt_analytics.py [--project <id>] status` | Tên kênh, sub, 28 ngày gần nhất, tiến độ bật kiếm tiền (ước tính) → `.studio/analytics/<dự_án>/channel.json`; không ghi `--project` = mọi dự án bật analytics |
| `uv run pipelines/yt_analytics.py [--project <id>] pull [ep_id …]` | Tự gắn video ↔ tập (trong cùng dự án) theo tiêu đề trong `04_youtube_seo.md`, lấy số liệu → `<thư_mục_tập>/05_metrics.json` (lịch sử) + `05_metrics.md` (đọc nhanh) |
| `uv run pipelines/yt_analytics.py link <ep_id> <video_id|url>` | Gắn tay khi tiêu đề trên YouTube đã đổi |
| `uv run pipelines/yt_analytics.py stayed <ep_id> <phần trăm>` | Ghi tay tỷ lệ **"Ở lại xem"** chụp từ YouTube Studio — API không có số này |

- **Bí mật:** `.secrets/youtube/client_secret.json` (chủ kênh tải từ Google Cloud — OAuth client loại *Desktop app*, dùng chung mọi kênh) và khóa đăng nhập của từng kênh ở `project.json → youtube.token_file` (mặc định `.secrets/projects/<id>/youtube/token.json`; dự án có từ trước khi tách đa dự án có thể trỏ chỗ cũ `.secrets/youtube/token.json`) — script tự ghi. Thư mục `.secrets/` nằm trong `.gitignore` và bị chặn đọc trong `.claude/settings.json` — agent chỉ chạy script, không mở file.
- **Độ trễ:** lượt xem/like/bình luận (Data API) trễ khoảng vài chục phút–1 giờ so với trang **Thời gian thực** của YouTube Studio (đo 2026-11-29: API 1.551 khi Studio đã ~2.000) — số mới nhất thì xem Studio; giờ xem, % xem TB, nguồn, giữ chân, sub (Analytics) thường trễ **1–3 ngày** và chia ngày theo giờ Thái Bình Dương.
- **Nhịp lấy đề xuất:** 24 giờ, 48 giờ, 7 ngày sau khi đăng mỗi tập; mỗi lần `pull` thêm một dòng vào lịch sử.
- Thu hồi quyền bất cứ lúc nào: https://myaccount.google.com/permissions → app của kênh → Xóa quyền.
