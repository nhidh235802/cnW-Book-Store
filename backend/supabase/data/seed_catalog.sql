-- Seed thêm 86 sách (hư cấu) cho các danh mục: 21 danh mục đang trống mỗi mục 4 cuốn,
-- thêm 1 cuốn cho "Hồi ký & Tự truyện" và 1 cuốn cho "Trinh thám & Bí ẩn".
--
-- Tồn kho của sách mới đi qua 6 phiếu nhập (stock_imports + stock_import_items + stock_movements
-- loại import), giống admin tạo phiếu nhập trên hệ thống.
--
-- Sách mới chưa có bìa (cover_url null): chạy tiếp `python generate_covers.py` để vẽ và tải bìa lên Storage.
--
-- Dấu hiệu nhận biết để dọn: stock_imports.note bắt đầu bằng 'seed:catalog'. Hoàn tác: seed_catalog_cleanup.sql.
-- Cần: đủ 23 danh mục (theo slug) bên dưới, 4 nhà xuất bản của seed_bookshop.sql và ít nhất một admin.
-- Chạy được một lần (chạy lại sẽ báo lỗi và không đổi gì).

begin;
set local search_path = public, extensions;

do $$
begin
  if not exists (select 1 from users where role = 'admin' and deleted_at is null) then
    raise exception 'Cần ít nhất một tài khoản admin (người lập phiếu nhập)';
  end if;
  if not exists (select 1 from publishers) then
    raise exception 'Chưa có nhà xuất bản nào (chạy seed_bookshop.sql trước)';
  end if;
  if exists (select 1 from stock_imports where note like 'seed:catalog%') then
    raise exception 'Seed catalog đã được chạy. Chạy seed_catalog_cleanup.sql trước nếu muốn tạo lại';
  end if;
end $$;

select setseed(0.2028);

create temp table seed_src (
  n int generated always as identity,
  cat text, title text, author text, price int, pages int, year int, descr text
) on commit drop;

