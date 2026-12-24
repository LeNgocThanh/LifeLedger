# Kiến trúc kỹ thuật

## Quyết định đã chốt

- Web sử dụng Next.js với App Router và TypeScript.
- Ứng dụng mobile sử dụng React Native với Expo và TypeScript.
- Mã nguồn được tổ chức theo monorepo bằng pnpm workspace và Turborepo.
- API của MVP được đặt trong ứng dụng Next.js dưới `/api/v1`.
- Web và mobile dùng chung kiểu dữ liệu và quy tắc nghiệp vụ qua các package nội bộ.
- Hệ thống phải có khả năng tự triển khai trên NAS, VPS hoặc máy tính.
- PostgreSQL được truy cập qua Drizzle ORM và trình điều khiển `pg`.
- Chuỗi kết nối cơ sở dữ liệu chỉ được đọc từ biến môi trường phía server.
- Xác thực email và mật khẩu sử dụng Better Auth với session lưu trong PostgreSQL.

## Cấu trúc dự án

```text
qlts/
├── apps/
│   ├── web/                 Next.js, API MVP và schema Drizzle
│   └── mobile/              React Native với Expo
├── packages/
│   ├── domain/              Kiểu dữ liệu và hằng số nghiệp vụ dùng chung
│   └── validation/          Schema Zod dùng chung cho web và mobile
├── docs/                    Tài liệu sản phẩm và kỹ thuật
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

Package `validation` đã được tạo khi web và mobile bắt đầu dùng chung quy tắc kiểm tra dữ liệu. API client hiện vẫn nằm riêng trong từng ứng dụng; chỉ tách thành package chung khi hợp đồng API ổn định hơn.

## Nguyên tắc API

- Mobile và các hệ thống tích hợp gọi API HTTP có phiên bản.
- Server Actions không phải giao diện nghiệp vụ duy nhất.
- Điểm kiểm tra trạng thái đầu tiên là `GET /api/v1/status`.
- API trạng thái kiểm tra kết nối PostgreSQL nhưng không trả về chuỗi kết nối hoặc lỗi nội bộ.
- Web và mobile đang dùng chung endpoint nghiệp vụ; API client chưa được tách thành package riêng.

## Nguyên tắc chia sẻ mã nguồn

Được dùng chung:

- Kiểu dữ liệu.
- Schema kiểm tra dữ liệu.
- Quy tắc nghiệp vụ.
- API client.
- Quy ước lỗi, ngày giờ, tiền tệ và đơn vị.
- Design token cơ bản.

Không cố dùng chung toàn bộ component giao diện vì web dùng React DOM còn mobile dùng React Native.

## Cấu hình PostgreSQL

Ứng dụng Next.js sử dụng các biến phía server:

```env
DATABASE_URL=postgresql://qlts:mat-khau@localhost:5432/qlts
DATABASE_POOL_MAX=10
BETTER_AUTH_SECRET=chuoi-ngau-nhien-toi-thieu-32-ky-tu
BETTER_AUTH_URL=http://localhost:3000
CLOUDINARY_CLOUD_NAME=ten-cloud
CLOUDINARY_API_KEY=api-key
CLOUDINARY_API_SECRET=api-secret
ADMIN_EMAILS=admin@example.com
```

Không được thêm tiền tố `NEXT_PUBLIC_` vào biến kết nối cơ sở dữ liệu. Trình duyệt và ứng dụng mobile chỉ gọi API, không kết nối trực tiếp tới PostgreSQL.

Docker Compose sử dụng các biến:

```env
POSTGRES_DB=qlts
POSTGRES_USER=qlts
POSTGRES_PASSWORD=mat-khau
POSTGRES_PORT=5432
```

Các file mẫu được phép lưu trong mã nguồn. `.env` và `.env.local` chứa cấu hình thực tế bị loại khỏi Git.

Các lệnh cơ sở dữ liệu:

```bash
docker compose up -d postgres
pnpm db:generate
pnpm db:migrate
pnpm db:studio
pnpm --filter @qlts/web db:seed:catalog
```

Seed danh mục chung lấy người tạo từ tài khoản đã xác nhận đầu tiên khớp `ADMIN_EMAILS`, thêm các linh kiện/vật tư phổ biến và có thể chạy lại mà không tạo bản ghi trùng theo tên, nhóm và mã linh kiện.

Schema hiện tại gồm người dùng, xác thực, không gian, thành viên, lời mời, tài sản, quan hệ tài sản–không gian, tài liệu, hạn giấy tờ, lịch sử tài sản, danh mục linh kiện và lịch sử dùng tiền.

## Đăng ký và không gian cá nhân

- Tên hiển thị, email và mật khẩu là thông tin bắt buộc khi đăng ký.
- Mật khẩu có tối thiểu 8 và tối đa 128 ký tự.
- Mỗi tài khoản có đúng một Không gian cá nhân.
- Không gian cá nhân được tạo tự động sau khi tài khoản được tạo.
- Việc khởi tạo không gian là idempotent; lần truy cập đầu tiên sẽ tự bổ sung nếu quá trình đăng ký từng bị gián đoạn.
- Người đăng ký trở thành `owner` của Không gian cá nhân.
- Web và mobile không tự xử lý hoặc lưu mật khẩu; cả hai sử dụng API xác thực.
- Mobile sử dụng plugin Expo của Better Auth; cookie và session được lưu bằng SecureStore, không dùng AsyncStorage cho thông tin xác thực.
- Mobile gửi cookie lấy từ SecureStore trong header khi gọi API nghiệp vụ.
- Mobile lưu ID không gian hiện hành riêng trong SecureStore và gửi qua `X-QLTS-Space-Id`; server chỉ chấp nhận khi người dùng thực sự là thành viên.
- Địa chỉ máy chủ mobile được cấu hình bằng `EXPO_PUBLIC_API_URL`; khi phát triển mà để trống, app dùng IP của máy chạy Metro với cổng 3000. Đây là địa chỉ API công khai, không chứa bí mật.

## Không gian gia đình và quyền quản lý gốc

- Người dùng có thể tạo nhiều Không gian gia đình và chọn một không gian hiện hành.
- Web lưu lựa chọn bằng cookie HTTP-only; mobile lưu ID không gian bằng SecureStore.
- `space_members` lưu vai trò `owner`, `manager` hoặc `viewer` theo từng không gian.
- Lời mời nằm trong `space_invitations`, dùng token ngẫu nhiên, khớp đúng email và hết hạn sau 7 ngày.
- Lời mời hiện được sao chép và gửi thủ công; chưa tích hợp dịch vụ gửi email.
- Không gian cá nhân không mời thêm thành viên; lời mời chỉ áp dụng cho Không gian gia đình.
- `asset_spaces` cho phép một tài sản xuất hiện trong nhiều không gian trong cùng database.
- `assets.managing_space_id` xác định Không gian quản lý gốc.
- Thành viên của không gian được chia sẻ có thể xem tài sản. Mọi thao tác sửa tài sản, lịch sử, tài liệu hoặc liên kết tài chính phải tiếp tục kiểm tra vai trò `owner`/`manager` tại Không gian quản lý gốc.
- Không thể gỡ tài sản khỏi Không gian quản lý gốc. Chuyển Không gian quản lý gốc chưa được triển khai.
- Chủ không gian có thể đổi vai trò và xóa thành viên; hệ thống không cho xóa hoặc hạ quyền owner cuối cùng.

## Luồng tài sản đầu tiên

- Chỉ tên tài sản là bắt buộc khi tạo mới.
- Loại mặc định là `Khác` và trạng thái mặc định là `Đang sử dụng`.
- Người tạo được ghi nhận là chủ sở hữu, tỷ lệ sở hữu để trống.
- Tài sản được thêm vào Không gian hiện hành và không gian này trở thành Không gian quản lý gốc.
- Ngày mua ở tương lai chỉ hiển thị cảnh báo, không chặn lưu.
- Giá mua âm bị từ chối.
- Chưa tự tạo sự kiện `Mua tài sản`; quy tắc này cần được chốt khi triển khai lịch sử tài sản.
- Web và mobile cùng sử dụng `GET /api/v1/assets`, `POST /api/v1/assets` và `PATCH /api/v1/assets/:id`.
- Danh sách hỗ trợ tìm theo tên, hãng, model hoặc số serial và lọc theo loại, trạng thái.
- Thông tin mua gồm nơi mua, địa chỉ, số điện thoại người bán, hình thức thanh toán và mã đơn hàng.
- Ảnh và giấy tờ được tải lên Cloudinary dưới dạng `authenticated`; PostgreSQL chỉ lưu metadata và định danh Cloudinary.
- Link tải giấy tờ có thời hạn 5 phút và chỉ được tạo sau khi kiểm tra quyền truy cập tài sản.
- MVP giới hạn mỗi tệp ở 10 MB và chấp nhận JPEG, PNG, WebP hoặc PDF.
- `DELETE /api/v1/assets/:id` đưa tài sản vào thùng rác của không gian quản lý gốc (owner, manager); `POST /api/v1/assets/:id/restore` và `DELETE /api/v1/assets/:id/permanent` chỉ dành cho owner của không gian đó.
- Xóa vĩnh viễn tài sản xóa tệp Cloudinary trước rồi mới xóa bản ghi; nếu Cloudinary lỗi, tài sản vẫn ở trong thùng rác. Tài sản quá 7 ngày được ẩn và dọn sau khi có người mở danh sách tài sản hoặc thùng rác của không gian.
- Khoản chi đã liên kết với tài sản trong thùng rác vẫn sửa được và vẫn đồng bộ thông tin mua; không thể tạo liên kết mới tới tài sản đó.
- Cơ chế này chưa phải mã hóa đầu cuối; quản trị viên Cloudinary hoặc người giữ API secret vẫn có khả năng truy cập tệp.
- Lịch sử tài sản gồm sử dụng, bảo trì/bảo dưỡng, sửa chữa, thay thế linh kiện/vật tư, nâng cấp, kiểm định, sự cố và ghi chú khác.
- Mỗi sự kiện có thể chứa nhiều linh kiện hoặc vật tư với số lượng, đơn vị, đơn giá, mã linh kiện, ngày hết hạn bảo hành và ghi chú riêng.
- Tên và mã linh kiện do người dùng nhập được giữ nguyên như dữ liệu snapshot; bản ghi có thể liên kết với danh mục chuẩn mà việc sửa danh mục không làm đổi lịch sử cũ.
- Tổng chi phí sự kiện được tính từ tiền công, chi phí khác và tổng chi phí linh kiện/vật tư; không lưu thêm một cột tổng dư thừa.
- Có thể ghi chỉ số sử dụng kèm đơn vị và ngày bảo trì tiếp theo.
- Tìm kiếm tài sản đi sâu vào tiêu đề/mô tả lịch sử, đơn vị/địa điểm thực hiện và tên, mã, ghi chú linh kiện hoặc vật tư.
- `/assets` mặc định thu gọn lịch sử; khi từ khóa khớp trong lịch sử, sự kiện tương ứng tự mở và nội dung khớp được tô đậm.
- Lịch sử đã tạo có thể chỉnh sửa cùng toàn bộ danh sách linh kiện/vật tư.
- Administrator giai đoạn đầu được xác định bằng danh sách email trong `ADMIN_EMAILS`, phân cách bằng dấu phẩy, và `users.email_verified = true`. Hệ thống chưa gửi email xác minh nên người giữ máy chủ xác nhận tài khoản bằng `pnpm admin:verify <email> --confirm`; việc đăng ký trước bằng email quản trị không đủ để có quyền.
- Administrator quản lý danh mục linh kiện/vật tư dùng chung; mọi người dùng có thể chọn mục chuẩn hoặc tiếp tục nhập tự do.
- Hạng mục lịch sử lưu cả liên kết danh mục và dữ liệu snapshot. Việc chỉnh sửa danh mục không làm thay đổi lịch sử cũ.
- Danh mục riêng theo không gian và luồng gửi đề xuất về danh mục chung có duyệt được để ở phase sau.

## Lịch sử dùng tiền

- API danh sách và tạo khoản chi sử dụng `GET /api/v1/expenses` và `POST /api/v1/expenses`. `GET` nhận thêm `limit` (tối đa 500) để lấy các khoản mới nhất.
- Ghi chi nhanh tạo một khoản chi bình thường có đúng một mục (`buildQuickExpenseInput` trong `@qlts/domain`), nên báo cáo và form chi tiết dùng lại được. Gợi ý "Hay ghi" lấy từ 100 khoản gần nhất (`buildExpenseSuggestions`).
- Nhắc hạn: `GET /api/v1/reminders` trả hạn bảo hành (`assets.warranty_expires_at`), hạn bảo dưỡng và hạn giấy tờ (`asset_deadlines`) của không gian hiện hành, trong khoảng 400 ngày tới; `isDueSoon` đánh dấu hạn đã quá hoặc còn trong 30 ngày. Hạn bảo dưỡng lấy từ lần ghi lịch sử mới nhất có đặt lịch hoặc là lần "Bảo trì hoặc bảo dưỡng", nên ghi lần bảo dưỡng mới là xong hạn cũ. Tài sản đã bán, cho, mất, thanh lý hoặc ngừng dùng không được nhắc. Quy tắc ở `apps/web/src/lib/reminder-policy.ts`, có kiểm thử.
- Hạn giấy tờ là danh sách tên và ngày hết hạn của từng tài sản, tách khỏi `asset_documents` vì không bắt buộc có tệp. Dùng `POST /api/v1/assets/:id/deadlines`, `PATCH` và `DELETE /api/v1/assets/:id/deadlines/:deadlineId`, quyền như sửa tài sản. Gia hạn là cập nhật ngày mới, không lưu lịch sử hạn cũ. Giấy tờ quá hạn được nhắc đến khi gia hạn hoặc xóa.
- Thông báo nhắc hạn trên mobile là thông báo hẹn giờ trên máy (`expo-notifications`, chạy được trong Expo Go), không cần máy chủ đẩy. Mỗi lần mở app, máy đọc hạn của mọi không gian người dùng thuộc về và hẹn lại lúc 8 giờ sáng các ngày trước 30 ngày, 7 ngày và đúng ngày; khoản định kỳ nhắc trước 1 ngày và đúng ngày. Tổng cộng tối đa 60 thông báo gần nhất.
- Xuất dữ liệu: `GET /api/v1/export?format=xlsx|csv&table=...&period=all|YYYY|YYYY-MM`. Khoản chi ghi mỗi mặt hàng một dòng; cộng cột “Tính vào chi tiêu” ra đúng tổng của báo cáo tháng vì giao dịch đã hoàn tiền hoặc hủy ghi 0. File Excel do `apps/web/src/lib/export-file.ts` tự ghi (chỉ cần `fflate` để nén), có kiểm thử. Ô chữ trong CSV bắt đầu bằng `=`, `+`, `-`, `@` được thêm dấu `'` để không thành công thức. Mobile tải file về bộ nhớ tạm rồi mở bảng chia sẻ, cần `expo-file-system` và `expo-sharing` nên phải build lại app.
- Ngân sách tháng nằm trong `spending_budgets`, mỗi không gian một dòng cho mỗi nhóm chi; nhóm rỗng là mức chung. Mức đặt áp dụng cho mọi tháng, không lưu lịch sử, nên xem tháng cũ là so với mức hiện nay. `GET /api/v1/budgets` đọc, `PUT /api/v1/budgets` thay toàn bộ. `GET /api/v1/reports/spending` trả thêm `budget` với `level` là `ok`, `near` (từ 80%) hoặc `over`. Quy tắc ở `apps/web/src/lib/budget-policy.ts`, có kiểm thử.
- Khoản chi định kỳ nằm trong `recurring_expenses` và chỉ là lịch nhắc: tiền được tính khi người dùng xác nhận một kỳ, không tự ghi. API gồm `GET`, `POST /api/v1/recurring-expenses`; `PATCH`, `DELETE /api/v1/recurring-expenses/:id`; `POST .../:id/record` ghi khoản chi và chuyển sang kỳ sau trong cùng transaction; `POST .../:id/skip` chỉ chuyển kỳ. `record` và `skip` gửi kèm `dueDate` đang hiển thị, sai kỳ thì trả 409 nên bấm trùng không ghi hai lần. `anchor_day` giữ ngày gốc trong tháng (kỳ 31 qua tháng Hai vẫn về 31). Đưa khoản chi đã ghi vào thùng rác không lùi kỳ. Quy tắc ở `apps/web/src/lib/recurring-policy.ts`, có kiểm thử.
- Báo cáo tháng: `GET /api/v1/reports/spending?month=YYYY-MM` (mặc định tháng hiện tại theo múi giờ không gian). Tính theo `allocated_amount` của từng mục nên hóa đơn nhiều nhóm được chia đúng phần; bỏ giao dịch đã hoàn tiền hoặc đã hủy. Phần tính toán ở `apps/web/src/lib/spending-summary.ts`, có kiểm thử.
- Form khoản chi luôn gửi `paidByUserId`; nếu không gửi, máy chủ ghi người chi là người đang lưu.
- API xem, sửa và đưa vào thùng rác sử dụng `GET`, `PATCH` và `DELETE /api/v1/expenses/:id`.
- Chủ không gian khôi phục bằng `POST /api/v1/expenses/:id/restore` và xóa vĩnh viễn bằng `DELETE /api/v1/expenses/:id/permanent`.
- `expense_transactions` lưu thông tin giao dịch, người tạo, người thanh toán, người sửa cuối, các tổng tiền và thời điểm xóa.
- `expense_items` lưu nhiều mặt hàng hoặc dịch vụ, snapshot tên/danh mục/giá và các liên kết tùy chọn tới danh mục chuẩn, tài sản hoặc sự kiện tài sản.
- Tổng dự kiến được tính phía server từ số lượng, đơn giá, giảm giá và phụ phí. Số thực trả được lưu riêng và dùng cho báo cáo.
- Tìm kiếm khoản chi đi sâu vào tên, danh mục và ghi chú của từng mặt hàng.
- Bản ghi bị xóa mềm có `deleted_at` và `purge_after`; dữ liệu hết hạn 7 ngày được dọn khi truy cập danh sách khoản chi.
- Owner có toàn quyền; manager được tạo, sửa và xóa mềm; viewer chỉ được xem.
- Web đã có timeline, form nhiều mặt hàng, chỉnh sửa và thùng rác. Mobile đã có danh sách, tìm kiếm, tạo và sửa khoản chi; mobile cũng đưa được tài sản vào thùng rác; việc xem, khôi phục và xóa vĩnh viễn được thực hiện trên web tại `/trash`, gồm cả tài sản và khoản chi.
- Dòng hàng chưa liên kết có thể mở `/assets/new?expenseItemId=:id` để điền sẵn biểu mẫu tài sản từ dữ liệu giao dịch.
- API tạo và sửa khoản chi trả `itemIds` theo đúng thứ tự gửi lên; form dùng ID của nút submit để lưu khoản chi rồi chuyển tới dòng hàng cần tạo tài sản.
- `POST /api/v1/assets` nhận `expenseItemId` tùy chọn, kiểm tra dòng hàng thuộc không gian hiện hành, tạo tài sản và cập nhật `expense_items.linked_asset_id` trong cùng transaction.
- Cập nhật liên kết dùng điều kiện `linked_asset_id IS NULL`; nếu hai yêu cầu chạy đồng thời, yêu cầu thua bị rollback để không tạo tài sản mồ côi.
- Khi sửa khoản chi, các dòng hàng được cập nhật theo ID thay vì xóa và tạo lại. Dòng đã liên kết tài sản không thể bị gỡ liên kết hoặc xóa khỏi giao dịch.
- `expense_items.allocated_amount` lưu phần thực trả được phân bổ cho từng dòng. Phép tính dùng đơn vị nhỏ nhất, dòng cuối hấp thụ sai số để tổng luôn bằng `actual_paid_amount`.
- `expense_items.linked_asset_id` có unique index để một tài sản chỉ có một dòng chi mua hàng làm nguồn.
- Khi sửa khoản chi, cùng transaction cập nhật bản sao ngày mua, giá phân bổ, tiền tệ, nơi mua và thông tin thanh toán trong `assets`.
- API chi tiết tài sản trả `purchaseSource`; web khóa các trường mua và cung cấp liên kết ngược tới khoản chi nguồn.
- Khi khoản chi bị xóa vĩnh viễn, khóa ngoại `set null` không được dùng vì dòng hàng bị xóa theo giao dịch; tài sản vẫn giữ snapshot tài chính cuối cùng và trở thành dữ liệu độc lập.
- Báo cáo chi tiêu chỉ tổng hợp `expense_transactions.actual_paid_amount`; tổng giá mua tài sản là chỉ số riêng, không cộng hai nguồn thành một tổng.
- Ảnh đính kèm khoản chi nằm ở `expense_documents` (Cloudinary, chế độ `authenticated`). `GET/POST /api/v1/expenses/:id/documents` liệt kê kèm đường dẫn ký hết hạn sau 10 phút và tải lên (JPEG, PNG, WebP, PDF; tối đa 10 MB, 10 tệp); `DELETE /api/v1/expenses/:id/documents/:documentId` xóa. Khi khoản chi bị xóa vĩnh viễn hoặc hết hạn thùng rác, tệp trên Cloudinary được xóa trước; nếu Cloudinary lỗi, khoản chi được giữ lại để thử lại lần sau.

