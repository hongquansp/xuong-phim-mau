---
file: rules
format_id: tai_sinh_gia_dinh
updated: 2026-12-20
status: thử nghiệm — chủ kênh nhận kiểu phim 2026-12-20 ("Làm hướng bác sĩ cấp cứu lớp 1, nhận kiểu phim mới"), rồi đổi tuổi nhân vật ("Học sinh lớp 1, bé quá. Làm học sinh cấp 3 đi")
---

# Luật kiểu phim — Tái sinh giả định (hoạt hình kể chuyện)

> Tầng **kiểu phim**: đọc sau `STUDIO_RULES.md`, trước `rules.md` của dự án. Chỉ thêm hoặc siết luật lõi.
> Thông số máy đọc: [`format.json`](format.json) (16:9, 1920×1080, 30 fps, 420–1320 giây, mặc định 600, -14 LUFS).
> Học cách làm từ kênh IMPOSIVERSO (báo cáo và DNA nháp `dna_kechuyen_taisinh_tuoitho_long.json` ở `_workflows/plans/2026-12-20_kieu-phim-tai-sinh-gia-dinh/`). Chỉ học **cấu trúc và nhịp**, không chép gì của kênh gốc (mục 6).

## 1. Thông số & thời lượng

- Khổ ngang 16:9, 30 fps. **Tập thử đầu 8–10 phút** (video 8–9 phút của kênh gốc đã đạt 349–687 nghìn lượt xem; dài hơn chỉ khi tập thử giữ chân tốt). Không kéo dài bằng cảnh độn.
- ≥ 3 chương, mỗi chương ≥ 10 giây (`studio.mjs chapters`).
- **Tuổi quay về gần tuổi khán giả của kênh** để người xem tự đặt mình vào: kênh học sinh thì quay về cấp 2–3, không quay về mẫu giáo/lớp 1 (chủ kênh 2026-12-20: *"Học sinh lớp 1, bé quá. Làm học sinh cấp 3 đi"*).
- Một người dẫn đọc toàn bộ, kể cả thoại nhân vật (giữ hạn mức giọng). Thêm giọng nhân vật chỉ khi brief nói rõ và còn hạn mức.

## 2. Khung truyện 10 nhịp (bắt buộc)

Kể bằng **ngôi thứ hai "bạn", thì hiện tại**, từ đầu đến cuối. Bảng khối của kịch bản có thêm cột **Nhịp** (số 1–10) đặt trước cột "Thoại đọc".

| Nhịp | Tỉ lệ thời lượng | Phải có |
|---|---|---|
| 1. Mở lạnh | 0–3% | Khoảnh khắc nguy nhất của cao trào (không tóm tắt cả truyện): nhân vật lúc đi học, nơi chốn, hiểm nguy, một người sắp làm điều sai; dừng ở một câu hành động. |
| 2. Lời hứa | 3–4% | Trước giây 45, bằng lời riêng của kênh: nêu giả định ("Giả sử bạn được quay về… với bộ óc của…") và hứa giải thích vì sao một đứa học sinh làm được, rồi một câu đưa về điểm khởi đầu. Không chào, không giới thiệu kênh. |
| 3. Hồ sơ người lớn | 4–12% | Tuổi, nghề, **2–3 kỹ năng cụ thể** sẽ dùng lại, và **một chuyện đáng tiếc** của thời đi học (cái giá có thật trong "lần sống trước"). |
| 4. Tỉnh dậy | 12–17% | Chuyển bằng giấc ngủ; 3–5 chi tiết hoài niệm **đúng năm** (từ hồ sơ G1). |
| 5. Luật chơi | 17–18% | Nói thành tiếng: thân và tuổi lúc đi học (sức, quyền hạn, bố mẹ và thầy cô quản), óc người lớn, người lớn không tin lời một đứa học sinh. Tùy chọn một luật lật thêm. |
| 6. Leo thang | 18–73% | 4–6 tình huống, mỗi tình huống 1–3 phút: vấn đề → dùng một kỹ năng đã gieo → thắng nhỏ → người lớn vẫn gạt đi. Mở mỗi tình huống bằng số ngày còn lại tới ngày định mệnh. |
| 7. Cao trào | 73–89% | Ngày định mệnh: **lặp đúng hình và lời của cảnh mở đầu** rồi đi tiếp tới kết cục được sửa. |
| 8. Giải tỏa | 89–95% | Gia đình/người thân an toàn; nỗi tiếc ở nhịp 3 được trả lại. |
| 9. Dữ kiện thật | 95–98% (≥ 5% nếu cần) | 3–5 dữ kiện có mã `[F#]` liên quan cao trào (an toàn, khoa học, lịch sử), mở bằng một câu tách khỏi truyện ("Ngoài đời thật…"). |
| 10. Kêu gọi | 98–100% | Một câu hỏi bình luận có hai phía đều hợp lý + gợi video tiếp. Không xin đăng ký giữa truyện. |