insert into seed_src (cat, title, author, price, pages, year, descr) values
-- Công nghệ thông tin
('cong-nghe-thong-tin', 'Lập Trình Từ Con Số Không', 'Đặng Khải Minh', 145000, 312, 2023, 'Dẫn người chưa từng viết mã đi từ biến, vòng lặp đến một ứng dụng nhỏ chạy được. Mỗi chương kết thúc bằng bài tập có lời giải.'),
('cong-nghe-thong-tin', 'Cơ Sở Dữ Liệu Trong Thực Chiến', 'Lương Thế Anh', 189000, 368, 2022, 'Thiết kế bảng, viết truy vấn và đọc kế hoạch thực thi qua các tình huống của một cửa hàng trực tuyến.'),
('cong-nghe-thong-tin', 'An Toàn Mạng Cho Người Bận Rộn', 'Đặng Khải Minh', 119000, 224, 2024, 'Những thói quen đơn giản để giữ tài khoản, thiết bị và dữ liệu gia đình an toàn, không cần biết kỹ thuật sâu.'),
('cong-nghe-thong-tin', 'Kiến Trúc Phần Mềm Bằng Hình Vẽ', 'Lương Thế Anh', 235000, 296, 2024, 'Hơn một trăm sơ đồ giải thích cách chia hệ thống thành các phần dễ hiểu, dễ sửa và dễ mở rộng.'),
-- Địa lý & Du lịch
('dia-ly-du-lich', 'Dọc Miền Duyên Hải', 'Phùng Nhật Hạ', 132000, 264, 2021, 'Hành trình theo đường biển từ Bắc vào Nam, ghi lại làng chài, hải đăng và những bữa cơm nhà.'),
('dia-ly-du-lich', 'Một Mình Qua Những Cung Đèo', 'Phùng Nhật Hạ', 118000, 240, 2023, 'Nhật ký chạy xe máy một mình trên vùng núi phía Bắc, kèm kinh nghiệm chuẩn bị và giữ an toàn.'),
('dia-ly-du-lich', 'Bản Đồ Kể Chuyện', 'Marek Ostrowski', 215000, 208, 2019, 'Vì sao bản đồ lại vẽ như thế? Câu chuyện về kinh tuyến, phép chiếu và những vùng đất từng chỉ có trong tưởng tượng.'),
('dia-ly-du-lich', 'Phố Cổ Và Chợ Sớm', 'Tôn Nữ Hoài An', 98000, 192, 2022, 'Những buổi sáng ở các khu chợ lâu đời, nơi nhịp sống của một thành phố hiện ra rõ nhất.'),
-- Giáo dục
('giao-duc', 'Lớp Học Không Tiếng Quát', 'Vương Thục Quyên', 109000, 232, 2023, 'Các cách đặt quy tắc, lắng nghe và khích lệ để lớp học trật tự mà học sinh không sợ hãi.'),
('giao-duc', 'Dạy Con Tự Học', 'Vương Thục Quyên', 105000, 216, 2022, 'Giúp trẻ tự lên kế hoạch, tự kiểm tra bài và dần không cần người lớn ngồi cạnh.'),
('giao-duc', 'Phương Pháp Ghi Nhớ Cho Học Sinh', 'Trịnh Gia Bách', 86000, 176, 2024, 'Ôn tập ngắt quãng, sơ đồ tư duy và tự kiểm tra, trình bày bằng ví dụ từ bài học ở trường.'),
('giao-duc', 'Người Thầy Của Những Câu Hỏi', 'Trịnh Gia Bách', 128000, 256, 2020, 'Một cách dạy bắt đầu từ câu hỏi của học trò thay vì đáp án của thầy.'),
-- Khoa học
('khoa-hoc', 'Vũ Trụ Trong Một Tách Trà', 'Elena Vashchenko', 168000, 288, 2021, 'Nhiệt, sóng và hạt được giải thích qua những gì xảy ra trên bàn trà mỗi buổi sáng.'),
('khoa-hoc', 'Bí Mật Của Những Chiếc Lá', 'Mai Đăng Khoa', 142000, 244, 2022, 'Cây cối thở, ăn và báo động cho nhau như thế nào, kể bằng giọng văn gần gũi.'),
('khoa-hoc', 'Bộ Não Biết Đoán Trước', 'Elena Vashchenko', 179000, 320, 2023, 'Khoa học thần kinh cho thấy não không chỉ ghi nhận mà liên tục dự đoán thế giới xung quanh.'),
('khoa-hoc', 'Câu Chuyện Của Các Nguyên Tố', 'Mai Đăng Khoa', 156000, 272, 2020, 'Từ sắt trong máu đến lithium trong pin: mỗi nguyên tố là một mẩu lịch sử của loài người.'),
-- Kiến thức tổng hợp
('kien-thuc-tong-hop', 'Một Nghìn Câu Hỏi Vì Sao', 'Nhóm biên soạn Lá Mới', 195000, 420, 2023, 'Giải đáp ngắn gọn những thắc mắc về tự nhiên, cơ thể, công nghệ và đời sống.'),
('kien-thuc-tong-hop', 'Sổ Tay Hiểu Biết Hằng Ngày', 'Nhóm biên soạn Lá Mới', 89000, 200, 2022, 'Những kiến thức nhỏ mà hữu ích: đọc nhãn thực phẩm, hiểu hóa đơn điện, xử lý sự cố trong nhà.'),
('kien-thuc-tong-hop', 'Lược Sử Những Phát Minh Nhỏ', 'Hứa Quang Vinh', 134000, 268, 2021, 'Cái kẹp giấy, khóa kéo, bút bi: những thứ tưởng hiển nhiên đã ra đời gian nan ra sao.'),
('kien-thuc-tong-hop', 'Thế Giới Qua Những Con Số', 'Hứa Quang Vinh', 126000, 224, 2024, 'Cách đọc số liệu và biểu đồ để không bị những con số đánh lừa.'),
-- Kinh tế
('kinh-te', 'Kinh Tế Học Ở Quán Cà Phê', 'Doãn Minh Triết', 138000, 280, 2023, 'Cung cầu, lạm phát và cạnh tranh được kể qua chuyện buôn bán của một quán nhỏ đầu ngõ.'),
('kinh-te', 'Dòng Chảy Hàng Hóa', 'Doãn Minh Triết', 172000, 304, 2022, 'Theo chân một chiếc áo từ cánh đồng bông đến tủ quần áo để hiểu chuỗi cung ứng toàn cầu.'),
('kinh-te', 'Giá Của Sự Lựa Chọn', 'Helen Okonkwo', 164000, 296, 2020, 'Chi phí cơ hội hiện diện trong mọi quyết định, từ chọn nghề đến chọn bữa trưa.'),
('kinh-te', 'Thị Trường Và Đám Đông', 'Helen Okonkwo', 188000, 344, 2021, 'Vì sao đám đông đôi khi định giá rất chuẩn, đôi khi lại cùng nhau sai lầm.'),
-- Lịch sử
('lich-su', 'Những Con Đường Muối', 'Bạch Văn Sử', 158000, 312, 2019, 'Muối từng quý như tiền. Cuốn sách lần theo các tuyến buôn muối đã định hình làng mạc và biên giới.'),
('lich-su', 'Thành Xưa Dưới Lớp Đất', 'Bạch Văn Sử', 182000, 336, 2022, 'Khảo cổ học kể gì về những tòa thành đã biến mất khỏi mặt đất.'),
('lich-su', 'Lịch Sử Qua Bữa Ăn', 'Marek Ostrowski', 149000, 288, 2021, 'Gạo, bánh mì và gia vị đã làm nên đế chế, chiến tranh và những cuộc di cư như thế nào.'),
('lich-su', 'Người Giữ Biên Niên', 'Tôn Nữ Hoài An', 126000, 252, 2023, 'Chân dung những người chép sử vô danh và cái giá của việc ghi lại sự thật.'),
-- Marketing
('marketing', 'Kể Chuyện Để Bán Hàng', 'Lâm Bảo Trân', 129000, 240, 2024, 'Cách tìm ra câu chuyện thật của sản phẩm và kể sao cho khách muốn nghe tiếp.'),
('marketing', 'Một Trăm Khách Hàng Đầu Tiên', 'Lâm Bảo Trân', 147000, 264, 2023, 'Hướng dẫn từng bước để cửa hàng mới tìm, phục vụ và giữ chân nhóm khách đầu tiên.'),
('marketing', 'Nội Dung Có Hồn', 'Quách Tuấn Kiệt', 115000, 216, 2022, 'Viết bài, chụp ảnh và làm video đúng giọng thương hiệu mà không chạy theo mọi trào lưu.'),
('marketing', 'Đọc Vị Người Mua', 'Quách Tuấn Kiệt', 136000, 248, 2021, 'Phỏng vấn, quan sát và phân tích dữ liệu để biết khách thật sự cần gì.'),
-- Nấu ăn
('nau-an', 'Bếp Nhà Ba Miền', 'Tạ Ngọc Diệp', 225000, 272, 2023, 'Sáu mươi món cơm nhà đặc trưng Bắc, Trung, Nam với nguyên liệu dễ mua ở chợ.'),
('nau-an', 'Bữa Tối Trong Ba Mươi Phút', 'Tạ Ngọc Diệp', 139000, 184, 2024, 'Thực đơn cả tuần cho người đi làm về muộn, kèm danh sách đi chợ.'),
('nau-an', 'Lò Nướng Đầu Tiên Của Tôi', 'Claire Dubois', 198000, 208, 2022, 'Bánh mì, bánh quy và bánh bông lan cho người mới, giải thích rõ vì sao mẻ bánh hỏng.'),
('nau-an', 'Rau Củ Lên Ngôi', 'Claire Dubois', 175000, 224, 2021, 'Món chay đậm vị lấy rau củ theo mùa làm nhân vật chính.'),
-- Nghệ thuật
('nghe-thuat', 'Học Vẽ Bằng Mắt', 'Ninh Họa My', 162000, 176, 2023, 'Tập quan sát hình, khối và ánh sáng trước khi học cách cầm bút.'),
('nghe-thuat', 'Màu Nước Cuối Tuần', 'Ninh Họa My', 189000, 160, 2024, 'Hai mươi bài vẽ màu nước ngắn, mỗi bài hoàn thành trong một buổi chiều.'),
('nghe-thuat', 'Nhiếp Ảnh Đời Thường', 'Quan Đức Phong', 205000, 232, 2022, 'Chụp gia đình, đường phố và bữa cơm bằng chiếc máy bạn đang có.'),
('nghe-thuat', 'Đi Xem Bảo Tàng', 'Quan Đức Phong', 148000, 248, 2020, 'Cách đứng trước một bức tranh mà không thấy mình lạc lõng.'),
-- Ngoại ngữ
('ngoai-ngu', 'Tiếng Anh Mỗi Ngày Mười Phút', 'Khúc Thanh Tâm', 99000, 240, 2024, 'Chín mươi bài học ngắn theo tình huống quen thuộc, có phần tự kiểm tra sau mỗi tuần.'),
('ngoai-ngu', 'Từ Vựng Theo Câu Chuyện', 'Khúc Thanh Tâm', 112000, 264, 2023, 'Ghi nhớ từ mới qua những truyện ngắn nối tiếp nhau thay vì danh sách khô khan.'),
('ngoai-ngu', 'Nhập Môn Tiếng Nhật Qua Tranh', 'Sato Haruka', 135000, 208, 2022, 'Bảng chữ cái và mẫu câu cơ bản được minh họa sinh động cho người bắt đầu.'),
('ngoai-ngu', 'Tiếng Hàn Cho Người Đi Làm', 'Park Seo Yun', 143000, 256, 2023, 'Mẫu câu email, họp và giao tiếp công sở kèm ghi chú về văn hóa ứng xử.'),
-- Pháp luật
('phap-luat', 'Hợp Đồng Đọc Sao Cho Hiểu', 'Luật sư Cao Thanh Bình', 118000, 232, 2023, 'Những điều khoản hay bị bỏ qua trong hợp đồng thuê nhà, lao động và mua bán.'),
('phap-luat', 'Quyền Của Người Tiêu Dùng', 'Luật sư Cao Thanh Bình', 92000, 184, 2022, 'Tình huống thường gặp khi mua hàng lỗi, giao sai hay bị từ chối bảo hành, và cách phản hồi.'),
('phap-luat', 'Pháp Luật Cho Người Khởi Nghiệp', 'Ông Thị Lệ Quân', 154000, 296, 2024, 'Chọn loại hình doanh nghiệp, giữ tài sản trí tuệ và tránh tranh chấp giữa những người sáng lập.'),
('phap-luat', 'Phiên Tòa Và Lẽ Công Bằng', 'Ông Thị Lệ Quân', 137000, 272, 2020, 'Qua các vụ án giả định, bàn về chứng cứ, quyền được bào chữa và giới hạn của luật.'),
-- Phát triển bản thân
('phat-trien-ban-than', 'Thói Quen Nhỏ, Thay Đổi Lớn Dần', 'Nghiêm Hải Đăng', 108000, 224, 2023, 'Bắt đầu từ việc dễ đến mức không thể từ chối, rồi để thời gian làm phần còn lại.'),
('phat-trien-ban-than', 'Dám Nói Không', 'Nghiêm Hải Đăng', 95000, 192, 2022, 'Từ chối khéo léo để giữ sức cho những điều quan trọng mà không làm mất lòng.'),
('phat-trien-ban-than', 'Sắp Xếp Lại Một Ngày', 'Grace Lindqvist', 116000, 216, 2024, 'Một cách lên lịch theo năng lượng thay vì chỉ theo đồng hồ.'),
('phat-trien-ban-than', 'Bắt Đầu Lại Ở Tuổi Ba Mươi', 'Grace Lindqvist', 124000, 248, 2021, 'Chuyện đổi nghề, học lại và tha thứ cho những ngã rẽ đã qua.'),
-- Quản trị & Lãnh đạo
('quan-tri-lanh-dao', 'Lần Đầu Làm Trưởng Nhóm', 'Thái Vĩnh Hưng', 146000, 272, 2024, 'Giao việc, góp ý và họp một-một cho người vừa được cất nhắc.'),
('quan-tri-lanh-dao', 'Cuộc Họp Hai Mươi Phút', 'Thái Vĩnh Hưng', 104000, 168, 2023, 'Chuẩn bị, dẫn dắt và chốt việc để cuộc họp không kéo dài vô ích.'),
('quan-tri-lanh-dao', 'Lãnh Đạo Bằng Câu Hỏi', 'Helen Okonkwo', 169000, 288, 2022, 'Người quản lý không cần biết mọi đáp án nếu biết hỏi đúng người, đúng lúc.'),
('quan-tri-lanh-dao', 'Đội Ngũ Không Ngại Sai', 'Daniel Mbeki', 183000, 312, 2021, 'Xây dựng nơi mà lỗi được báo sớm và được học hỏi thay vì che giấu.'),
-- Sức khỏe
('suc-khoe', 'Ngủ Đủ Để Sống Khỏe', 'Bác sĩ Lưu An Nhiên', 122000, 240, 2023, 'Hiểu nhịp ngủ và điều chỉnh thói quen buổi tối một cách nhẹ nhàng.'),
('suc-khoe', 'Ăn Uống Cân Bằng', 'Bác sĩ Lưu An Nhiên', 133000, 256, 2022, 'Cách xây dựng bữa ăn hợp lý mà không cần kiêng khem cực đoan.'),
('suc-khoe', 'Lưng Thẳng Nơi Bàn Giấy', 'Ngô Phúc Khang', 97000, 160, 2024, 'Các động tác giãn cơ ngắn và cách bố trí chỗ ngồi cho dân văn phòng.'),
('suc-khoe', 'Đi Bộ Mỗi Ngày', 'Ngô Phúc Khang', 88000, 152, 2021, 'Từ một nghìn bước đến thói quen vận động bền vững cho mọi lứa tuổi.'),
-- Tài chính & Đầu tư
('tai-chinh-dau-tu', 'Quản Lý Tiền Lương Đầu Tiên', 'Kiều Minh Phát', 106000, 208, 2024, 'Chia thu nhập, lập quỹ dự phòng và tránh nợ tiêu dùng ngay từ tháng lương đầu.'),
('tai-chinh-dau-tu', 'Đầu Tư Chậm Mà Chắc', 'Kiều Minh Phát', 159000, 280, 2023, 'Lãi kép, phân bổ tài sản và sự kiên nhẫn, giải thích không dùng thuật ngữ khó.'),
('tai-chinh-dau-tu', 'Đọc Báo Cáo Tài Chính', 'Daniel Mbeki', 196000, 336, 2022, 'Ba bảng báo cáo nói gì về sức khỏe của một doanh nghiệp.'),
('tai-chinh-dau-tu', 'Tiền Bạc Trong Gia Đình', 'Doãn Minh Triết', 117000, 224, 2021, 'Cách vợ chồng, cha mẹ và con cái nói chuyện tiền mà không cãi nhau.'),
-- Tâm lý học
('tam-ly-hoc', 'Hiểu Cơn Giận Của Mình', 'Tiến sĩ Đoàn Mỹ Linh', 128000, 248, 2023, 'Cơn giận đang muốn nói điều gì, và làm sao đáp lại nó mà không làm tổn thương ai.'),
('tam-ly-hoc', 'Tâm Lý Học Của Sự Trì Hoãn', 'Tiến sĩ Đoàn Mỹ Linh', 134000, 256, 2024, 'Trì hoãn không hẳn là lười. Cuốn sách chỉ ra cảm xúc đứng sau và cách gỡ từng chút.'),
('tam-ly-hoc', 'Vì Sao Ta Nhớ Sai', 'Peter Halvorsen', 166000, 296, 2020, 'Ký ức được dựng lại mỗi lần ta nhớ, và đó là lý do hai người kể một chuyện khác nhau.'),
('tam-ly-hoc', 'Lắng Nghe Để Chữa Lành', 'Peter Halvorsen', 141000, 264, 2022, 'Kỹ năng ở bên một người đang buồn mà không vội khuyên bảo.'),
-- Thể thao
('the-thao', 'Chạy Bộ Cho Người Mới Bắt Đầu', 'Ngô Phúc Khang', 113000, 200, 2023, 'Giáo án tám tuần từ đi bộ đến chạy liền năm cây số.'),
('the-thao', 'Bên Kia Vạch Đích', 'Triệu Quốc Bảo', 125000, 248, 2022, 'Những câu chuyện về vận động viên phong trào và lý do họ không bỏ cuộc.'),
('the-thao', 'Chiến Thuật Sân Cỏ', 'Triệu Quốc Bảo', 152000, 280, 2021, 'Đội hình, pressing và chuyển trạng thái được giải thích bằng sơ đồ dễ hiểu.'),
('the-thao', 'Bơi Lội Từ A Đến Z', 'Châu Hải Yến', 108000, 184, 2024, 'Làm quen với nước, tập thở và hoàn thiện bốn kiểu bơi.'),
-- Thơ ca
('tho-ca', 'Mưa Trên Mái Ngói Cũ', 'Hàn Thủy Tiên', 79000, 128, 2022, 'Tập thơ về quê nhà, về mẹ và những chiều mưa không vội tạnh.'),
('tho-ca', 'Gửi Người Ở Cuối Mùa', 'Hàn Thủy Tiên', 85000, 136, 2023, 'Những bài thơ tình viết như thư tay, dịu và tiếc.'),
('tho-ca', 'Lục Bát Trên Đường', 'Vũ Lam Giang', 72000, 112, 2020, 'Thể thơ cũ kể chuyện xe buýt, tiệm sửa khóa và gánh hàng đêm.'),
('tho-ca', 'Khoảng Lặng Giữa Hai Câu', 'Vũ Lam Giang', 95000, 144, 2024, 'Thơ tự do ngắn, chừa nhiều chỗ trống cho người đọc điền vào.'),
-- Tôn giáo & Triết học
('ton-giao-triet-hoc', 'Triết Học Cho Ngày Thường', 'Giản Tư Duy', 139000, 272, 2023, 'Mang những câu hỏi lớn về hạnh phúc và công bằng vào chuyện đi làm, đi chợ.'),
('ton-giao-triet-hoc', 'Đối Thoại Dưới Gốc Đa', 'Giản Tư Duy', 116000, 224, 2021, 'Hai ông cháu trò chuyện về cái đúng, cái sai và sự biết đủ.'),
('ton-giao-triet-hoc', 'Những Ngôi Đền Trong Lòng Người', 'Marek Ostrowski', 163000, 288, 2019, 'Tìm hiểu vai trò của nghi lễ và đức tin trong đời sống nhiều cộng đồng.'),
('ton-giao-triet-hoc', 'Tĩnh Lặng Giữa Ồn Ào', 'Thích Nhàn Vân', 102000, 192, 2022, 'Những bài thực tập chú tâm ngắn cho người sống ở thành phố.'),
-- Truyện tranh
('truyen-tranh', 'Mèo Mướp Làm Thám Tử (Tập 1)', 'Bút Chì Xanh', 45000, 128, 2024, 'Chú mèo mướp lười biếng bất đắc dĩ phải tìm ra kẻ lấy trộm hộp cá khô của cả xóm.'),
('truyen-tranh', 'Mèo Mướp Làm Thám Tử (Tập 2)', 'Bút Chì Xanh', 45000, 128, 2024, 'Chiếc chuông chùa biến mất ngay trước ngày hội, và dấu chân để lại không giống của loài nào.'),
('truyen-tranh', 'Biệt Đội Tổ Dân Phố', 'Cọ Béo', 52000, 144, 2023, 'Bốn ông bà hưu trí lập đội giải cứu khu phố khỏi đủ loại rắc rối dở khóc dở cười.'),
('truyen-tranh', 'Cậu Bé Và Con Robot Rỉ Sét', 'Cọ Béo', 58000, 160, 2022, 'Tình bạn giữa một cậu bé nhút nhát và con robot nhặt được ở bãi phế liệu.'),
-- Bổ sung hai danh mục còn ít sách
('hoi-ky-tu-truyen', 'Tiệm Sửa Radio Của Cha', 'Hứa Quang Vinh', 121000, 248, 2021, 'Hồi ký về tuổi thơ bên chiếc bàn đầy ốc vít và người cha ít nói.'),
('trinh-tham-bi-an', 'Chuyến Tàu Đêm Số Bảy', 'R.M. Larner', 137000, 336, 2023, 'Một hành khách biến mất giữa hai ga, và bảy người cùng toa đều nói chưa từng thấy anh ta.');