## Đọc hóa đơn bằng AI

- Bảng `ai_connections` lưu kết nối do Administrator khai báo; `encrypted_api_key` mã hóa AES-256-GCM bằng khóa dẫn xuất từ `AI_ENCRYPTION_KEY` (`apps/web/src/lib/ai/crypto.ts`). API chỉ trả `key.saved`, `key.readable`, `key.updatedAt`.
- Bảng `ai_tasks` (khóa `receipt_scan`) chọn kết nối chính, kết nối dự phòng, giới hạn lượt mỗi người mỗi ngày và ghi chú thêm. Bảng `ai_usage_logs` ghi từng lần gọi: kết nối, model, thành công hay lỗi, thời gian, token. Không lưu ảnh hay nội dung hóa đơn.
- API quản trị (chỉ Administrator): `GET/POST /api/v1/admin/ai/connections`, `PUT/DELETE /api/v1/admin/ai/connections/:id`, `POST /api/v1/admin/ai/connections/:id/check`, `POST /api/v1/admin/ai/inspect` (kiểm tra địa chỉ, tải danh sách model trước khi lưu), `GET/PUT /api/v1/admin/ai/tasks/receipt_scan`.
- API người dùng: `GET /api/v1/ai/receipt-scan` trả `{ enabled, dailyLimit, remainingToday }`; `POST /api/v1/ai/receipt-scan` nhận ảnh (`image`, tối đa 3,5 MB, nhận dạng theo nội dung tệp) và trả kết quả đã làm sạch cùng `connectionName`, `remainingToday`. Viewer không được quét.
- Luồng: thử kết nối chính, lỗi thì sang dự phòng. Chỉ lượt thành công mới tính vào giới hạn ngày (theo múi giờ không gian). Kết quả chỉ điền sẵn form; người dùng luôn bấm Lưu.
- Mỗi nhà cung cấp một hàm trong `apps/web/src/lib/ai/clients.ts`: Claude qua `@anthropic-ai/sdk` (structured outputs `json_schema`; model Claude Fable 5.1/5.2, Opus 5/5.5, Sonnet 5.5 bật `fallbacks: "default"` khi bị từ chối vì chính sách an toàn), OpenAI và loại tương thích qua `chat/completions` với `response_format: json_schema` (loại tương thích tự thử lại không dùng schema nếu dịch vụ không hỗ trợ), Gemini qua `generateContent` với `responseMimeType: application/json`, Ollama qua `/api/chat` với `format` là JSON schema.
- Lời dặn, khuôn JSON và bước làm sạch ở `apps/web/src/lib/ai/receipt-policy.ts`, có kiểm thử: số tiền làm tròn đồng, ngày phải có thật và không ở tương lai, giờ dạng HH:MM, nhóm chi phải thuộc `EXPENSE_CATEGORIES`, tối đa 40 dòng hàng; thiếu tổng thì lấy tổng dòng hàng; `readable` chỉ đúng khi có số tiền.
- Địa chỉ tự nhập (Ollama, loại tương thích) được phân giải DNS trước mỗi lần gọi (`network-policy.ts`): địa chỉ nội bộ được phép và gắn nhãn Nội bộ; link-local, địa chỉ metadata đám mây và địa chỉ đặc biệt bị chặn; không đi theo chuyển hướng.
- Web thu nhỏ ảnh bằng canvas, mobile bằng `expo-image-manipulator`, về cạnh dài 1600 px dạng JPEG trước khi gửi. Khi tách theo dòng hàng, chênh lệch giữa tổng dòng và số thực trả được ghi vào giảm giá chung hoặc phụ phí (`buildReceiptDetailedDraft` trong `@qlts/domain`).

