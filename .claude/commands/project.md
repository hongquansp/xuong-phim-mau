---
description: Xem các dự án con và dự án đang làm, hoặc chọn dự án đang làm (cho /new-ep và các lệnh không ghi mã tập)
argument-hint: [mã_dự_án]
---

<dau_vao>
$ARGUMENTS
</dau_vao>

**Có mã dự án** → `node _workflows/bin/studio.mjs project <mã>` (lưu `.studio/current_project`). Mã sai → lệnh in danh sách dự án hiện có; báo lại chủ kênh.

**Không có mã** → chạy:

```bash
node _workflows/bin/studio.mjs projects
node _workflows/bin/studio.mjs wizard <dự_án_đang_chọn>   # chốt P0 + ô hồ sơ còn trống
```

Báo ngắn: các dự án (tên, số tập, kiểu phim), dự án đang chọn, chốt P0, các ô bắt buộc còn `[ĐIỀN]` trong `project.json`, và việc đang mở trong `projects/<mã>/STATUS.md` (dòng `🔄`/`👀`/`⛔`).

Ghi chú: các lệnh nhận mã tập (`/make-script`, `/render`…) tự tìm dự án chứa tập, không phụ thuộc dự án đang chọn. Dự án đang chọn chỉ dùng cho `/new-ep` và bảng tiến độ.