do $$
declare missing text;
begin
  select string_agg(distinct s.cat, ', ') into missing
    from seed_src s where not exists (select 1 from categories c where c.slug = s.cat);
  if missing is not null then raise exception 'Thiếu danh mục: %', missing; end if;
end $$;

-- Slug không dấu, dùng chung cho sách và tác giả
create function pg_temp.slugify(t text) returns text language sql immutable as
$$ select trim(both '-' from regexp_replace(lower(public.f_unaccent(t)), '[^a-z0-9]+', '-', 'g')) $$;

-- 1. Tác giả mới (tác giả đã có thì dùng lại). id suy ra từ slug để file cleanup nhận ra.
insert into authors (id, name, slug, bio)
select md5('seed:catalog:author:' || pg_temp.slugify(author))::uuid,
       author, pg_temp.slugify(author),
       'Tác giả có sách thuộc mảng ' || string_agg(distinct c.name, ', ') || '.'
from seed_src s join categories c on c.slug = s.cat
group by author
on conflict (slug) do nothing;

-- 2. Sáu phiếu nhập, mỗi phiếu một nhà cung cấp, cách nhau 5 ngày
create temp table seed_batch on commit drop as
with pubs as (
  select id, name, row_number() over (order by slug) - 1 as i, count(*) over () as total from publishers
)
select b as batch, gen_random_uuid() as import_id, p.id as publisher_id, p.name as supplier,
       now() - (27 - b * 5) * interval '1 day' as imported_at
