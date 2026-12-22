---
description: Giao tác vụ cho Antigravity CLI (agy) chạy headless; từ đầu tiên có thể là tên model (hydrogen, flash; gói Ultra thêm carbon, neon, argon; kèm -low/-medium/-high, neon/hydrogen có thêm -xhigh) — không ghi thì tự chọn model mạnh nhất hiện có (Carbon high ở gói Ultra, Hydrogen high ở gói Pro)
argument-hint: [carbon|neon|argon|hydrogen|flash[-mức]] <yêu cầu cho Antigravity>
---

Giao tác vụ sau cho Antigravity CLI ở chế độ headless:

<dau_vao>
$ARGUMENTS
</dau_vao>

## 1. Tách model và yêu cầu

1. `<dau_vao>` trống → hỏi chủ kênh muốn giao việc gì rồi dừng.
2. Lấy **từ đầu tiên** `W`. `W` là chỉ định model nếu (không phân biệt hoa thường) khớp một trong hai mẫu:
   - Tên gọi tắt: `^(carbon|neon|argon|hydrogen|flash)(-(low|medium|high|xhigh))?$` — chỉ ghi tên họ thì mức mặc định là `high`. (Gói Pro: `hydrogen` (tới `xhigh`), `flash` (tới `high`). Gói Ultra có thêm `carbon`, `argon` (tới `high`), `neon` (tới `xhigh`). Model không có trong `agy models` → `agy_run.sh` từ chối và in danh sách hiện có.)
   - ID đầy đủ: `^(gemini|claude|gpt)-[a-z0-9.-]+$` (vd `gemini-4-hydrogen-high`, `claude-sonnet-4-6`).

   Khớp → `MODEL = W`, `YÊU CẦU` = toàn bộ phần sau `W` (nguyên văn, giữ xuống dòng). `YÊU CẦU` rỗng → hỏi rồi dừng.
   Không khớp → `MODEL` rỗng (`agy_run.sh` tự chọn model mạnh nhất hiện có: **Carbon high** nếu tài khoản gói Ultra, không thì **Hydrogen high**), `YÊU CẦU` = toàn bộ `<dau_vao>`.
3. **Không tự đoán ID model.** Việc ánh xạ tên gọi tắt → ID thật do `_workflows/bin/agy_run.sh` làm, dựa trên kết quả `agy models`.

## 2. Ghi STATUS.md trước khi giao (mục 9.3 `STUDIO_RULES.md`)

Việc thuộc một tập/dự án → ghi vào `projects/<dự_án>/STATUS.md` (`node _workflows/bin/studio.mjs where <ep_id> --project`); việc chung của xưởng → `STATUS.md` ở gốc.

- Câu hỏi nhanh, không tạo/sửa file → không cần ghi.
- Tạo/sửa file → thêm một dòng tác vụ (ID `T-xxx` kế tiếp), Phụ trách `Antigravity`, `🔄 Đang làm`, ghi chú `giao qua /agy · model <MODEL hoặc mặc định>`.

## 3. Chạy

Tạo một file mốc thời gian trong thư mục scratchpad của phiên (`touch "<scratchpad>/agy_mark"`) để sau đó tìm file đã đổi. Rồi chạy bằng **Bash tool** (Git Bash), từ thư mục gốc dự án, `timeout: 600000`:

```bash
bash _workflows/bin/agy_run.sh -m "<MODEL>" <<'AGY_PROMPT_EOF'
<nguyên văn YÊU CẦU>
AGY_PROMPT_EOF
```

- `MODEL` rỗng → bỏ hẳn `-m "<MODEL>"`.
- Heredoc có nháy đơn → giữ nguyên `"`, `$`, `` ` `` trong yêu cầu. Nếu yêu cầu chứa đúng dòng `AGY_PROMPT_EOF`, đổi sang delimiter khác.
- Việc chỉ hỏi–đáp, tra cứu, không cần tạo/sửa file → thêm `--read-only` (agy không được cấp quyền ghi).
- Script tự chèn khối `[ĐIỀU PHỐI]` (agy sẽ không sửa `STATUS.md`). Thêm `--raw` chỉ khi chủ kênh muốn agy tự cập nhật `STATUS.md` — khi đó mã 5 vì `STATUS.md` đổi là bình thường.
- Script chạy agy ở `--mode accept-edits` (chế độ Auto mặc định bị từ chối ghi file trong dự án này). Không thêm `--dangerously-skip-permissions` trừ khi chủ kênh yêu cầu rõ.
- agy headless **không chạy được lệnh shell** — bước nào cần lệnh thì Claude chạy sau.
- Việc có thể dài hơn 10 phút (nghiên cứu sâu, phân tích video) → `run_in_background: true` và chờ thông báo hoàn tất.

## 4. Xử lý kết quả

- **Mã thoát 3** (model không có / không lấy được danh sách / agy báo lỗi) → báo chủ kênh nguyên văn thông báo; không tự đổi model khác.
- **Mã thoát 4** (agy bị từ chối thao tác, vd `write_file`) → kiểm file đầu ra có thật sự tồn tại và đầy đủ không; báo chủ kênh nguyên văn dòng `[agy_run] ⚠ …`. Không tự thêm `--dangerously-skip-permissions`.
- **Mã thoát 5** (agy đụng vào file được bảo vệ) → xem danh sách script in ra; với mỗi file bị sửa, so với bản chụp (`tar -xOf "<bản chụp>" <đường_dẫn> | diff - <đường_dẫn>`). Thay đổi do agy → khôi phục (`tar -xf "<bản chụp>" <đường_dẫn>`); file agy tạo mới trong vùng bảo vệ → báo chủ kênh, không tự xóa. Nếu chính chủ kênh vừa sửa file đó trong lúc agy chạy → giữ nguyên. Luôn báo vi phạm.
- Có `Authentication required` → báo chủ kênh mở terminal, chạy `agy` một lần để đăng nhập Google, rồi gọi lại `/agy`. Không tự mở link đăng nhập.
- Lỗi khác → báo nguyên văn lỗi; không tự thử lại với cờ khác.
- **Thành công:**
  1. Tóm tắt câu trả lời của Antigravity (dòng `[agy_run] model=…` cho biết model thật đã dùng).
  2. Liệt kê file đã tạo/sửa — kiểm thực tế: `find . -type f -newer "<scratchpad>/agy_mark" -not -path './.git/*' -not -path '*/node_modules/*'`. Đọc lại các file đó.
  3. File JSON → `node _workflows/bin/studio.mjs validate <file>`.
  4. Chỉ ra điểm nào trái `STUDIO_RULES.md` hoặc `rules.md` của dự án (file ngoài phạm vi được giao, `gate_status: approved` do agent tự đặt, URL/số liệu đáng ngờ…).
  5. Cập nhật dòng `STATUS.md` (đúng bảng đã chọn ở bước 2) (`✅ Xong` hoặc `👀 Chờ duyệt`) và thêm Nhật ký: `- <ngày> · Claude (giao Antigravity, <model>) · <việc đã làm>`.
