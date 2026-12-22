# Hướng dẫn sử dụng Xưởng Phim

> Dành cho người mới nhận xưởng. **Cài đặt:** xem [README.md](README.md). File này hướng dẫn từ lúc cài xong tới khi có video đầu tiên để đăng YouTube.

## 1. Xưởng Phim làm được gì

**AI làm:** nghiên cứu chủ đề, viết kịch bản, lồng giọng (ElevenLabs), chia cảnh, vẽ ảnh (ChatGPT), dựng video (Remotion), soạn tiêu đề, mô tả, thẻ và ảnh bìa.

**Bạn làm:** đưa ý tưởng, **duyệt ở các chốt**, rồi tự tải video lên YouTube. AI không tự sang bước sau khi bạn chưa duyệt bước trước.

| Kiểu phim | Mã | Mô tả |
|---|---|---|
| Short giải thích | `short_giai_thich` | Video dọc 9:16, tối đa 3 phút: kể hoặc giải thích một ý, vào việc ngay trong 3 giây đầu |
| Video dài | `video_dai` | Video ngang 16:9, nhiều chương, kể sâu một chủ đề |
| Phim hoạt hình | `phim_hoat_hinh` | Ngang 16:9, 3–5 phút: người dẫn và các nhân vật nói thoại, mỗi vai một giọng |
| Tái sinh giả định | `tai_sinh_gia_dinh` | Ngang 16:9, 7–22 phút, truyện "bạn" quay lại tuổi đi học. Đang thử nghiệm |

## 2. Chọn trợ lý AI để lái xưởng

Mở thư mục xưởng bằng **Cursor**, rồi trò chuyện với trợ lý trong khung **Claude Code** hoặc khung **Codex** (extension ChatGPT).

| | **Claude Code** (khuyên dùng) | **Codex** (ChatGPT) |
|---|---|---|
| Tài khoản cần có | Claude gói trả phí + ChatGPT Plus (để vẽ ảnh) + ElevenLabs | ChatGPT Plus + ElevenLabs |
| Lệnh gõ tắt `/make-script`… | Có | Không: nhắn bằng lời (mục 4C) |
| Ứng dụng chế độ đơn giản (4 nút tự chạy) | Có | Không: dùng chế độ chuyên gia để xem và duyệt |
| Mức độ đã chạy thật | Đã làm nhiều video, nhiều kênh | Mới hỗ trợ, có thể còn chỗ vướng |

Codex tự đọc file `AGENTS.md` khi mở xưởng, nên hiểu luật và quy trình mà không cần bạn giải thích.

## 3. Lần đầu: tạo kênh

