# Gia Sản Mobile

## Cấu hình

Khi chạy thử, app tự dùng IP của máy đang chạy Metro với cổng 3000. Web/API phải đang chạy bằng `pnpm dev:web`.

Chỉ tạo `apps/mobile/.env` từ `.env.example` và đặt `EXPO_PUBLIC_API_URL` khi dùng máy chủ khác, chế độ tunnel hoặc khi đóng gói app. Không dùng `localhost` cho điện thoại thật.

## Chạy ứng dụng

```bash
pnpm dev:mobile
```

Ứng dụng hiện có:

- Đăng nhập và lưu session bảo mật.
- Danh sách, tìm kiếm và chi tiết tài sản.
- Thêm và chỉnh sửa tài sản.
- Thêm và chỉnh sửa lịch sử cùng nhiều linh kiện/vật tư.
- Chọn linh kiện/vật tư từ danh mục chuẩn dùng chung.
- Tải ảnh hoặc PDF lên Cloudinary thông qua API server.
