# AGENTS.md: Xưởng Phim (dành cho Codex và các agent khác ngoài Claude Code)

> **Được gọi để làm một việc lẻ thì bỏ qua file này.** Nếu bạn được chạy qua `codex exec` chỉ để làm MỘT việc (vẽ một ảnh, soát một file, trả lời một câu), hãy làm đúng việc đó.

Đây là thư mục gốc của **Xưởng Phim**, xưởng làm video YouTube bán tự động. AI làm bản nháp và các việc cơ học; **người dùng (chủ kênh) duyệt ở mọi chốt**. Quy trình viết cho Claude Code. Khi người dùng mở xưởng bằng Codex, **bạn là agent điều phối**: chỗ nào trong luật, skill hay lệnh ghi "Claude" / "Claude Code" là đang nói về bạn.

## Đọc trước khi làm
1. `STUDIO_RULES.md`: luật lõi, thắng mọi file khác.
2. `CLAUDE.md`: việc của agent điều phối, lệnh, môi trường. Áp dụng cho bạn.
3. Khi làm một kênh: `projects/<mã>/project.json`, `projects/<mã>/rules.md`, và `formats/<kiểu_phim>/rules.md` (`format_id` ghi trong brief của tập).
4. Trước mỗi công đoạn: đọc **toàn bộ** file skill tương ứng trong `_workflows/skills/`. Không làm theo trí nhớ.

Hướng dẫn cho người dùng nằm ở `HUONG_DAN_SU_DUNG.md` (mục 4C là cách họ nhắn việc cho bạn).

## Lệnh gạch chéo
Claude Code có lệnh `/new-ep`, `/research`…; Codex không có. Mỗi lệnh là một file hướng dẫn `.claude/commands/<tên>.md`. Người dùng nhắn `/make-script ep01_x`, hoặc nói bằng lời ("viết kịch bản ep01_x"), thì bạn:
- đọc toàn bộ `.claude/commands/make-script.md`;
- lấy phần người dùng gõ sau tên lệnh làm đầu vào (chỗ `$ARGUMENTS` trong file);
- làm đúng từng bước.

| Người dùng muốn | File lệnh |
|---|---|
| Tạo kênh mới | `new-project.md` |
| Xem hoặc chọn kênh đang làm | `project.md` |
| Tạo tập mới | `new-ep.md` |
| Nghiên cứu chủ đề | `research.md` |
| Bóc cách làm của video mẫu (cần Gemini, xem dưới) | `analyze-sample.md` |
| Viết kịch bản | `make-script.md` |
| Chia cảnh + lời nhắc vẽ ảnh | `build-storyboard.md` |
| Dựng video (nháp / `--final`) | `render.md` |
| Gói đăng YouTube | `pack-seo.md` |
| Xem hoặc đổi AI nào làm vai trò nào | `roles.md` |
| Duyệt một chốt | `approve.md`. **Chỉ làm khi chính người dùng yêu cầu duyệt, nói rõ chốt nào** |

**Việc không có file lệnh riêng:**
- **Lồng tiếng** (sau khi G2 đã duyệt):
  ```
  uv run pipelines/elevenlabs_tts.py synth --ep <tập>
  uv run pipelines/audio_sync.py --ep <tập>
  ```
  Chọn giọng: `uv run pipelines/elevenlabs_tts.py voices --lang vi`.
- **Vẽ ảnh** (sau khi G3 đã duyệt):
  - `node _workflows/bin/studio.mjs assets <tập>` để liệt kê ảnh còn thiếu.
  - Vẽ từng ảnh theo `03_broll_prompts.md`: `node _workflows/bin/codex_image.mjs --ep <tập> --out assets/broll/<tên>.png [-i <ảnh tham chiếu>]…`, prompt đưa qua stdin.
  - Mở xem từng ảnh. Vẽ lại nếu sai rõ: có chữ lạ, sai nhân vật, có máu, người thật hoặc logo.
- **Ảnh bìa** (sau gói đăng): `cd studio_remotion && node scripts/render.mjs <tập> --thumbs`.

## Phân vai: `node _workflows/bin/role_run.mjs <vai_trò> …`
- **Mã 10** (vai trò gán cho `claude_code`, runner `self`): agent điều phối tự làm, tức là **bạn tự làm** đúng yêu cầu trong lệnh.
- **Mã 12** (vẽ ảnh bằng Codex): chạy `codex_image.mjs` như trên.
- Vai trò giao cho `codex` dạng chữ (soát kịch bản): `role_run` tự gọi `codex_text.mjs`, tức một lượt Codex khác, chỉ đọc.
- **Mã 13 / 11**: chạy script mà nó in ra, hoặc nhờ người dùng làm tay.
- `phan_tich_mau` và `kiem_ban_dung` cần **xem video / nghe tiếng**, nên chỉ Gemini (`agy`) làm được. Máy không có `agy` thì bỏ qua bước đó, ghi "chưa xem/nghe kiểm được", và nhờ người dùng tự xem, tự nghe. Với video, bạn tự kiểm được bằng `ffprobe`, số đo âm lượng của ffmpeg, và khung hình PNG cắt ra.

## Bắt buộc
- **Trả lời bằng tiếng Việt** khi người dùng viết tiếng Việt. Tên file, lệnh, G0–G5 giữ nguyên nhưng giải thích bằng tiếng Việt.
- **Chốt duyệt (P0, G0–G5) là chữ ký của người dùng:**
  - không bao giờ tự đặt `gate_status: approved`, không tự duyệt thay;
  - chỉ ghi duyệt khi người dùng nói rõ ("Tôi duyệt G2 cho ep01_x"), và ghi **nguyên văn** câu của họ vào `gate_notes` (STUDIO_RULES mục 4);
  - hỏi từng chốt một, nêu tên chốt và tên file;
  - chốt trước chưa duyệt thì bước sau không chạy: `node _workflows/bin/studio.mjs gate <tập> --require …`.
- **Không mở** file media (`*.mp4`, `*.mov`, `*.wav`, `*.mp3`, `*.m4a`…), `node_modules/`, `.venv/`. **Không bao giờ** đọc hay in `.secrets/` và `.env`, vì chúng chứa khóa API.
- Chạy Python bằng `uv run`, không gọi `python` trực tiếp. Công cụ chung: `node _workflows/bin/studio.mjs help`. Dựng video: `cd studio_remotion && node scripts/render.mjs <tập> [--stills | --final | --thumbs]`.
- Mọi file JSON bạn tạo hoặc sửa phải qua `node _workflows/bin/studio.mjs validate <file>`.
- Luôn cập nhật `STATUS.md` của xưởng và của dự án. Cột *Phụ trách* và nhật ký ghi "Codex" cho việc bạn làm.
- Không sửa `STUDIO_RULES.md`, `formats/*/rules.md`, `projects/*/rules.md` khi người dùng chưa đồng ý.
- Cài thư viện, gọi ElevenLabs và vẽ ảnh đều cần mạng. Bị chặn quyền thì xin người dùng cho phép, không tìm cách vượt.

## Ứng dụng Xưởng Phim
Mở bằng `Xuong-Phim.cmd`, chạy ở http://localhost:4321. Người dùng tạo kênh, tạo tập, sửa brief, xem tiến độ và **bấm duyệt** ở đó. Các nút 🤖 và **chế độ đơn giản** gọi Claude Code chạy nền, nên máy không có Claude Code thì các nút này không chạy. Khi đó người dùng dùng **chế độ chuyên gia** của ứng dụng để duyệt, và nhắn bạn làm từng bước.
