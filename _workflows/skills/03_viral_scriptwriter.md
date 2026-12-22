# Skill 03 — Biên kịch thu âm cuốn hút (Viral Scriptwriter)

> **Đường dẫn:** `<thư_mục_tập>` = `projects/<dự_án>/episodes/<ep_id>/` (lấy bằng `node _workflows/bin/studio.mjs where <ep_id>`). Các lệnh `studio.mjs` và script trong `pipelines/` nhận thẳng mã tập. Hồ sơ kênh và luật riêng của dự án: `projects/<dự_án>/project.json`, `rules.md`. Thông số và luật của kiểu phim: `formats/<format_id>/format.json`, `rules.md` (`format_id` trong brief; brief cũ: `short` = `short_giai_thich`, `long` = `video_dai`).

| | |
|---|---|
| **Người thực thi** | Claude Code |
| **Gọi bởi** | `/make-script <ep_id>` |
| **Đầu ra** | `<thư_mục_tập>/02_script_voice.md` |
| **Chốt sau đó** | **G2 — bắt buộc duyệt trước khi thu âm** |

## Mục tiêu

Viết một kịch bản **để nghe**, không phải để đọc: người xem không thể bỏ đi vì luôn có một câu hỏi đang treo, mỗi câu đọc trôi trong một hơi, và mọi khẳng định đều đứng trên số liệu đã kiểm chứng. Giọng văn là **tiếng Việt nói tự nhiên** — không mùi dịch máy, không sáo rỗng. Kênh nói ngôn ngữ khác (brief `language`, vd `en`): viết thẳng bằng ngôn ngữ đó như người bản xứ nói — xem mục **"Kênh không nói tiếng Việt"** cuối file.

---

## Bước 0 — Kiểm tra đầu vào (dừng nếu không đạt)

| # | Kiểm tra | Không đạt thì |
|---|---|---|
| 0.1 | `studio.mjs gate <ep_id> --require G0,G1` thoát mã 0 | Dừng, báo chủ kênh chốt nào chưa duyệt |
| 0.2 | Đọc đủ: brief (00), hồ sơ (01), DNA (`dna_file` trong 01 hoặc `dna_ref` trong brief) nếu có | Thiếu DNA không sao — dùng khung mặc định (Bước 3) |
| 0.3 | Giọng điệu, xưng hô, CTA: lấy từ brief, rồi tới hồ sơ kênh `project.json` của dự án (`channel.*`) | Cả hai đều trống → **hỏi chủ kênh** trước khi viết (không tự bịa giọng kênh) |
| 0.4 | `target_duration_sec` có trong brief | Không có → hỏi chủ kênh |
| 0.5 | `02_script_voice.md` đã có nội dung thật (không còn `[VÍ DỤ]`) và `gate_status` ≠ `draft` | Hỏi chủ kênh: viết lại từ đầu hay sửa bản hiện có |

## Bước 1 — Lời hứa, thông điệp, cảm xúc

Viết ra (điền vào mục "Lời hứa & thông điệp"):
- **Lời hứa:** người xem nhận được gì nếu xem hết (cụ thể, kiểm chứng được).
- **Thông điệp cốt lõi:** 1 câu duy nhất.
- **Hành trình cảm xúc:** vd *tò mò → bất ngờ → lo lắng → nhẹ nhõm → muốn hành động*.

**Shorts tạo mới:** áp dụng mục 1 [luật kiểu phim Short](../../formats/short_giai_thich/rules.md). Chỉ chọn **một lời hứa chính**; nếu tiêu đề dự kiến hỏi về tác giả bài thơ thì hook phải mở đúng câu hỏi đó, không dẫn sang một câu chuyện chiến thuật khác rồi đến cuối mới nhắc tác giả.

## Bước 2 — Ngân sách lời

- Tổng âm tiết ≈ `target_duration_sec × speech_rate_sps` (mặc định 3,8 âm tiết/giây). Ví dụ 600 s → ~2.280 âm tiết.
- Chia ngân sách theo cấu trúc (Bước 3). Hook chiếm ≤ 5% nhưng tốn công nhiều nhất.

## Bước 3 — Khung cấu trúc

**Có DNA:** ánh xạ `structure[]` (theo %) vào các chương; áp `retention_devices` và `verbal_bridges` vào đúng vị trí %. Ghi "Khung cấu trúc: DNA `<dna_id>`".

**Không có DNA — khung mặc định (video dài):**