from generate_series(0, 5) b
join pubs p on p.i = b % p.total;

create temp table seed_book on commit drop as
select s.n, gen_random_uuid() as id, s.title, pg_temp.slugify(s.title) as slug, s.cat, s.author,
       s.price::bigint as price,
       case when random() < 0.25 then (round(s.price * 0.85 / 1000) * 1000)::bigint end as sale_price,
       s.pages, s.year,
       s.descr || E'\n\nHình thức: ' || case when random() < 0.2 then 'Bìa cứng' else 'Bìa mềm (Phổ thông)' end
               || ' | ISBN: 989-99-' || lpad(s.n::text, 4, '0') || '-' || lpad(floor(random() * 1000)::int::text, 3, '0') || '-0' as descr,
       20 + floor(random() * 60)::int as qty,
       b.import_id, b.publisher_id,
       b.imported_at - (1 + random() * 20) * interval '1 hour' as created_at,
       b.imported_at
from seed_src s
join seed_batch b on b.batch = (s.n - 1) * 6 / (select count(*) from seed_src);

do $$
declare dup text;
begin
  select string_agg(s.slug, ', ') into dup from seed_book s where exists (select 1 from books b where b.slug = s.slug);
  if dup is not null then raise exception 'Slug sách đã tồn tại: %', dup; end if;
