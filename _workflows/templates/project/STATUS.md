# STATUS.md — {{NAME}} (`{{PROJECT_ID}}`)

> Tiến độ các tập của dự án **{{NAME}}**. Hồ sơ kênh: [`project.json`](project.json) · luật riêng: [`rules.md`](rules.md) · việc chung của xưởng: [`STATUS.md` của xưởng](../../STATUS.md).
> Mỗi tập là **một dòng** (tạo bằng `/new-ep`); cột *Giai đoạn* và *Phụ trách* đổi theo bước đang làm. Xem chốt duyệt: `node _workflows/bin/studio.mjs gate <ep_id>`.

**Trạng thái:** `⏳ Chờ` · `🔄 Đang làm` · `👀 Chờ duyệt` · `✅ Xong` · `⛔ Bị chặn`
**Giai đoạn:** Ý tưởng → Kịch bản → Sản xuất → Thumbnail & SEO → Lên lịch → Đã đăng
**Phụ trách:** `Chủ kênh` · `Claude` · `Antigravity`
**Chốt duyệt (chỉ chủ kênh, `/approve`):** P0 Hồ sơ dự án · G0 Brief · G1 Nghiên cứu/DNA · G2 Kịch bản · G3 Storyboard · G4 Bản dựng · G5 Xuất bản

## Bảng tác vụ

| ID | Video / Tác vụ | Giai đoạn | Phụ trách | Trạng thái | Cập nhật | Ghi chú |
|---|---|---|---|---|---|---|

## Nhật ký

> Mới nhất ở trên. Mẫu: `- YYYY-MM-DD · <Ai> · <Việc đã làm / quyết định / đề xuất>`
- {{CREATED}} · Claude · Tạo dự án bằng `/new-project` — hồ sơ `project.json` chờ chủ kênh duyệt **P0** (`/approve {{PROJECT_ID}} P0`).
