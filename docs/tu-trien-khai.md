# Tự triển khai Gia Sản

Tài liệu này hướng dẫn chạy web, API và PostgreSQL trên máy tính, NAS hoặc VPS bằng Docker Compose. Tệp người dùng hiện được lưu trên Cloudinary; PostgreSQL chỉ lưu metadata của tệp.

## 1. Yêu cầu

- Git.
- Docker Engine và Docker Compose v2.
- Tài khoản Cloudinary nếu cần tải ảnh hoặc PDF.
- Tên miền và reverse proxy có HTTPS nếu hệ thống được truy cập qua Internet.

Máy chủ cần cho phép kết nối ra Internet tới Cloudinary. Không cần công khai cổng PostgreSQL.

## 2. Chuẩn bị cấu hình

Từ thư mục gốc của repository, tạo `.env` từ tệp mẫu:

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Cập nhật tối thiểu các giá trị sau:

```env
POSTGRES_PASSWORD=mat-khau-postgresql-dai-va-ngau-nhien
BETTER_AUTH_SECRET=chuoi-bi-mat-ngau-nhien-toi-thieu-32-ky-tu
BETTER_AUTH_URL=https://taisancuatoi.example.com
CLOUDINARY_CLOUD_NAME=ten-cloud
CLOUDINARY_API_KEY=api-key
CLOUDINARY_API_SECRET=api-secret
ADMIN_EMAILS=admin@example.com
```

Quy tắc cấu hình quan trọng:

- Không commit `.env` lên Git.
- `BETTER_AUTH_URL` phải đúng địa chỉ người dùng mở trên trình duyệt, bao gồm `https://` và cổng nếu có.
- `ADMIN_EMAILS` có thể chứa nhiều email, phân cách bằng dấu phẩy. Mỗi tài khoản còn phải được xác nhận, xem mục 3.
- Giữ `WEB_HOST=127.0.0.1` khi dùng reverse proxy trên cùng máy.
- Chỉ đặt `WEB_HOST=0.0.0.0` khi cần truy cập trực tiếp từ mạng LAN và đã cấu hình tường lửa phù hợp.

## 3. Khởi động lần đầu

Build và chạy toàn bộ hệ thống:

```bash
docker compose up -d --build
```

Compose sẽ thực hiện theo thứ tự:

1. Khởi động PostgreSQL và chờ cơ sở dữ liệu sẵn sàng.
2. Chạy migration bằng container `migrate`.
3. Khởi động web/API sau khi migration thành công.

Kiểm tra trạng thái:

```bash
docker compose ps
docker compose logs --tail=100 web
docker compose logs --tail=100 migrate
```

API kiểm tra sức khỏe:

```text
http://localhost:3000/api/v1/status
```

Khi phản hồi có `status: "ok"` và `database: "connected"`, web và PostgreSQL đã kết nối thành công.

Đăng ký tài khoản quản trị trên web, rồi xem và xác nhận tài khoản đó:

```bash
docker compose run --rm migrate pnpm admin:verify admin@example.com
docker compose run --rm migrate pnpm admin:verify admin@example.com --confirm
```

Chỉ thêm `--confirm` khi tên hiển thị và ngày đăng ký đúng là của bạn. Container này không nhận `ADMIN_EMAILS` nên có thể báo email chưa nằm trong danh sách; hãy kiểm tra giá trị trong `.env`.

## 4. Triển khai trên máy tính hoặc NAS

Trong mạng nội bộ, đặt các giá trị sau trong `.env`:

```env
WEB_HOST=0.0.0.0
WEB_PORT=3000
BETTER_AUTH_URL=http://192.168.1.10:3000
```

Thay `192.168.1.10` bằng IP cố định của máy tính hoặc NAS. Chỉ mở cổng `WEB_PORT` trong mạng cần sử dụng. PostgreSQL trong Compose mặc định chỉ bind vào `127.0.0.1` của máy chủ.

Ứng dụng mobile sử dụng cùng địa chỉ máy chủ:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000
```

## 5. Triển khai trên VPS

Khuyến nghị giữ web chỉ lắng nghe tại máy cục bộ:

```env
WEB_HOST=127.0.0.1
WEB_PORT=3000
BETTER_AUTH_URL=https://taisancuatoi.example.com
```

Dùng Caddy, Nginx hoặc reverse proxy tương đương để:

- Kết thúc kết nối HTTPS.
- Chuyển tiếp request tới `http://127.0.0.1:3000`.
- Giới hạn kích thước request và thời gian chờ phù hợp với việc tải tệp.

