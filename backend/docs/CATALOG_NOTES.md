# Ghi chú triển khai Catalog

## Phạm vi

Catalog phục vụ khách/user; danh sách endpoint và quy tắc nằm tại API.md mục 5.6. Không bao gồm Admin Catalog/Inventory hoặc ghi/duyệt review. Không cần migration.

## Các quyết định áp dụng

- API.md ưu tiên hơn PDF; các sort cũ trong hợp đồng FE–BE được cập nhật.
- Dùng slug cho sách và danh mục; UUID cho tác giả. Route liên quan/review nhận slug sách.
- Tìm kiếm sách gộp vào `/books?q=...`; chưa có `/search` tổng hợp vì chưa thống nhất phân trang nhiều loại tài nguyên.
- Giá lọc/sort là giá thực bán; danh mục cha bao gồm con. Bán chạy toàn thời gian. Mới về theo ngày tạo.
- Mỗi lần đọc chi tiết thành công tăng một lượt xem, chưa chống tăng do refresh/bot.
- Facets bỏ filter của nhóm đang tính; parent count gồm sách con, COUNT DISTINCT tránh đếm trùng.
- Query phân trang ID trước rồi tải tác giả theo nhóm; tránh LIMIT cắt quan hệ và sai tổng sách.
- Các API có đăng nhập tùy chọn: thiếu header được xem như guest, gửi header sai trả 401. Route public cũ giữ nguyên hành vi.

## Điểm còn cần lưu ý

- DB không cưỡng chế cây danh mục hai cấp; khi làm CRUD admin cần kiểm tra độ sâu và vòng lặp.
- Slug là unique kể cả sách đã xóa mềm; không tái sử dụng slug khi tạo sách mới nếu không thay đổi thiết kế.
- Bộ đếm yêu thích/rating do trigger quản lý; Catalog không tự cập nhật. soldCount thuộc luồng giao hàng.
- Danh sách tác giả/NXB có thể gồm đối tượng chưa có sách công khai; suggestions chỉ trả thông tin cơ bản của đối tượng, không lộ sách ẩn.
- Các nhóm truy vấn list/count/facets không dùng snapshot chung; số lượng có thể đổi giữa các truy vấn khi quản trị cập nhật đồng thời.
- Chưa cache Catalog để tránh dữ liệu giá/tồn kho hoặc isFavorited bị cũ hay trộn giữa người dùng.

## Môi trường kiểm chứng

- Cần cài dependency của bản pull mới. `npm`/`npx` trên PATH máy hiện trỏ tới đường dẫn thiếu; có thể gọi bản npm trong thư mục cài Node hoặc sửa PATH.
- Node 24.12 hiện cảnh báo engine của một số dependency CLI yêu cầu Node mới hơn. Không thay phiên bản dependency trong đợt Catalog.
- `.env` hiện có cấu hình DB/Storage, chưa đủ Redis/JWT/mail cho toàn bộ AppModule; không tự điền secret giả hoặc thay cấu hình của nhóm.
- Không chạy migration/seed hay sửa dữ liệu dùng chung để kiểm thử.
- Kết nối Supabase đã hoạt động sau khi chủ dự án resume project. Lỗi `tenant/user ... not found` trước đó không còn xuất hiện; không cần đổi DATABASE_URL.
- Đã có bộ integration opt-in: đặt `CATALOG_DB_TEST=1` rồi chạy Vitest; bộ này chỉ đọc và rollback transaction. Đã thực thi trên PostgreSQL thật: các sort sách, truy vấn tìm kiếm/lọc, facets, danh sách tác giả/NXB, suggestions và home.
- Kiểm thử HTTP dùng service giả lập để xác minh route, guard, validation, response và Swagger. Kiểm thử đơn vị dựng metadata TypeORM thật và kiểm tra câu SQL, bổ trợ cho integration.
- Kết quả sau khi Supabase resume: TypeScript, lint và build đã đạt; toàn bộ suite với integration có 47 test đạt, 1 test bỏ qua vì DB chưa có sách công khai. Cần có dữ liệu mẫu để kiểm chứng related/reviews và kết quả có dữ liệu (quan hệ, thứ tự, phân trang) trên DB thật. Chưa kiểm chứng tăng lượt xem đồng thời trên DB thật; đã kiểm tra câu UPDATE nguyên tử và giá trị trả về ở unit test.
- Driver pg có cảnh báo deprecation khi test dùng một transaction/connection cho các truy vấn song song của home/facets. Hiện không gây lỗi test; runtime dùng repository qua pool, không ép các truy vấn này vào một transaction như bộ integration.
