# Hướng dẫn dùng ứng dụng Xưởng Phim (bản dùng thử 0.2.1)

Xưởng Phim là ứng dụng chạy trên máy của bạn để làm video YouTube. AI làm các việc tìm hiểu, viết, vẽ, dựng. **Bạn quyết ở các bước quan trọng.**

Ứng dụng có hai chế độ, đổi bằng nút ở góc trên bên phải:
- **Chế độ đơn giản** (mặc định): chỉ có kênh, video và 4 bước *Ý tưởng → Kịch bản → Bản nháp → Xuất bản*.
- **Chế độ chuyên gia**: đủ mọi bước, file, chốt duyệt G0–G5, vai trò AI, khóa API, nhật ký. Dành cho người làm xưởng.

Hai chế độ dùng chung dữ liệu. Claude Code và các lệnh `/research`, `/approve`… vẫn dùng song song được.

## 1. Mở ứng dụng

- Bấm đúp **`Xuong-Phim.cmd`** trong thư mục xưởng. Trình duyệt mở `http://localhost:4321`.
- Đóng cửa sổ đen là tắt ứng dụng. Video đang làm dở vẫn chạy tiếp, miễn là máy còn bật.
- Muốn có lối tắt trên màn hình: chạy `node _workflows/bin/setup.mjs --shortcut`.

Ứng dụng chỉ mở được trên chính máy này. Máy khác trong mạng không vào được.

## 2. Lần đầu: Tài khoản AI

Mở trang **Tài khoản AI**. Phần trên chọn ai làm việc gì:

| Phần việc | Mặc định | Ghi chú |
|---|---|---|
| Viết kịch bản | Claude (Claude Code trên máy) | Tìm hiểu chủ đề, kiểm chứng số liệu, viết kịch bản |
| Vẽ ảnh minh họa | Gemini (Antigravity), dự phòng ChatGPT (Codex) | Hay hết lượt nhất: Gemini khoảng 15 ảnh mỗi 5 giờ |
| Giọng đọc | ElevenLabs | Cần khóa ElevenLabs |
| Tiêu đề, mô tả & quản trị | Gemini, dự phòng Claude | Gói đăng YouTube |
| Lên phân cảnh & dựng video | Claude Code + Remotion | Cố định |

- Mỗi phần việc chọn được một tài khoản **dự phòng**. Tài khoản chính hết lượt thì xưởng tự chuyển sang dự phòng.
- Phần dưới là các tài khoản. Công cụ trên máy (Claude Code, Antigravity, Codex) chỉ cần cài và đăng nhập. Tài khoản API thì dán khóa rồi bấm **Lưu & kết nối**.
- Khóa được mã hóa bằng tài khoản Windows và lưu trên máy này. Ứng dụng không hiện lại khóa.
- Trang chủ hiện ô **Hoàn tất cài đặt** cho tới khi đủ các mục cần thiết.

## 3. Tạo kênh

Trang chủ → **Tạo kênh**. Có 5 bước ngắn, mỗi ô có gợi ý bấm-là-điền:
1. **Kênh:** tên, **video nói tiếng gì** (Tiếng Việt hoặc Tiếng Anh), chủ đề, khán giả, giọng điệu, cách xưng hô. Chọn Tiếng Anh: lời đọc, phụ đề, tiêu đề, mô tả làm bằng tiếng Anh; kịch bản và gói đăng có kèm **bản dịch tiếng Việt** để bạn duyệt.
2. **Kiểu video:** Short dọc 9:16, video dài 16:9, hoặc cả hai.
3. **Hình ảnh:** phong cách vẽ và bảng màu chữ.
4. **Giọng đọc:** chọn giọng AI (nghe thử được), hoặc *Tôi tự thu âm*.
5. **Xem lại** → **Tạo kênh**. Bấm nút này là bạn xác nhận hồ sơ kênh.

Muốn sửa chi tiết hồ sơ sau này: bật chế độ chuyên gia → kênh → tab *Hồ sơ kênh*.

## 4. Làm một video

Trang kênh → **Video mới**.

| Bước | Bạn làm | Xưởng làm |
|---|---|---|
| **1. Ý tưởng** | Viết ý tưởng, chọn độ dài → **Gửi ý tưởng** | Tìm hiểu chủ đề, kiểm chứng số liệu, viết kịch bản (10–25 phút) |
| **2. Kịch bản** | Đọc. Chưa ưng → **Yêu cầu sửa**. Ưng → **Duyệt kịch bản** | Lồng tiếng, lên phân cảnh, vẽ ảnh, dựng bản nháp (30–90 phút) |
| **3. Bản nháp** | Xem video. Chưa ưng → **Yêu cầu sửa**. Ưng → **Xuất bản** | Dựng bản cuối chuẩn âm lượng, viết 3 tiêu đề + mô tả + thẻ, làm 3 ảnh bìa (10–20 phút) |
| **4. Xuất bản** | Chọn tiêu đề và ảnh bìa (đổi ảnh nền được) → **Chốt gói đăng** | — |
| **Đăng** | Tự đăng lên YouTube theo 5 bước trên trang, rồi bấm **Tôi đã đăng video** | — |