1. Bấm đúp biểu tượng **Xưởng Phim** để mở ứng dụng (http://localhost:4321). Vào mục **Khóa API**, nhập khóa ElevenLabs.
2. **Tạo kênh**, chọn một trong hai cách:
   - **Trong ứng dụng:** bấm **Tạo kênh**, rồi trả lời trình hướng dẫn: tên kênh, khán giả, giọng điệu, xưng hô, giọng đọc, phong cách hình, lịch đăng. Xem lại rồi bấm **Tạo kênh**; bấm nút này là duyệt chốt **P0** (hồ sơ kênh).
   - **Nhắn trợ lý:**
     - Claude Code: `/new-project kenh_cua_toi "Kênh Của Tôi"`
     - Codex: *"Tạo kênh mới mã kenh_cua_toi, tên Kênh Của Tôi, theo file .claude/commands/new-project.md. Hỏi tôi từng bước."*

     Trợ lý hỏi từng bước. Xong thì bạn duyệt P0: bấm trong ứng dụng, hoặc nhắn *"Tôi duyệt P0 cho kenh_cua_toi"*.
3. **Mã kênh, mã tập:** chữ thường, không dấu, nối bằng gạch dưới. Ví dụ `kenh_cua_toi`, `ep01_vi_sao_bau_troi_xanh`.
4. **Giọng đọc:** chưa biết chọn giọng nào thì nhắn trợ lý *"Liệt kê các giọng tiếng Việt của ElevenLabs và gợi ý 3 giọng hợp với kênh"*.
5. **Luật riêng của kênh:** ghi vào `projects/<mã kênh>/rules.md` những điều AI phải luôn theo. Ví dụ: "không nói chuyện chính trị", "mỗi Short dài 40–60 giây".

## 4. Làm một video

### Các bước và chốt duyệt

Mọi file của một tập nằm trong `projects/<mã kênh>/episodes/<mã tập>/`.

| Chốt | AI làm ra | Bạn kiểm gì trước khi duyệt |
|---|---|---|
| **G0** | `00_input_brief.md`: ý tưởng, kiểu phim, thời lượng | Đúng ý mình chưa |
| **G1** | `01_research_or_dna.md`: hồ sơ nghiên cứu | Số liệu có nguồn chưa, có gì sai không |
| **G2** | `02_script_voice.md`: kịch bản | Đọc to thử, có đúng giọng kênh không. **Duyệt trước khi lồng tiếng** |
| — | Giọng đọc trong `assets/voice/` | Nghe thử, có chữ nào đọc sai không |
| **G3** | `03_storyboard.json` và `03_broll_prompts.md`: chia cảnh, lời nhắc vẽ ảnh | Cảnh có hợp lời không. **Duyệt trước khi tốn lượt vẽ ảnh** |
| — | Ảnh trong `assets/broll/` | Có ảnh nào lỗi không: chữ lạ, sai nhân vật… |
| **G4** | Video trong `renders/` | Xem hết video |
| **G5** | `04_youtube_seo.md` và 3 ảnh bìa trong `renders/thumbs/` | Chọn một tiêu đề và một ảnh bìa |

### 4A. Ứng dụng, chế độ đơn giản (cần Claude Code)
1. **Gửi ý tưởng.** AI nghiên cứu rồi viết kịch bản. Ô *Học theo một video mẫu* cần gói Gemini; không có thì để trống.
2. Đọc kịch bản, rồi bấm **Duyệt kịch bản** (hoặc ghi yêu cầu sửa). AI lồng tiếng, chia cảnh, vẽ ảnh và dựng bản nháp.
3. Xem bản nháp, rồi bấm **Xuất bản** (hoặc ghi yêu cầu sửa). AI dựng bản cuối, soạn gói đăng và làm 3 ảnh bìa.
4. Chọn tiêu đề và ảnh bìa, bấm **Chốt gói đăng**, rồi tải lên YouTube (mục 6).

### 4B. Claude Code, gõ lệnh từng bước
```
/new-ep ep01_ten_tap "Tên tạm" --format short_giai_thich
```
| Bước | Gõ hoặc nhắn | Rồi duyệt |
|---|---|---|
| 1 | Nhắn *"Giúp tôi điền brief cho ep01_ten_tap: ý tưởng là …"* | `/approve ep01_ten_tap G0` |
| 2 | `/research ep01_ten_tap` | `/approve ep01_ten_tap G1` |
| 3 | `/make-script ep01_ten_tap` | `/approve ep01_ten_tap G2` |
| 4 | Nhắn *"Lồng tiếng cho ep01_ten_tap"* | nghe thử |
| 5 | `/build-storyboard ep01_ten_tap` | `/approve ep01_ten_tap G3` |
| 6 | Nhắn *"Vẽ ảnh cho ep01_ten_tap"* | xem ảnh |
| 7 | `/render ep01_ten_tap` (bản nháp), xem và góp ý sửa, rồi `/render ep01_ten_tap --final` | `/approve ep01_ten_tap G4` |
| 8 | `/pack-seo ep01_ten_tap`, rồi nhắn *"Làm 3 ảnh bìa cho ep01_ten_tap"* | `/approve ep01_ten_tap G5` |

### 4C. Codex, nhắn bằng lời
Mỗi bước gửi một tin nhắn, đợi Codex làm xong và báo lại rồi mới nhắn bước sau. Sao chép rồi đổi `ep01_ten_tap` thành mã tập của bạn:

1. *"Tạo tập mới ep01_ten_tap, tên tạm 'Tên tạm', kiểu phim short_giai_thich, theo .claude/commands/new-ep.md."*
2. *"Giúp tôi điền brief cho ep01_ten_tap: ý tưởng là …"* Đọc `00_input_brief.md` rồi duyệt **G0**.
3. *"/research ep01_ten_tap"* Đọc hồ sơ rồi duyệt **G1**.
4. *"/make-script ep01_ten_tap"* Đọc kịch bản rồi duyệt **G2**.
5. *"Lồng tiếng cho ep01_ten_tap."* Nghe thử các file trong `assets/voice/`.
6. *"/build-storyboard ep01_ten_tap"* Xem rồi duyệt **G3**.
7. *"Vẽ ảnh cho ep01_ten_tap."* Bước này lâu, có thể phải đợi khi hết lượt vẽ.
8. *"/render ep01_ten_tap"* Xem bản nháp. Ổn thì nhắn *"/render ep01_ten_tap --final"*, xem lại rồi duyệt **G4**.
9. *"/pack-seo ep01_ten_tap"* rồi *"Làm 3 ảnh bìa cho ep01_ten_tap."* Chọn tiêu đề và ảnh bìa, rồi duyệt **G5**.

**Mẹo khi dùng Codex:**
- Dùng chế độ **Agent**, là chế độ cho phép Codex sửa file và chạy lệnh. Khi Codex xin quyền chạy lệnh hoặc dùng mạng, bấm **cho phép**.
- Codex làm sai luật thì nhắn: *"Đọc lại AGENTS.md và STUDIO_RULES.md rồi làm lại bước này."*
- Ở bước nghiên cứu, kiểm kỹ nguồn của từng số liệu trước khi duyệt G1.

## 5. Duyệt chốt

Ba cách duyệt, chọn cách nào cũng được:
- **Trong ứng dụng:** mở tập, bấm **Duyệt** hoặc **Trả về** (kèm ghi chú cần sửa gì).
- **Claude Code:** `/approve ep01_ten_tap G2`, có thể thêm ghi chú sau mã chốt.
- **Nhắn rõ ràng:** *"Tôi duyệt G2 cho ep01_ten_tap"*, hoặc *"Trả về G2 cho ep01_ten_tap: câu mở dài quá, rút còn một câu"*. Trợ lý ghi nguyên văn câu của bạn vào file.

AI **không bao giờ tự duyệt**. Chốt trước chưa duyệt thì bước sau không chạy. Sửa lại một file đã duyệt thì nó quay về trạng thái chờ duyệt, và các bước sau phải duyệt lại.

## 6. Đăng lên YouTube

- **Video:** `renders/<mã tập>_vN_master.mp4`, là bản cuối đã chuẩn âm lượng.
- **Ảnh bìa:** `renders/thumbs/thumb_<số>.jpg`, là ảnh bạn chọn ở G5.
- **Tiêu đề, mô tả, thẻ, bình luận ghim:** chép từ `04_youtube_seo.md`.
- Nếu video có giọng hoặc hình AI trông như thật, bật khai báo **"Nội dung bị thay đổi hoặc tổng hợp"**. Khai báo đúng mục **"Dành cho trẻ em"**.

## 7. Chi phí và hạn mức

- **ElevenLabs:** tính theo số ký tự lời đọc; video càng dài càng tốn.
- **ChatGPT Plus:** số ảnh vẽ được bị giới hạn theo giờ. Video dài cần nhiều ảnh nên có thể phải đợi vài giờ mới vẽ tiếp được.
- **Claude / ChatGPT:** mỗi bước dùng một phần hạn mức của gói bạn đang dùng.
- Xem số dư ở trang tài khoản của từng dịch vụ.

## 8. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trợ lý báo không tìm thấy `agy` / Gemini | Chỉ hai việc cần Gemini, vì phải xem video và nghe tiếng: bóc cách làm của video mẫu (chế độ A) và AI xem lại bản dựng. Không có Gemini thì làm video theo chủ đề (chế độ B, mặc định) và tự xem lại bản dựng. Các bước khác không cần Gemini |
| Hết lượt vẽ ảnh | Đợi vài giờ rồi nhắn *"Vẽ nốt ảnh còn thiếu cho ep…"* |
| Lỗi ở bước lồng tiếng | Kiểm tra khóa ElevenLabs trong ứng dụng và số ký tự còn lại của gói |
| Codex báo bị chặn quyền hoặc lỗi mạng | Lồng tiếng, vẽ ảnh và cài thư viện đều cần mạng. Bấm cho phép khi Codex hỏi, hoặc chọn chế độ Agent có toàn quyền (full access) |
| Nút 🤖 trong ứng dụng báo "Không tìm thấy Claude Code" | Bạn đang dùng Codex: làm theo mục 4C |
| Lần dựng đầu báo lỗi trình duyệt hoặc font | Cần có mạng. Nhắn trợ lý chạy `cd studio_remotion && npx remotion browser ensure` |
| Trang ứng dụng báo "Mất kết nối" | Bấm đúp `Xuong-Phim.cmd` để mở lại |
| `git pull` báo lỗi | Nhắn trợ lý: *"Cập nhật xưởng bằng git pull, giữ nguyên thay đổi của tôi"* |

## 9. Cập nhật và sao lưu

- **Lấy bản mới của xưởng:** chạy `git pull` trong thư mục xưởng. Kênh của bạn nằm trong `projects/`, không bị ghi đè.
- **Video, giọng, ảnh** (`assets/`, `renders/`) không nằm trong git. Hãy tự sao lưu ra ổ ngoài hoặc Google Drive.
- **Khóa API** lưu mã hóa trong `.secrets/`. Không gửi cho ai, không đưa lên mạng.

## 10. Muốn tìm hiểu sâu hơn

- `STUDIO_RULES.md`: luật chung của xưởng (chốt duyệt, chuẩn tiêu đề, thời lượng, bản quyền).
- `HUONG_DAN.md`: hướng dẫn từng màn hình của ứng dụng.
- `_workflows/skills/`: quy trình chi tiết từng công đoạn mà AI làm theo.
- `formats/`: thông số và luật của từng kiểu phim.
