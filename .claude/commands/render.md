---
description: Dựng video một tập bằng Remotion (skill 05) — ảnh kiểm, rồi bản nháp hoặc bản cuối chuẩn -14 LUFS
argument-hint: <ep_id> [--final]
---

Dựng video cho tập:

<dau_vao>
$ARGUMENTS
</dau_vao>

> **Định vị tập** (làm trước mọi bước): `D=$(node _workflows/bin/studio.mjs where <EP>)` = thư mục tập · `P=$(node _workflows/bin/studio.mjs where <EP> --project)` = thư mục dự án chứa tập (có `STATUS.md`, `project.json` hồ sơ kênh, `rules.md` luật riêng). Lệnh báo không thấy tập → dừng, gợi ý `/new-ep`. Bên dưới, `<D>` và `<P>` là hai đường dẫn đó; luật của dự án (`<P>/rules.md`) áp dụng cùng `STUDIO_RULES.md`.

## 1. Kiểm tra đầu vào

1. `EP` = từ đầu tiên; có `--final` → bản cuối, không có → bản nháp. Trống → hỏi.
2. `node _workflows/bin/studio.mjs validate <D>/03_storyboard.json` phải ĐẠT.
3. Bản cuối: `node _workflows/bin/studio.mjs gate <D> --require G2,G3` thoát mã 0 (script render cũng tự chặn nếu timing chưa đo, thiếu asset, thiếu giọng đọc).
4. Không thấy `ffmpeg`/`ffprobe` trên PATH → thêm các đường dẫn ghi trong `CLAUDE.md` (mục công cụ đã cài) vào PATH của lệnh.

## 2. Nhận việc trong `<P>/STATUS.md`

Dòng `<EP>`: Giai đoạn `Sản xuất` · Phụ trách `Claude` · `🔄 Đang làm` · ghi chú `Dựng <nháp|bản cuối> (skill 05)`.

## 3. Thực thi skill 05

Đọc **toàn bộ** `_workflows/skills/05_remotion_director.md`, rồi:

```bash
cd studio_remotion
npm run check
node scripts/render.mjs <EP> --stills
```

- **Tự xem từng ảnh kiểm** trong `<D>/renders/stills/`: chữ tràn/bị cắt, sai dấu tiếng Việt (kênh tiếng Anh: sai chính tả, chữ cố định của khuôn còn tiếng Việt), chữ ngoài vùng an toàn, chữ đè lên chủ thể, asset sai cảnh. Lỗi do dữ liệu → sửa `template_props`/`on_screen_text` trong storyboard theo skill 04 (storyboard đã duyệt sẽ về `review` — báo chủ kênh); lỗi do template → sửa component, chạy lại `npm run check` và ảnh kiểm.
- Render (`timeout: 600000`; video > 3 phút → `run_in_background: true`):

```bash
node scripts/render.mjs <EP>            # bản nháp
node scripts/render.mjs <EP> --final    # bản cuối + _master.mp4 (-14 LUFS)
```

- Dòng `✓ … N khung (cần N)` phải khớp. Có `✗` → không giao bản đó cho chủ kênh, tìm nguyên nhân.

### Xem/nghe kiểm bản dựng (vai trò `kiem_ban_dung`)

Claude chỉ xem được ảnh tĩnh; bản cuối (và bản nháp khi có thay đổi lớn) cần một lượt **xem và nghe** thật. `node _workflows/bin/studio.mjs roles --role kiem_ban_dung --ep <EP>` cho biết ai làm (mặc định `agy`).

1. Video > 100 MB → nén bản riêng chỉ để kiểm: `ffmpeg -i <bản dựng> -vf scale=-2:720 -c:v libx264 -crf 30 -c:a aac -b:a 96k <D>/renders/_qa_<tên>.mp4` (video dài 7 phút → khoảng 30 MB; Shorts thường dưới 100 MB, nếu vượt thì giữ khổ và dùng `-crf 26`).
2. Giao, chỉ đọc:
   ```bash
   node _workflows/bin/role_run.mjs kiem_ban_dung --ep <EP> --read-only --title "Kiểm bản dựng <EP>" <<'AGY_PROMPT_EOF'
   Xem và nghe kiểm bản dựng <D>/renders/<file>. CHỈ ĐỌC — không sửa file.
   Đối chiếu <D>/03_storyboard.json và <D>/02_script_voice.md. Liệt kê theo mốc giờ (mm:ss): chữ sai dấu/tràn/che chủ thể, hình không khớp lời,
   giọng vấp/cắt, nhạc át giọng, chuyển cảnh giật, khung đen. Shorts: kiểm riêng 0–3 giây cả có tiếng và tắt tiếng (formats/short_giai_thich/rules.md mục 1).
   Dòng cuối: "KẾT LUẬN: ĐẠT" hoặc "KẾT LUẬN: CẦN SỬA — <n> lỗi".
   AGY_PROMPT_EOF
   ```
3. Lỗi có thật → sửa, dựng lại; báo chủ kênh những gì AI đã kiểm và những gì chưa kiểm được. Mã khác 0 → ghi "chưa xem/nghe kiểm được (<lý do>)", không ghi là đã kiểm. AI kiểm **không thay** chủ kênh duyệt G4.

## 4. `<P>/STATUS.md` & báo cáo

- Bản nháp: dòng `<EP>` → `⏳ Chờ` · ghi chú `Đã có bản nháp renders/<file> — còn: <các điểm script in sau "Bản NHÁP">`.
- Bản cuối: dòng `<EP>` → Phụ trách `Chủ kênh` · `👀 Chờ duyệt` · ghi chú `G4: xem renders/<EP>_vN_master.mp4 → /approve <EP> G4`.
- Nhật ký: `- <ngày> · Claude · Dựng <nháp|bản cuối> <EP>: <độ dài>, <số khung>, <loudness nếu có>.`
- Báo chủ kênh: đường dẫn file (bản cuối: **upload file `_master.mp4`**), độ dài, kết quả kiểm số khung, những gì đã soát/sửa qua ảnh kiểm, cảnh nên xem kỹ.