- **Yêu cầu sửa:** viết bằng lời thường, ví dụ "mở đầu gây tò mò hơn", "ảnh ở giây 0:15 sai nhân vật", "tiêu đề ngắn hơn". Xưởng sửa xong sẽ chờ bạn xem lại.
- **Xem tiến trình:** bấm vào video đang làm. Trang hiện các bước chính, bước đang chạy, thời gian, tiến độ dựng. Mỗi ảnh vẽ xong hiện ngay trên trang, bấm vào để phóng to. Nút *Chi tiết* mở nhật ký kỹ thuật (không cần đọc).
- **Kênh tự thu âm:** sau khi duyệt kịch bản, trang hiện ô tải file thu âm (.wav, .mp3, .m4a, .flac). Đọc đúng thứ tự kịch bản, tải lên là xưởng làm tiếp.
- **Dừng / Tiếp tục:** nút *Dừng* giữ lại phần đã xong. Bấm *Tiếp tục* khi muốn làm nốt.
- **Gặp lỗi:** trang ghi bước nào chưa xong và cách xử lý. Thường là hết lượt AI: đợi rồi bấm **Thử lại**.
- **Video quay lại bước Bản nháp sau khi đã Xuất bản:** xảy ra khi kịch bản hoặc phân cảnh được sửa sau lần bạn bấm *Xuất bản* (vd sửa ở chế độ chuyên gia hay nhờ Claude). Lần duyệt cũ áp cho bản cũ, nên trang báo rõ và mời bạn xem bản nháp mới; ưng thì bấm **Xuất bản** lần nữa.

**Mỗi nút là quyết định của bạn.** *Gửi ý tưởng*, *Duyệt kịch bản*, *Xuất bản*, *Chốt gói đăng* là các lần duyệt. Mỗi lần bấm cũng cho phép xưởng tự làm chặng tiếp theo, đến lần duyệt sau. AI không bao giờ tự duyệt thay bạn. Luật đầy đủ: `STUDIO_RULES.md` mục 4.1.

## 5. Chế độ chuyên gia

Bấm **Chế độ chuyên gia** ở góc trên bên phải. Thanh bên có: *Tổng quan*, các dự án, *Vai trò AI*, *Khóa API*, *Việc nền*, *Kiểm tra máy*, *Hướng dẫn*.
- Trang của một tập liệt kê đủ các bước theo kiểu phim, mỗi bước có nút chạy và nút duyệt/trả về từng chốt G0–G5.
- 🤖 = Claude Code chạy nền theo đúng lệnh của xưởng, dừng ở chốt duyệt. ⚙️ = việc cơ học (dựng Remotion, giọng ElevenLabs, đồng bộ âm thanh).
- *Vai trò AI* gán chi tiết từng vai trò (14 vai trò) và bật/tắt kết nối API, xem lượt dùng.

## 6. Kết nối API chính thức

Có sẵn 3 kết nối, mặc định đang tắt: **Gemini API**, **OpenAI API**, **Claude API**. Dán khóa ở trang *Tài khoản AI* là kết nối được bật và tự chọn model.
- Model API làm việc như một agent nhỏ: đọc file của xưởng, **chỉ ghi** vào thư mục tập, `research/` của dự án và `templates_dna/`.
- Nó không sửa được `STATUS.md`, luật, `project.json`, `autopilot.json`, và không duyệt được.
- Tiền tính theo tài khoản API của bạn, khác với gói thuê bao Claude, Gemini hay ChatGPT.

## 7. Gói phát hành

`node _workflows/bin/build_release.mjs [--protect]` tạo `dist/xuong-phim-<phiên bản>/` và file `.zip`.
- Gói chỉ có lõi xưởng: không dự án, không media, không khóa, không lịch sử.
- Trước khi nén, lệnh tự dò xem còn sót dữ liệu kênh không.
- `--protect` rút gọn mã Node cho khó đọc. Skill, luật và mã dựng vẫn là văn bản vì AI phải đọc được.

## 8. Khi gặp lỗi

| Hiện tượng | Cách xử lý |
|---|---|
| Trang báo "Mất kết nối" | Cửa sổ đen đã đóng. Bấm đúp `Xuong-Phim.cmd` lại |
| "Thiếu mã phiên — tải lại trang" | Ứng dụng vừa khởi động lại. Bấm F5 |
| Video báo lỗi ở bước vẽ ảnh | Hết lượt vẽ ảnh. Đợi vài giờ rồi *Thử lại*, hoặc thêm ChatGPT làm dự phòng |
| Lỗi ở bước lồng tiếng | Kiểm tra khóa ElevenLabs và số ký tự còn lại của gói |
| Không tìm thấy Claude Code | Cài Claude Code, hoặc đặt biến `STUDIO_CLAUDE_BIN` trỏ tới `claude.exe` |
| Việc nền lỗi "bị chặn quyền" | Thêm quyền ở `studio.config.json → connections.claude_code.headless.allowed_tools`, hoặc chạy lệnh trong Claude Code |