| Phần | % thời lượng | Nhiệm vụ |
|---|---|---|
| Hook | 0–3% (≤ 15 s) | Gây tò mò + lời hứa |
| Đặt cược | 3–10% | Vì sao chuyện này quan trọng với *bạn*; mở vòng lặp lớn |
| Chương 1…n (3–5 chương) | 10–85% | Mỗi chương: câu hỏi → bằng chứng → mini-payoff → câu bắc cầu sang chương sau |
| Đảo chiều / phản biện | 85–92% | Góc nhìn ngược, độ phức tạp thật — tăng độ tin cậy |
| Kết + CTA | 92–100% | Đóng vòng lặp lớn, chốt thông điệp, dẫn sang video kế tiếp |

**Shorts (≤ 180 s):** Hook ≤ 2 s → 1 ý duy nhất → payoff → vòng lặp về câu đầu (để xem lại).

## Bước 4 — Hook (viết 3 phương án, chọn 1)

Viết 3 hook thuộc **3 loại khác nhau** (result-first, câu hỏi nghịch lý, đặt cược, phủ định niềm tin, cold open câu chuyện…). Chọn 1 đưa vào bảng, 2 cái còn lại vào mục "Phương án hook dự phòng".

Luật hook:
- **Câu đầu tiên ≤ 12 âm tiết**, tạo khoảng trống tò mò trong 3 giây đầu.
- Video dài: lời hứa được nói rõ **trước giây 15**. Shorts tạo mới theo kế hoạch 0–3 s bên dưới.
- **Không** chào hỏi, giới thiệu kênh hay "hôm nay chúng ta sẽ…" trước hook. Nếu cần chào, đặt sau hook, ≤ 1 câu.
- Hook phải **đúng** với nội dung — không hứa điều video không trả lời.
- Hình ảnh của hook (cột Gợi ý hình ảnh) phải tự nó gây tò mò kể cả khi tắt tiếng.

**Riêng Shorts tạo mới — kiểm 0–3 giây (luật Short mục 1):**

- Với cả 3 phương án, đọc thử ở nhịp giọng thật để chọn phương án đưa hành động/chi tiết bất thường lên sớm nhất. Mục tiêu nghe trọn ý gây tò mò ≤ 2 s, chậm nhất 3 s; không chỉ đếm độ dài cả khối B01. Tên/chức danh có thể đặt sau hành động, không kéo dài câu để giới thiệu đủ nhân vật.
- Trong mục **"Kế hoạch 0–3 giây"** của file 02, ghi thoại, hình và chữ theo 0–1 / 1–2 / 2–3 s; nêu cụm gây tò mò và mốc kết thúc **ước lượng**. Sau thu âm, skill 04 kiểm lại bằng timing thật và ghi kết quả ở storyboard.
- Hình mở cho thấy hành động/kết quả cụ thể. Chữ chọn một cách: headline ngắn hoặc phụ đề theo cụm; nhãn tên không bắt buộc. Không viết cả câu dẫn dài thành 3–4 dòng trên ảnh.
- Ví dụ rút gọn: "Để giữ nước, Lý Thường Kiệt lại đem quân đánh sang nước Tống trước" → "Đánh sang Tống trước, để giữ nước." Chỉ dùng chi tiết có `[F#]`; không thêm từ tuyệt đối hay quân số để làm câu sốc hơn.

## Bước 5 — Vòng lặp tò mò (open loops)

- **≥ 3 vòng lặp**, ghi vào bảng "Vòng lặp tò mò" (mở ở khối nào, đóng ở khối nào).
- Vòng lặp **lớn nhất** đóng sau **70%** thời lượng.
- Luôn **mở vòng mới trước khi đóng vòng cũ** — không có quãng nào người xem "hết lý do để xem tiếp".
- Video dài: cứ **45–60 giây** phải có một re-hook (câu hỏi mới, tease, đảo chiều). Đổi cách diễn đạt mỗi lần — không lặp "Nhưng điều thú vị nhất là…".

## Bước 6 — Viết lời: luật ngôn ngữ nói

**Nhịp & hơi thở**
- Câu trung bình **≤ 20 âm tiết**; không câu nào **> 30 âm tiết**. Câu dài thì tách.
- Một câu một ý. Xen câu rất ngắn (2–5 âm tiết) để tạo nhịp và nhấn mạnh.
- Dùng `[ngừng]` trước điều quan trọng (≤ 1 lần mỗi khối).
- Khối thoại: 1–3 câu, **≤ 60 âm tiết** (~15 giây) — mỗi khối sẽ thành 1–4 cảnh.