end $$;

-- 3. Sách và liên kết
insert into books (id, title, slug, description, price, sale_price, publisher_id, page_count, publish_year,
                   language, status, stock, created_at, updated_at)
select id, title, slug, descr, price, sale_price, publisher_id, pages, year, 'vi', 'active', qty, created_at, created_at
from seed_book;

insert into book_authors (book_id, author_id, sort_order)
select s.id, a.id, 0 from seed_book s join authors a on a.slug = pg_temp.slugify(s.author);

insert into book_categories (book_id, category_id)
select s.id, c.id from seed_book s join categories c on c.slug = s.cat;

-- 4. Phiếu nhập (giá nhập 60% giá bìa) và biến động kho
insert into stock_imports (id, supplier_name, note, total_cost, created_by, created_at)
select b.import_id, b.supplier, 'seed:catalog đợt ' || (b.batch + 1),
       sum(s.qty * (round(s.price * 0.6 / 1000) * 1000)::bigint),
       (select id from users where role = 'admin' and deleted_at is null order by created_at limit 1),
       b.imported_at
from seed_batch b join seed_book s on s.import_id = b.import_id
group by b.import_id, b.supplier, b.batch, b.imported_at;

insert into stock_import_items (import_id, book_id, quantity, unit_cost)
select import_id, id, qty, (round(price * 0.6 / 1000) * 1000)::bigint from seed_book;

insert into stock_movements (book_id, type, quantity, stock_after, ref_type, ref_id, note, created_by, created_at)
select s.id, 'import', s.qty, s.qty, 'import', s.import_id, 'seed:catalog', i.created_by, s.imported_at
from seed_book s join stock_imports i on i.id = s.import_id;

do $$
declare n_books int; n_imports int; n_total int;
begin
  select count(*) into n_books from seed_book;
  select count(*) into n_imports from stock_imports where note like 'seed:catalog%';
  select count(*) into n_total from books where deleted_at is null;
  if n_books <> 86 or n_imports <> 6 then
    raise exception 'Số dòng không đúng: % sách, % phiếu nhập', n_books, n_imports;
  end if;
  raise notice 'Seed xong: thêm % sách, % phiếu nhập; tổng cộng % sách', n_books, n_imports, n_total;
end $$;

commit;
