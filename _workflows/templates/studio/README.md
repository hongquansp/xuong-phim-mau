# Xưởng Phim: xưởng làm video YouTube bằng AI

AI làm phần nháp và việc cơ học: nghiên cứu chủ đề, viết kịch bản, lồng giọng, chia cảnh, vẽ ảnh, dựng video, soạn tiêu đề và mô tả. **Bạn duyệt ở mọi chốt.** AI không tự chuyển sang bước sau khi bạn chưa duyệt bước trước.

- Làm được Shorts (khổ dọc) và video dài (khổ ngang), tiếng Việt hoặc tiếng Anh.
- Một xưởng chạy được nhiều kênh: mỗi kênh có hồ sơ và luật riêng.
- Có ứng dụng chạy trên máy (mở bằng trình duyệt) với chế độ đơn giản 4 bước: *Ý tưởng → Kịch bản → Bản nháp → Xuất bản*.

## Cần chuẩn bị

- Máy **Windows 10 hoặc 11**, có mạng.
- **Cursor** (hoặc VS Code), cài extension **Claude Code** và/hoặc **ChatGPT** (Codex).
- Tài khoản:
  - **Claude** gói trả phí: trợ lý chính, viết kịch bản, điều phối, dựng video. Khuyên dùng.
  - **ChatGPT Plus**: vẽ ảnh, soát kịch bản. Không có Claude thì Codex (trong extension ChatGPT) cũng lái được xưởng, nhưng phải nhắn từng bước.
  - **ElevenLabs**: giọng đọc AI. Lấy khóa API tại https://elevenlabs.io/app/settings/api-keys
- **Không cần** gói Gemini. Có Gemini (Antigravity) thì dùng thêm được hai việc: bóc cách làm của một video mẫu, và AI xem lại bản dựng.

## Cài đặt (khoảng 20–30 phút)

**Cách nhanh:** tạo thư mục `C:\XuongPhim`, mở bằng Cursor, rồi nhắn cho Claude Code (hoặc Codex):
*"Đọc https://github.com/... (link kho này) và làm theo README để cài Xưởng Phim vào thư mục này."*
Trợ lý sẽ tự chạy các bước dưới đây, chỉ dừng lại khi cần bạn đăng nhập hoặc cho phép.

**Cách tự làm:**

1. Mở **PowerShell**, cài công cụ (thêm `--accept-source-agreements --accept-package-agreements` nếu được hỏi):
   ```powershell
   winget install --id Git.Git -e
   winget install --id OpenJS.NodeJS.LTS -e
   winget install --id astral-sh.uv -e
   winget install --id Gyan.FFmpeg -e
   ```
   Cài xong, **đóng rồi mở lại** PowerShell và Cursor.
2. Tải xưởng về. Link lấy ở nút **Code** màu xanh trên trang GitHub của kho này. Nên đặt ở đường dẫn không dấu, không dấu cách:
   ```powershell
   git clone <link kho này> C:\XuongPhim
   cd C:\XuongPhim
   ```
3. Cài thư viện dựng video, tạo lối tắt trên màn hình, kiểm máy:
   ```powershell
   node _workflows/bin/setup.mjs --install --shortcut
   ```
   Phải thấy dòng **"✓ Đủ công cụ bắt buộc"**.
4. Bấm đúp biểu tượng **Xưởng Phim** trên màn hình. Ứng dụng mở ở http://localhost:4321.
5. Làm theo **[HUONG_DAN_SU_DUNG.md](HUONG_DAN_SU_DUNG.md)**:
   - vào **Khóa API**, nhập khóa ElevenLabs;
   - bấm **Tạo kênh** và trả lời trình hướng dẫn: tên kênh, khán giả, giọng điệu, giọng đọc, phong cách hình;
   - làm video đầu tiên.

## Cách dùng

**Hướng dẫn đầy đủ từng bước: [HUONG_DAN_SU_DUNG.md](HUONG_DAN_SU_DUNG.md)**, có cả cách dùng bằng Claude Code và bằng Codex. Hướng dẫn từng màn hình của ứng dụng: [HUONG_DAN.md](HUONG_DAN.md).

- **Chế độ đơn giản** (trong ứng dụng, cần Claude Code): gửi ý tưởng → đọc và duyệt kịch bản → xem bản nháp → bấm Xuất bản → chọn tiêu đề và ảnh bìa. Sau đó bạn tự tải video lên YouTube.
- **Dùng Codex:** nhắn từng bước bằng lời, theo mục 4C của HUONG_DAN_SU_DUNG.md. Codex tự đọc `AGENTS.md` để biết luật của xưởng.
- **Chế độ chuyên gia** (gõ lệnh trong Claude Code):

| Lệnh | Việc |
|---|---|
| `/new-project` | Tạo kênh mới (trình hướng dẫn hỏi từng bước) |
| `/new-ep <mã tập>` | Tạo một tập, ví dụ `/new-ep ep01_ten_tap` |
| `/research <mã tập>` | Nghiên cứu chủ đề, kiểm chứng số liệu |
| `/make-script <mã tập>` | Viết kịch bản thu âm |
| `/build-storyboard <mã tập>` | Chia cảnh khớp giọng đọc, viết lời nhắc vẽ ảnh |
| `/render <mã tập>` | Dựng bản nháp; thêm `--final` để ra bản cuối |
| `/pack-seo <mã tập>` | Soạn tiêu đề, mô tả, thẻ, ảnh bìa |
| `/approve <mã tập> G0…G5` | **Bạn** duyệt một chốt (AI không bao giờ tự duyệt) |

Muốn hiểu sâu cách xưởng vận hành, đọc **[STUDIO_RULES.md](STUDIO_RULES.md)** (luật chung), **[CLAUDE.md](CLAUDE.md)** (việc của Claude) và **[AGENTS.md](AGENTS.md)** (việc của Codex).

## Cập nhật bản mới

Trong thư mục xưởng, chạy `git pull`. Dữ liệu kênh của bạn nằm trong `projects/` và không bị bản mới ghi đè. Nếu `git pull` báo lỗi vì bạn đã sửa file của xưởng, nhắn Claude: *"Cập nhật xưởng bằng git pull, giữ nguyên thay đổi của tôi"*.

Muốn sao lưu kênh của bạn lên GitHub riêng:
1. Tạo một kho **riêng tư** của bạn trên GitHub.
2. Chạy:
   ```powershell
   git remote rename origin xuong-goc
   git remote add origin <link kho riêng của bạn>
   ```
Sau đó lưu và đẩy lên kho của bạn như bình thường. Lấy bản mới của xưởng bằng `git pull xuong-goc main`.

## Lưu ý

- **Khóa API** lưu mã hóa trên máy bạn (thư mục `.secrets/`). Không bao giờ đưa lên git, không gửi cho ai.
- **Video, giọng, ảnh** của các tập không nằm trong git (đã chặn sẵn). Hãy tự sao lưu ra ổ ngoài hoặc Google Drive.
- Video dùng giọng hoặc hình AI trông như thật: bật khai báo **"nội dung bị thay đổi hoặc tổng hợp"** khi đăng YouTube.
- Thư viện dựng video **Remotion** miễn phí cho cá nhân và công ty tối đa 3 người. Công ty lớn hơn cần mua giấy phép tại https://www.remotion.dev/license