**Tự nhiên, cụ thể**
- Nói với **một người** ("bạn"), xưng hô đúng giọng kênh, nhất quán toàn bài.
- Động từ mạnh, chủ ngữ rõ. Tránh bị động "được … bởi" và danh từ hóa "việc + động từ".
- Cụ thể thay cho trừu tượng: con số, tên, địa điểm, ví dụ đời sống Việt Nam.
- Số đọc lên phải dễ nghe: làm tròn khi được phép ("gần 3 triệu", không "2.947.312"); năm và số quan trọng giữ chính xác.
- Tên riêng nước ngoài khó đọc → ghi cách đọc ở cột Ghi chú.
- Viết cho tai: không viết tắt, không ngoặc đơn, không ký hiệu (%, &, →) trong cột Thoại đọc — viết bằng chữ ("phần trăm").

**DANH SÁCH CẤM** (sáo rỗng / mùi dịch máy — có là phải viết lại):

| Cấm | Vì sao / thay bằng gì |
|---|---|
| "Xin chào các bạn, chào mừng quay trở lại với kênh…" ở đầu video | Giết hook. Vào thẳng vấn đề |
| "Trong thế giới ngày nay", "Trong thời đại 4.0", "Trong bối cảnh…" | Rỗng. Nêu sự kiện cụ thể |
| "Hãy cùng khám phá / tìm hiểu nhé", "Cùng mình tìm hiểu…" | Báo trước thay vì làm. Nói luôn điều đầu tiên |
| "Bạn có biết rằng…?" làm câu mở | Cũ mòn. Nêu thẳng điều bất ngờ |
| "đóng vai trò quan trọng", "một cách đáng kinh ngạc", "vô cùng", "cực kỳ" (lạm dụng) | Tính từ thay cho bằng chứng. Đưa số liệu |
| "hành trình", "bí mật đằng sau", "cách mạng hóa", "bùng nổ", "thay đổi cuộc chơi" | Sáo rỗng marketing |
| "Không chỉ… mà còn…" lặp lại | Mẫu câu dịch — tối đa 1 lần cả bài |
| "Điều này cho thấy rằng", "Có thể thấy rằng", "Đáng chú ý là" | Thừa. Nói luôn kết luận |
| Chuỗi mở câu "Ngoài ra,", "Hơn nữa,", "Mặt khác,", "Bên cạnh đó," | Văn viết. Dùng "Còn nữa", "Nhưng", "Vậy thì" hoặc bỏ |
| "một trong những … nhất" | Né tránh. Nói rõ hạng mấy, theo ai |
| "Ở cuối ngày", "Nói một cách khác", "Điều đó nói rằng" | Dịch từng chữ từ tiếng Anh |
| "Việc sử dụng X giúp…" | Danh từ hóa. → "Dùng X thì…" |
| "Tóm lại," ở đoạn kết | Báo hiệu "hết rồi, tắt được rồi". Kết bằng ý mạnh nhất |
| "Đừng quên like, share, subscribe" đọc liền một hơi | CTA phải có lý do: xem tiếp để được gì |

## Bước 7 — Cột Gợi ý hình ảnh & Chữ trên màn hình

- **Mọi khối** có Gợi ý hình ảnh: người xem *thấy* gì (minh họa trực tiếp hay ẩn dụ), ưu tiên thứ dựng được bằng AI/stock/quay màn hình.
- Nhịp hình: dự tính đổi hình mỗi 2–4 giây (theo DNA nếu có) — khối 15 giây cần 3–5 ý hình.
- **Chữ trên màn hình ≤ 7 từ**, chỉ từ khóa/số liệu, `—` nếu không có. Không lặp nguyên câu đang đọc.
- Cột Chương: nhãn ngắn (≤ 40 ký tự), các khối cùng chương ghi giống hệt nhau.

## Bước 8 — Liêm chính dữ kiện

- Mọi số liệu/khẳng định thực tế phải có mã **`[F#]`** ở cột Ghi chú, khớp bảng B2 của file 01. Điền "Bản đồ số liệu".
- **Không thêm số liệu mới** không có trong hồ sơ. Cần thêm → ghi vào "Câu hỏi cho chủ kênh" khi bàn giao.
- Số liệu `⚠ chưa kiểm chứng` → không dùng, hoặc nói rõ mức chắc chắn ("theo một khảo sát nhỏ…").

## Bước 9 — Chế độ A: bảo đảm nguyên bản

Nếu có `raw_ref/transcript.txt`:

```bash
node _workflows/bin/studio.mjs overlap <thư_mục_tập>/02_script_voice.md <thư_mục_tập>/raw_ref/transcript.txt --n 8
```

Phải **0 đoạn trùng**. Có trùng → viết lại khối đó bằng ý và lời của mình, chạy lại. Không có transcript → ghi rõ trong bàn giao rằng chưa kiểm được trùng lặp.

## Bước 10 — CTA