## Khung điều hướng web

- Root layout lấy session, không gian hiện hành và vai trò ở phía server.
- Các trang con đã đăng nhập dùng chung `AppFrame` với aside trên máy tính; trên màn hình nhỏ có thanh trên (danh mục chung, thùng rác, đăng xuất) và thanh điều hướng dưới.
- Aside hiển thị không gian, người dùng, vai trò và tự đánh dấu nhóm trang đang hoạt động.
- Trang đăng nhập, đăng ký không hiển thị aside. Trang chủ tiếp tục dùng bố cục tổng quan riêng để tránh lặp aside.
- Các mục hiện có gồm Tổng quan, Tài sản, Lịch sử dùng tiền, Không gian, Chia sẻ, Thùng rác và Danh mục chung đối với administrator.

## Khung giao diện mobile

- Ba màn hình chính Tài sản, Chi tiêu và Không gian nằm trong thanh điều hướng dưới (`app/(app)/(tabs)`); đăng xuất nằm trong màn hình Không gian.
- Màu, khoảng cách và kiểu danh sách chung nằm trong `src/theme.ts`; nút, ô nhập, ô chọn và đầu trang nằm trong `src/components/ui.tsx`. Biểu mẫu dùng `FormScreen` với nút lưu cố định phía dưới.
- App chỉ có giao diện sáng. Metro bỏ qua `apps/web` qua `metro.config.js`.

