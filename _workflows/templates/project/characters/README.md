# Nhân vật của dự án

> **HƯỚNG DẪN:** mỗi bộ nhân vật / phong cách là một **kinh thánh** `char_<mô_tả>.md` + một thư mục ảnh tham chiếu cùng tên `char_<mô_tả>/`. Ghi đường dẫn kinh thánh vào `project.json → characters` (và `style.style_anchor_ref` nếu khối STYLE_ANCHOR nằm trong đó). Kênh không có nhân vật thì để trống thư mục này.
> **Cấm (luật lõi mục 7):** không mô tả giống người thật có thể nhận diện, không dùng nhân vật/thương hiệu có bản quyền, không chép ngoại hình nhân vật của kênh mẫu (chế độ A).

## Khung một kinh thánh nhân vật

Frontmatter: `char_id`, `status` (draft | review | approved — chỉ chủ kênh duyệt), `version`, `approved_by`, `approved_at`, `created`, `render_style`, `ref_dir`.

| Mục | Ghi gì | GỢI Ý |
|---|---|---|
| 1. Khuôn đầu và mặt | Hình khối, mắt, miệng, tỉ lệ | Càng ít chi tiết càng dễ giữ giống nhau qua nhiều ảnh |
| 2. Thân | Tỉ lệ đầu/thân, tay chân | Quy định rõ số ngón tay nếu vẽ tay |
| 3. Nét, màu, chất liệu | Độ dày nét, bảng màu (mã hex), chất liệu nền | Bảng màu 5–8 màu cố định |
| 4. Bối cảnh và máy quay | Góc máy, cỡ cảnh, ánh sáng | Một hai góc chuẩn để dựng nhanh |
| 5. Bảng vai — phục trang | Mỗi vai một dòng: dấu hiệu nhận ra, màu riêng | Nhân vật xuất hiện nhiều tập giữ **màu riêng cố định** |
| 6. Biểu cảm và ký hiệu | Bộ biểu cảm chuẩn | 6–8 biểu cảm là đủ |
| 7. Khối prompt (tiếng Anh) | **STYLE_ANCHOR** + **NEGATIVE** — skill 04 chép nguyên văn vào mọi prompt ảnh | Viết một lần, đừng sửa giữa chừng một tập |
| 8. Khác biệt với kênh mẫu | Kiểm trước khi duyệt (chế độ A) | Liệt kê từng điểm đã đổi |
| 9. Ảnh tham chiếu | `R1_turnaround` (xoay 360°), `R2_expressions` (biểu cảm), `R3_cast_<ep_id>` (bảng vai từng tập) | Mọi ảnh B-roll kèm R1/R2 + R3 của tập làm tham chiếu |

**VÍ DỤ:** `characters/char_nhan_vat_chinh_2d.md` + `characters/char_nhan_vat_chinh_2d/R1_turnaround.jpg`.
