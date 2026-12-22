#!/usr/bin/env node
// =============================================================================
// dashboard.mjs — Lối vào cũ của bảng tiến độ, nay mở ỨNG DỤNG XƯỞNG PHIM
//
//   node _workflows/bin/dashboard.mjs [--port 4321] [--open]   → http://localhost:4321
//
// Bảng tiến độ cũ (chỉ xem) đã phát triển thành ứng dụng đầy đủ ở _workflows/app/
// (tổng quan + tạo dự án + các bước của tập + duyệt chốt + vai trò AI + khóa API + việc nền).
// Giữ file này để lệnh quen thuộc vẫn chạy. Cùng cổng mặc định 4321.
// =============================================================================
import { main } from '../app/server.mjs';

main(process.argv.slice(2));