Chỉ công khai cổng `80` và `443`. Không công khai cổng `5432` ra Internet.

## 6. Nâng cấp

Luôn sao lưu PostgreSQL trước khi nâng cấp. Sau đó lấy mã nguồn mới và build lại:

```bash
git pull --ff-only
docker compose build
docker compose up -d
```

Container `migrate` sẽ áp dụng migration còn thiếu trước khi web mới khởi động. Kiểm tra sau nâng cấp:

```bash
docker compose ps
docker compose logs --tail=100 migrate
docker compose logs --tail=100 web
```

Không hạ cấp image hoặc mã nguồn nếu migration mới đã thay đổi cơ sở dữ liệu, trừ khi có hướng dẫn rollback tương ứng.

## 7. Sao lưu PostgreSQL

Tạo thư mục lưu bản sao trên máy chủ:

```bash
mkdir -p backups
```

PowerShell:

```powershell
New-Item -ItemType Directory -Force backups
```

Tạo bản sao định dạng custom bên trong container rồi chép ra máy chủ:

```bash
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/qlts.dump'
docker compose cp postgres:/tmp/qlts.dump ./backups/qlts.dump
docker compose exec -T postgres rm -f /tmp/qlts.dump
```

Đổi tên bản sao theo ngày giờ và lưu ít nhất một bản trên thiết bị khác. Bản sao PostgreSQL chứa thông tin tài sản, khoản chi, tài khoản và metadata tài liệu; nội dung tệp trên Cloudinary cần được bảo vệ theo chính sách sao lưu riêng của Cloudinary.

## 8. Khôi phục PostgreSQL

Khôi phục sẽ ghi đè dữ liệu hiện tại. Dừng web và tạo thêm một bản sao hiện trạng trước khi tiếp tục.

Chép bản sao vào container:

```bash
docker compose stop web
docker compose cp ./backups/qlts.dump postgres:/tmp/qlts.dump
```

Xóa và tạo lại cơ sở dữ liệu, sau đó khôi phục:

```bash
docker compose exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" --if-exists "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB" && pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists /tmp/qlts.dump'
docker compose exec -T postgres rm -f /tmp/qlts.dump
docker compose up -d migrate
docker compose up -d web
```

Kiểm tra endpoint `/api/v1/status`, đăng nhập và kiểm tra một số tài sản, khoản chi và metadata tài liệu sau khi khôi phục.

## 9. Dùng riêng image web với PostgreSQL bên ngoài

Tệp `apps/web/docker-compose.yml` chỉ build container migration và web. Tạo `apps/web/.env.local` với `DATABASE_URL` trỏ tới PostgreSQL bên ngoài, sau đó chạy:

```bash
docker compose -f apps/web/docker-compose.yml up -d --build
```

Từ container, `localhost` là chính container web. Nếu PostgreSQL chạy trên máy host, dùng `host.docker.internal` khi môi trường Docker hỗ trợ; trên máy chủ Linux hoặc NAS nên ưu tiên hostname/IP có thể truy cập được từ Docker network.

## 10. Xử lý sự cố

- `migrate` thất bại: kiểm tra `docker compose logs migrate` và thông tin PostgreSQL trong `.env`.
- Web ở trạng thái `unhealthy`: mở `/api/v1/status`, kiểm tra kết nối cơ sở dữ liệu và `docker compose logs web`.
- Không đăng nhập được sau khi đổi tên miền: kiểm tra `BETTER_AUTH_URL` rồi tạo lại container web.
- Không tải được tệp: kiểm tra ba biến `CLOUDINARY_*` và quyền của tài khoản Cloudinary.
- Mobile không kết nối được: không dùng `localhost`; dùng IP LAN, tên miền HTTPS hoặc địa chỉ VPN của máy chủ.

## 11. Dừng hệ thống

Dừng container nhưng giữ dữ liệu PostgreSQL:

```bash
docker compose down
```

Không chạy `docker compose down -v` trừ khi chủ động muốn xóa volume và toàn bộ dữ liệu PostgreSQL.