## Chỉ số trang tổng quan

- `Giá trị tài sản theo giá mua` tổng hợp giá mua hiện hành của các tài sản chưa xóa.
- `Lịch sử đã chi` tổng hợp `actual_paid_amount` của giao dịch chưa xóa, không gồm trạng thái đã hoàn tiền hoặc đã hủy.
- Chi mua tài sản chỉ tổng hợp `expense_items.allocated_amount` của dòng đã có `linked_asset_id`; không cộng lại `assets.purchase_price`.
- Dashboard hiển thị chi mua tài sản của tuần hiện tại, tháng hiện tại, quý hiện tại và năm hiện tại.
- Tuần bắt đầu từ thứ Hai; các kỳ và ngày hiển thị được tính theo múi giờ của không gian.

## Trạng thái triển khai hiện tại

- Đã có ứng dụng Next.js.
- Đã có ứng dụng Expo React Native.
- Mobile đã có Expo Router, đăng nhập/session native, danh sách tìm kiếm, chi tiết, thêm và chỉnh sửa tài sản.
- Mobile đã có thêm/chỉnh sửa lịch sử nhiều linh kiện, chọn danh mục chuẩn và tải ảnh/PDF lên Cloudinary thông qua API server.
- Đã có package domain và validation dùng chung.
- Web đã có dashboard tổng hợp; mobile hiện dùng danh sách tài sản làm màn hình chính sau đăng nhập.
- Đã có API kiểm tra trạng thái.
- Đã có cấu hình PostgreSQL, Drizzle ORM và migration có phiên bản.
- Đã có đăng ký, đăng nhập, session và tự tạo Không gian cá nhân.
- Đã có tạo/chọn Không gian gia đình, lời mời bằng liên kết, quản lý vai trò và thành viên.
- Đã có một tài sản xuất hiện trong nhiều không gian và kiểm tra quyền theo Không gian quản lý gốc.
- Đã có danh sách, tìm kiếm, lọc, thêm mới, chỉnh sửa và trang chi tiết tài sản cơ bản.
- Đã có thùng rác 7 ngày cho tài sản trên web.
- Đã có tải lên, lưu metadata và tải xuống giấy tờ/ảnh qua Cloudinary.
- Đã có dòng thời gian và luồng thêm lịch sử sử dụng, bảo trì, sửa chữa cùng nhiều linh kiện/vật tư.
- Đã có lịch sử dùng tiền trên web với nhiều mặt hàng/dịch vụ, tìm kiếm sâu, chỉnh sửa, phân quyền và thùng rác 7 ngày.
- Mobile đã có lịch sử dùng tiền và màn hình tạo/chọn không gian hiện hành.
- Đã có aside dùng chung cho các trang con đã đăng nhập và điều hướng mobile tương ứng.
- Đã có Dockerfile, hai cấu hình Docker Compose, healthcheck và hướng dẫn cài đặt, nâng cấp, sao lưu/khôi phục PostgreSQL.
- Đã có test cho chính sách quyền, kiểm tra tham chiếu khoản chi, phân bổ số thực trả và đồng bộ thông tin mua sang tài sản.
