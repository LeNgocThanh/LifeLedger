# Gia Sản Mobile

## Cấu hình

Tạo `apps/mobile/.env.local` từ `.env.example`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000
```

Khi chạy trên điện thoại thật, không dùng `localhost`; hãy dùng IP LAN, tên miền HTTPS hoặc địa chỉ VPN của máy chạy web/API.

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