- **Giữa video:** nhẹ, đặt ngay sau mini-payoff đầu tiên, gắn với giá trị ("nếu thấy phép thử này hữu ích…").
- **Cuối video:** dẫn sang video kế tiếp với một lý do cụ thể; khối cuối dài đủ **5–20 giây** cho màn hình kết thúc.
- Dùng CTA chuẩn của kênh (hồ sơ kênh `project.json` của dự án (`channel.*`)) nếu đã có.

## Bước 11 — Đo & tinh chỉnh

```bash
node _workflows/bin/studio.mjs estimate-timing <ep_id> --dry
```

- Lệch mục tiêu > ±10% → cắt/thêm nội dung (không chỉnh tốc độ đọc để ăn gian).
- Điền `estimated_duration_sec`, `syllables`, `target_duration_sec` vào frontmatter.

## Bước 12 — Ghi file & tự kiểm

Ghi `02_script_voice.md` theo đúng khuôn (bảng cột: `ID | Chương | Thoại đọc | Gợi ý hình ảnh | Chữ trên màn hình | Ghi chú`; ID `B01…` liên tục; không ký tự `|` hay xuống dòng trong ô; xóa mọi `[VÍ DỤ]`). Frontmatter: `gate_status: review`, `produced_by: Claude (skill 03)`, `dna_ref`, `updated`.

**Có phụ đề từng cụm** (brief `voice: tts`): ghi thêm `<thư_mục_tập>/subtitle_compounds.txt` — mỗi dòng một từ ghép / tên riêng / cụm cố định có trong cột Thoại đọc mà phụ đề **không được ngắt đôi** (vd `hạm đội`, `Trần Hưng Đạo`, `chìm nghỉm`; cụm dài nhất 4 âm tiết). `audio_sync.py` dùng file này để đánh dấu `join_next` (xem `pipelines/README.md`). Sửa lời kịch bản thì cập nhật file này.

Đánh dấu **từng ô** của mục "Tự kiểm" sau khi thật sự kiểm — ô nào không đạt thì sửa, không được đánh dấu bừa.

## Kênh không nói tiếng Việt (brief `language` ≠ `vi`, vd `en`)

Ngôn ngữ lời thoại: brief `language` → `project.json → channel.language` → `vi`. Mọi bước ở trên vẫn áp dụng, với các điểm thay/thêm sau:

| Bước | Thay đổi |
|---|---|
| Mục tiêu | Viết **thẳng** bằng ngôn ngữ của kênh, giọng người bản xứ nói (tiếng Anh: giọng Mỹ, trừ khi hồ sơ kênh ghi khác). Không viết tiếng Việt rồi dịch. |
| 2, 6, 11 | Vẫn đo bằng **âm tiết** — công cụ tự đếm âm tiết tiếng Anh: `studio.mjs syllables "<câu>" --lang en`, `studio.mjs syllables <ep_id>` (từng khối). Giữ nguyên giới hạn: câu đầu ≤ 12 âm tiết, câu trung bình ≤ 20, không câu nào > 30, khối ≤ 60. Tốc độ mặc định 3,8 âm tiết/giây; sau tập đầu lấy tốc độ thật `audio_sync.py` in ra. |
| 6 | Dấu ngừng `[pause]` (công cụ hiểu cả `[ngừng]`). Ví dụ đời sống lấy theo khán giả của kênh (`channel.audience`), không mặc định Việt Nam. Năm để dạng số (1666); phần trăm, đơn vị viết bằng chữ ("percent"). Dùng dạng rút gọn tự nhiên của văn nói ("I'm", "didn't"). Tên riêng khó đọc ghi cách đọc ở cột Ghi chú. |
| 6 — danh sách cấm thêm (tiếng Anh) | "Hey guys, welcome back…" trước hook · "Have you ever wondered…", "Did you know…" làm câu mở · "In today's (fast-paced) world" · "Let's dive in", "Buckle up", "Without further ado" · "game-changer", "revolutionary", "the secret behind", "journey" · "It's important to note", "Interestingly," lặp lại · "In conclusion", "To sum up" ở đoạn kết · "Smash that like button" đọc liền một hơi. |
| 7 | Chữ trên màn hình bằng ngôn ngữ của kênh, ≤ 7 từ. Cột Gợi ý hình ảnh và Ghi chú viết tiếng Việt được (cho chủ kênh và storyboard). |
| 9 | `studio.mjs overlap` tự so theo **từ** và tính **âm tiết** tiếng Anh — ngưỡng vẫn là 8 âm tiết của luật lõi. |
| 12 | `subtitle_compounds.txt` không bắt buộc (tiếng Anh đã viết tách từng từ). Chỉ cần khi có tên riêng nhiều chữ không được ngắt dòng phụ đề (vd `Isaac Newton`). |

