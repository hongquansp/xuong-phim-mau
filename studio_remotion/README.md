# studio_remotion/ — Dựng video bằng code (React + Remotion)

> **Trạng thái (2026-11-26):** Remotion 4.0.542 · React 19.2 · TypeScript 5.9. Đủ 11 template; đã render thử đạt (đúng từng khung, master -14 LUFS).
> Quy chuẩn: [skill 05](../_workflows/skills/05_remotion_director.md).

## Lệnh (chạy trong thư mục `studio_remotion/`)

| Lệnh | Việc |
|---|---|
| `node scripts/render.mjs <ep_id> --studio` | Mở Remotion Studio xem trước tập (tự nạp storyboard + asset) |
| `node scripts/render.mjs <ep_id> --stills` | Ảnh kiểm: đầu mỗi chương + cảnh hook/số liệu/so sánh/danh sách/mốc thời gian |
| `node scripts/render.mjs <ep_id> --still 120` | Ảnh kiểm tại một khung |
| `node scripts/render.mjs <ep_id>` | Bản **nháp** → `episodes/<ep_id>/renders/<ep_id>_draft_vN.mp4` (có nhãn NHÁP, asset thiếu hiện ô sọc) |
| `node scripts/render.mjs <ep_id> --final` | Bản **cuối** → `<ep_id>_vN.mp4` + `<ep_id>_vN_master.mp4` (-14 LUFS). Chỉ chạy khi: timing `measured`, đủ asset, có giọng đọc, G3 đã duyệt |
| `node scripts/master.mjs <vào.mp4> <ra_master.mp4> [--target -14]` | Chuẩn hóa âm lượng một file có sẵn (bước master của `--final` dùng chung mã này): đo → tăng/giảm âm + limiter → đo lại, bù tới khi lệch ≤ 0,3 LU |
| `npm run gallery` | Remotion Studio với composition **Gallery** — 11 template trên dữ liệu mẫu |
| `npm run check` | Kiểm kiểu TypeScript |

Mọi lần render đều tự chạy `studio.mjs validate` trước, và kiểm số khung của file xuất ra = `audio.total_frames`.

## Nguyên tắc

- **Một nguồn sự thật:** video dựng hoàn toàn từ `episodes/<ep_id>/03_storyboard.json`. Không chỉnh timeline trong code.
- **Asset** đọc thẳng từ `episodes/<ep_id>/assets/` (cờ `--public-dir`), không sao chép. Đường dẫn trong storyboard `assets/broll/S001.png` ↔ file `episodes/<ep_id>/assets/broll/S001.png`.
- **SFX:** `sfx_cue.name = "whoosh_soft"` ↔ `assets/sfx/whoosh_soft.wav` (hoặc .mp3/.m4a/.ogg). Thiếu file → bỏ qua, có cảnh báo.
- **Nhạc nền:** `audio.music_file` (vd `assets/music/bed.mp3`) — tự giảm khi có lời đọc.

## Cấu trúc

```
src/
  index.ts · Root.tsx          composition "Episode" (tập thật) và "Gallery" (mẫu)
  Episode.tsx                  ráp cảnh, chuyển cảnh không lệch timeline, giọng/nhạc/SFX, nhãn NHÁP
  fixtures.ts                  dữ liệu mẫu cho Gallery
  lib/types.ts                 kiểu dữ liệu — bản sao storyboard.schema.json
  lib/theme.ts                 màu, font Be Vietnam Pro, vùng an toàn
  lib/motion.ts                camera_motion, transition_in
  lib/props.ts                 đọc template_props an toàn
  components/index.tsx         Media, Placeholder, KineticText, SourceLine, DraftBadge
  templates/*.tsx              11 template (bảng ánh xạ: skill 05)
scripts/render.mjs             xem trước / ảnh kiểm / render / master âm lượng
```

## Còn có thể bổ sung

- Phụ đề cứng cho Shorts (dùng `words[]` khi có forced alignment).
- Video B-roll ngắn hơn cảnh: hiện dừng ở khung cuối — nên tạo clip đủ dài hoặc tách cảnh.
- Theme riêng cho kênh (màu, logo) khi có nhận diện thương hiệu.