- **Gieo — gặt:** mọi kỹ năng dùng ở nhịp 6–7 phải được gieo ở nhịp 3; mọi thứ gieo phải được dùng. AI soát kiểm mục này trước G2.
- Truyện là **giả định**: người dẫn nói rõ "giả sử", không trình bày hư cấu như chuyện thật. Giả định lịch sử: sự kiện, năm, nhân vật lịch sử theo hồ sơ G1; phần nhân vật chính làm là hư cấu và đoạn dữ kiện thật nói lại sử thật.
- Kiến thức nghề trong truyện (sơ cứu, an toàn, kỹ thuật) phải đúng theo hồ sơ G1 — người xem có thể làm theo.
- Hợp xem cả gia đình: không máu, không thi thể, không hướng dẫn việc nguy hiểm.

## 3. Chống "nội dung không chân thực" (siết thêm — bắt buộc)

Chính sách kiếm tiền của YouTube (từ 15/7/2025) không trả tiền cho nội dung "trông như làm từ một khuôn, gần như không khác nhau giữa các video", và nêu ví dụ đúng loại này: **kênh đăng truyện có lời dẫn chỉ khác nhau bề ngoài**. Kênh gốc đăng gần một video mỗi ngày theo một khuôn và bị tắt kiếm tiền sau khoảng một tháng nổi.

1. Mỗi tập khác tập trước ở **ít nhất 3/4**: nghề, chuyện đáng tiếc, kiểu cao trào, bối cảnh/thời. Brief ghi rõ khác ở đâu. Không làm tập chỉ đổi tên nghề.
2. Tối đa **2 tập/tuần** cho mỗi kênh.
3. Mỗi tập ≥ 3 dữ kiện thật đã kiểm chứng ở G1 (nhịp 9) — đây là giá trị thật của video.
4. Không lấy người thật làm "bộ óc"; không chọn nghề phạm tội, cờ bạc, lừa đảo làm nhân vật chính.
5. Giọng người dẫn cố định cả kênh. Nên dùng giọng chủ kênh thu khi có thể (dấu ấn riêng, giảm rủi ro bị coi là sản xuất hàng loạt).

## 4. Hình ảnh

- Phong cách vẽ theo kinh thánh nhân vật của dự án; dựng bằng **ảnh nền chi tiết không nhân vật** + **nhân vật tách lớp** (vẽ trên nền magenta `#FF00FF`, tách bằng `pipelines/cutout.py` → `assets/cast/`, dựng bằng khuôn `anim_scene`) — như `formats/phim_hoat_hinh/rules.md` mục 3.
- Nhân vật chính do kênh tự thiết kế, có **một màu nhận diện riêng** trong tập; có bảng vai trước khi vẽ cảnh. Bản thân lúc đi học và lúc lớn phải nhận ra là cùng một người (cùng màu, cùng nét).
- Dùng lại nền tối đa: mỗi nơi chốn một ảnh nền, đổi khung bằng chuyển động máy quay. Ước lượng cho 10 phút: 25–35 nền + 30–40 tư thế nhân vật.
- Thẻ thông tin **dựng bằng code** trên một màu nền riêng của kênh: đồng hồ, lịch đếm ngày, bản đồ kế hoạch (khuôn `battle_map`), "BƯỚC 1/2/3", số liệu (`stat_callout`), mốc thời gian (`timeline`).
- Nhãn chữ nhỏ cho năm, địa danh, đồ vật; bong bóng thoại do khuôn dựng vẽ. Ảnh AI không có chữ.
- Nhịp cắt theo DNA: mở lạnh ~5 cảnh/phút (ảnh dài, máy quay đẩy), giữa 11–14 cảnh/phút, cuối ~9 cảnh/phút.

## 5. Tiêu đề & ảnh bìa

- Tiêu đề theo mẫu câu hỏi giả định, hai biến số viết hoa: "Nếu bạn quay lại LỚP 10 với bộ óc của một BÁC SĨ?" — ≤ 60 ký tự, từ khóa ở nửa đầu.
- Ảnh bìa 1280×720, ≤ 5 từ, bố cục **riêng của kênh** — không dùng bố cục chia đôi người lớn ngủ "zzz" / đứa trẻ + chữ vàng "X TUỔI" của kênh gốc. Gợi ý: nhân vật lúc đi học ở giữa, cái bóng phía sau là người lớn làm nghề.
- Tùy chọn: một Short 45–60 giây trích nhịp 1–2 (mở lạnh + lời hứa) trỏ về video dài, duyệt cùng G5.

## 6. Không chép kênh gốc

Ngoài các điều cấm của chế độ A (luật lõi mục 2): không dùng tên/câu cửa miệng IMPOSIVERSO, không dùng nhân vật đầu tròn đen áo hoodie cam, không dịch câu cửa miệng nêu giả định và câu nối quay về đầu của kênh gốc, không chép hay dịch cốt truyện cụ thể và lời của bất kỳ video nào của kênh gốc (trận lũ và người bố, ván cược bóng đá, tên nhân vật…). Khung 10 nhịp và nhịp cắt là cách làm chung, được học.

## 7. Kiểm bản dựng

Như `formats/phim_hoat_hinh/rules.md` mục 5 (bản nén ≤ 100 MB cho người kiểm), thêm: cảnh cao trào khớp cảnh mở đầu; thẻ thông tin đúng số với lời dẫn; nhân vật chính đúng màu nhận diện ở mọi cảnh; chi tiết hoài niệm không sai thời.