**Bản dịch cho chủ kênh duyệt** (khi `rules.md` của dự án yêu cầu duyệt bằng tiếng Việt):
- Bảng kịch bản thêm cột **`Dịch tiếng Việt`** ngay sau `Thoại đọc`: `| ID | Chương | Vai | Thoại đọc | Dịch tiếng Việt | Gợi ý hình ảnh | Chữ trên màn hình | Ghi chú |` (bỏ cột `Vai` nếu cả bài một giọng). Công cụ lồng tiếng, đo giọng và dựng chỉ đọc cột `Thoại đọc`; tên cột dịch không được bắt đầu bằng "Thoại".
- Dịch **đúng nghĩa từng câu**, tự nhiên, không tóm tắt, không bỏ câu. Chơi chữ, thành ngữ, miếng hài khó dịch: dịch nghĩa rồi giải thích ngắn trong ngoặc, vd "(chơi chữ: …)". Chữ trên màn hình dịch trong cùng ô, sau dấu "· Chữ: …".
- Các mục khác của file (lời hứa, kế hoạch 0–3 giây, vòng lặp tò mò, hook dự phòng, câu hỏi cho chủ kênh) viết tiếng Việt; câu tiếng Anh trích trong đó kèm nghĩa trong ngoặc.

**Thoại nhiều vai** (kiểu phim hoạt hình, hoặc `rules.md` của dự án yêu cầu): thêm cột `Vai` trước `Thoại đọc`. Mỗi khối một người nói; tên vai viết đúng như trong `tts_voices` của brief (công cụ lồng tiếng chọn giọng theo tên vai). Vai `Narrator` / `Người dẫn` là người dẫn — phụ đề không gắn nhãn tên.
- **Vai chỉ có trong tập này** (vd nhân vật lịch sử, không có trong `tts_voices` của brief): chọn giọng trong kho `project.json → voice.guest_voices` theo tuổi, giới, tính cách của vai, rồi ghi vào frontmatter kịch bản một dòng `tts_voices: "Archimedes=<voice_id>; King Hiero=<voice_id>"` (cùng dạng của brief; không sửa brief). Hai vai cùng xuất hiện không dùng chung một giọng. Kho trống thì chọn bằng `uv run pipelines/elevenlabs_tts.py voices --mine` và ghi rõ giả định. Mọi tên trong cột `Vai` phải có giọng ở brief hoặc ở dòng này — thiếu là công cụ lồng tiếng dừng.

**Chỉ đạo diễn xuất** (không bắt buộc; giọng ElevenLabs `eleven_v3`/`eleven_v4`): thêm cột `Diễn` ngay trước `Thoại đọc`, mỗi khối một chỉ dẫn ngắn bằng tiếng Anh, không ngoặc vuông (vd `deadpan, dry comedic narrator` · `grumpy, whining like an annoyed customer` · `proud, heroic, powerful voice` · `soft, warm, slow`); không cần thì ghi `—`. Đổi cách diễn giữa chừng → tách khối. Công cụ gửi chỉ dẫn cho máy đọc nhưng không đưa vào phụ đề và không tính âm tiết. **Không viết chỉ dẫn vào cột `Thoại đọc`.** Tránh chỉ dẫn dạng câu nối ("sighs, then deadpan"): máy có lúc đọc to cả chỉ dẫn; tiếng thở dài dễ nuốt mất chữ cuối câu ngắn (ep21: "Vẫn còn cọc" nghe thành "cao") → câu ngắn mà chữ cuối là ý chính thì dùng chỉ dẫn nói rõ chữ (`flat, disappointed, clear enunciation`). Ghép giọng bằng `audio_sync.py --level -18` (và `--pause Bxx=giây` cho khoảng lặng).

## Bàn giao

Báo chủ kênh: thời lượng ước lượng, số khối, 3 open loop chính, hook đã chọn (và 2 phương án dự phòng), mọi giả định, câu hỏi cần chủ kênh trả lời. Với Shorts mới, thêm cụm gây tò mò, thời điểm dự kiến nghe trọn và phương án hình/chữ 0–3 s. Nhắc: **duyệt G2 trước khi thu âm** (`/approve <ep_id> G2`); khuyến nghị thu theo từng khối `assets/voice/B01.wav`, `B02.wav`… Trước khi bàn giao, `/make-script` giao vai trò `soat_kich_ban` soát kịch bản (mục 5 của lệnh) — báo kết quả soát; AI soát không thay chủ kênh duyệt G2.
