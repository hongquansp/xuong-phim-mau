# templates_dna/ — Thư viện DNA video (dùng chung mọi dự án)

Mỗi file JSON ở đây là **công thức nhịp độ & bố cục** bóc tách từ một video thành công (skill 01). DNA ghi lại **cách làm**, không chứa lời thoại hay tài sản của video gốc, nên tái sử dụng được cho nhiều tập.

## Quy ước

- Tên file: `dna_<ngach>_<mo_ta_ngan>.json` — chữ thường, số, gạch dưới. `dna_id` trong file **trùng** tên file.
  Ví dụ: `dna_congnghe_so_sanh_3_san_pham.json`
- Schema: [`_workflows/schemas/dna.schema.json`](../_workflows/schemas/dna.schema.json). Dòng đầu mỗi file: `"$schema": "../_workflows/schemas/dna.schema.json"`.
- Kiểm tra: `node _workflows/bin/studio.mjs validate templates_dna/<file>.json`
- Một DNA chỉ vào thư viện sau khi chủ kênh duyệt **G1** của tập đã tạo ra nó.

## Cách dùng

| Ai | Dùng DNA để |
|---|---|
| Skill 03 (kịch bản) | `structure`, `hook`, `verbal_bridges`, `retention_devices` → khung kịch bản, vị trí open loop |
| Skill 04 (storyboard) | `pacing`, `template_type_mix`, `transitions`, `audio` → độ dài cảnh, chọn template, mật độ SFX |
| Skill 05 (Remotion) | `text_layout`, `visual_psychology` → bố cục chữ, chuyển động |
| Brief chế độ B | khai báo `dna_ref` để mượn nhịp của một DNA đã kiểm chứng |

## Mục lục

| File | Ngách | Định dạng | Video nguồn | Tin cậy | Đã dùng ở tập |
|---|---|---|---|---|---|
| [dna_khampha_doi_goc_nhin_short.json](dna_khampha_doi_goc_nhin_short.json) | Khám phá / "đổi góc nhìn" | Short 54 s | [Hà Mã Nũng Nịu](https://www.youtube.com/shorts/_nM_kaAX28Q) · 19,8 triệu lượt xem | high | ep01_mui_mua *(✅ G1 duyệt 2026-11-26 — tập đã xóa 2026-12-05 theo yêu cầu chủ kênh; DNA vẫn dùng được)* |
| [dna_kechuyen_nghichly_nhanvat_short.json](dna_kechuyen_nghichly_nhanvat_short.json) | Kể chuyện cơ chế qua nhân vật (lịch sử / khoa học) | Short 65 s | [Ricks Clips](https://www.youtube.com/shorts/7xS87iActkU) · 33,1 triệu lượt xem | high (2026-12-06: Antigravity xem trực tiếp video, cập nhật ở ep02_golf_ball_dimples) | ep02_coc_bach_dang · ep02_golf_ball_dimples *(⏳ chờ G1)* — DNA mặc định của 2 kênh đầu tiên của xưởng |
| [dna_kechuyen_phanthuong_cuolat_nhanh_short.json](dna_kechuyen_phanthuong_cuolat_nhanh_short.json) | Kể chuyện tình huống có phần thưởng + cú lật, kể rất nhanh trên cận cảnh đồ vật | Short 21 s | [Thế Giới Có Gì Hay?](https://www.youtube.com/shorts/Fh61X4g-68A) · 4,67 triệu lượt xem | medium (Claude: số đo cơ học + khung hình + phụ đề, không xem/nghe trực tiếp) | ep42_meo_nho_cung_dien *(✅ G1 duyệt 2026-12-17)* · ep43_rubik_mot_goc_lech *(cùng video mẫu)* |

**Tài liệu chung kèm thư viện** (không phải DNA): [khảo sát giờ đăng Shorts kênh Việt](2026-11-28_khao-sat-gio-dang-shorts-vn.md).

