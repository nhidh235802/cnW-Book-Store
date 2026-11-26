# Member API — session 15/11/2026

## Phạm vi bàn giao

30 endpoint mới: hồ sơ/địa chỉ 6, đơn hàng 3, yêu thích 3, review 3, khiếu nại 3, trả hàng/hoàn tiền 4, ngân hàng/giao dịch 6, upload 2. Danh sách và contract: [API.md mục 5.18](API.md#518-member--30-api-mới-15112026). Mọi route yêu cầu JWT và giới hạn dữ liệu theo user hiện tại.

Module `src/member` tách controller, DTO request/response và bốn service (account, orders, content, returns). AppModule đã đăng ký module. Tận dụng DataSource/TypeORM, SettingsService, MailService và StorageService hiện có. Không thêm package, migration hay biến môi trường.

## Các quyết định đã áp dụng

- Sổ địa chỉ tối đa 10; luôn có đúng một mặc định khi danh sách không rỗng. Khóa user trong transaction để các thao tác thêm/xóa/đổi mặc định của cùng user được tuần tự hóa. Ngân hàng dùng cùng quy tắc mặc định; chặn trùng ngân hàng + số tài khoản của một user.
- Review không yêu cầu mua. Nhãn đã mua là snapshot từ đơn delivered/completed; mỗi user/sách chỉ một review, chưa cho sửa/xóa hoặc gửi lại review rejected.
- Ảnh tối đa 5; trả hàng bắt buộc ít nhất 1 ảnh. Kiểm tra bucket, namespace user và sự tồn tại của ảnh upload. Minh chứng private được ký URL khi đọc chi tiết đã kiểm tra quyền; không lưu signed URL vào DB.
- Tạo yêu cầu trả hàng khóa đơn gốc và kiểm tra hạn ngay sau khi lấy khóa. Đúng mốc hết hạn không được trả. Yêu cầu rejected không gửi lại nhưng không chặn hoàn tất đơn.
- Hoàn tiền mô phỏng, không gọi SePay. Khóa user → yêu cầu trả hàng → đơn → payment, kiểm tra tiền hoàn từ dữ liệu server. Chuyển trạng thái yêu cầu/payment cùng transaction. Retry cùng thông tin ngân hàng sau completed không ghi lại hoặc hoàn lần nữa; không thực hiện lại saveAsDefault.
- Lịch sử giao dịch có hai loại payment/refund, đọc trong cùng snapshot DB; không cộng hai loại để tính doanh thu. Refund approved là khoản chờ hoàn; completed mới là hoàn xong.
- Các màn hình dùng GET /auth/me và POST /uploads/avatar đã có, sau đó PATCH /users/me để lưu avatar. Không bổ sung GET hồ sơ trùng chức năng.

## Sửa lỗi liên quan ở Admin

Kiểm thử xuyên suốt phát hiện TypeORM PostgreSQL trả raw UPDATE theo dạng `[rows, affectedCount]`, trong khi Admin Returns và Orders đọc như `rows`.

- Returns: chuyển UPDATE RETURNING sang CTE + SELECT, lấy đúng stock sau khi cộng kho; trước đó stock_after có thể thành undefined và transaction duyệt trả hàng thất bại.
- Orders: cùng cách sửa để kiểm tra đúng 0 dòng khi có thao tác khác đổi trạng thái trước. Tránh ghi thêm lịch sử hoặc thực hiện tác động giao hàng hai lần.
- Chi tiết khiếu nại/trả hàng phía Admin trả signed URL thay vì đường dẫn private không mở được.

## Kiểm thử

Kết quả kiểm chứng session: TypeScript và `npm run build` đạt; `npm run lint` không có lỗi, còn hai cảnh báo có sẵn `no-useless-spread` trong Admin Books/Reviews. Chạy toàn bộ Vitest với `MEMBER_DB_TEST=1`: **64 passed, 7 skipped** (các bài tích hợp cũ chưa bật), gồm **6 bài PostgreSQL Member đạt**. `git diff --check` đạt.

- HTTP/Swagger: kiểm đếm 30 route mới (+ avatar có sẵn), yêu cầu Bearer ở mọi route, response schema, chống sửa role/userId, enum/query/path sai, null boolean, review không cần đơn, chặn tự gán nhãn đã mua, ảnh quá số lượng và form hoàn tiền tự gán số tiền.
- Storage unit: đúng owner/bucket/file tồn tại; chặn đường dẫn của người khác, traversal, URL ngoài và signed URL làm input.
- PostgreSQL tích hợp: dùng bảng TEMP sao chép schema hiện hành và các trigger nghiệp vụ liên quan, rollback khi kết thúc. Kiểm tra địa chỉ/mặc định/giới hạn 10, review trùng, favorite lặp, ownership, hoàn tất đơn, trả hàng quá hạn, rejected không gửi lại, Admin duyệt → hoàn kho → form hoàn tiền → payment refunded và lịch sử giao dịch.
- Tình huống cập nhật cạnh tranh Admin/Member được kiểm tra bằng cách mô phỏng bản đọc trạng thái cũ rồi chạy UPDATE có điều kiện thật trên PostgreSQL; chưa phải bài load test nhiều kết nối đồng thời.
- Mail và Storage được giả lập trong bộ kiểm thử DB: không gửi email hoặc upload ảnh thật. Bảng TEMP không sao chép FK bằng LIKE; đây không phải bản kiểm thử toàn bộ FK hay cấu hình Storage production.

Chạy kiểm thử thường: `npm test`. Bật kiểm thử DB Member trên kết nối `.env` (PowerShell):

```powershell
$env:MEMBER_DB_TEST='1'
npx vitest run
Remove-Item Env:MEMBER_DB_TEST
```

## Phần giữ lại giai đoạn sau

Webhook SePay; API thanh toán lại; các worker S07/S08/S09; bốn API Cart hoãn trước đó. Review toàn shop và sửa/xóa review không nằm trong 30 endpoint lần này.

Banking đang chờ chưa được tự xác nhận nếu chưa có webhook. Có thể kiểm chứng luồng giao hàng/trả hàng/hoàn tiền bằng COD. Khi triển khai S09, dùng quy tắc chặn yêu cầu requested/approved, không để yêu cầu rejected khiến đơn bị kẹt mãi ở delivered.

Ảnh đã upload nhưng người dùng bỏ form có thể còn trên Storage; chưa bổ sung tác vụ dọn ảnh mồ côi. Ảnh review ở bucket public theo thiết kế Storage hiện hành; trạng thái pending chỉ chặn xuất hiện trong API review công khai, không khiến URL ảnh thành private.
