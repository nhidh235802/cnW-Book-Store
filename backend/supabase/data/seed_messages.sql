-- Seed mẫu cho Messages (admin → Messages, /account/messages): 20 tin nhắn liên hệ.
--
--   * 6 new, 3 in_progress, 8 replied, 3 closed (2 có phản hồi, 1 không)
--   * tin của thành viên gắn với các tài khoản seed.user (seed_reviews.sql) để hiện ở /account/messages
--     của họ; thiếu tài khoản thì tin đó thành tin của khách (không đăng nhập)
--   * tin của khách dùng email khach.NN@bookstore.test (địa chỉ giả, không gửi mail tới ai)
--
-- Tuân thủ quy tắc của backend: new/in_progress không có phản hồi; replied có phản hồi + người trả lời + thời điểm.
-- (Blog đã bị bỏ khỏi hệ thống, migration 20261207000001, nên seed này không còn phần blog.)
-- Dấu hiệu nhận biết để dọn: email @bookstore.test của tin nhắn. Hoàn tác: seed_messages_cleanup.sql.
-- Chạy được một lần (chạy lại sẽ báo lỗi và không đổi gì). Cần: ít nhất một admin.

begin;
set local search_path = public, extensions;

do $$
begin
  if not exists (select 1 from users where role = 'admin' and deleted_at is null) then
    raise exception 'Cần ít nhất một tài khoản admin (người trả lời tin nhắn)';
  end if;
  if exists (select 1 from contact_messages where email like '%@bookstore.test') then
    raise exception 'Seed messages đã được chạy. Chạy seed_messages_cleanup.sql trước nếu muốn tạo lại';
  end if;
end $$;

select setseed(0.2027);

-- ============================ MESSAGES ============================
-- kind: 'm' = thành viên (slot = thứ tự tài khoản seed.user), 'g' = khách không đăng nhập
create temp table seed_msg (
  k int, kind text, slot int, name text, phone text, subject text, message text,
  status contact_message_status, reply text, days_ago numeric, reply_after_hours numeric
) on commit drop;

insert into seed_msg values
(1, 'm', 1, 'Thành viên 1', null, 'Đơn hàng chưa thấy cập nhật trạng thái',
 $m$Mình đặt đơn cách đây hai ngày, thanh toán COD nhưng trạng thái vẫn là "Chờ xác nhận". Shop kiểm tra giúp mình với, mình cần sách trước cuối tuần.$m$,
 'new', null, 1, null),
(2, 'm', 2, 'Thành viên 2', null, 'Hỏi về thời hạn đổi trả',
 $m$Mình đã nhận sách hôm qua. Cho mình hỏi nếu muốn trả hàng thì còn bao nhiêu ngày và mình cần chuẩn bị những gì?$m$,
 'replied', $m$Chào bạn, bạn có thể gửi yêu cầu trả hàng trong vòng 7 ngày kể từ khi nhận, ở mục "Hàng đã giao" trong tài khoản. Bạn cần chụp ảnh sách và xác nhận sách chưa bóc seal. Khi yêu cầu được duyệt, bạn điền thông tin ngân hàng để nhận hoàn tiền nhé.$m$, 12, 5),
(3, 'm', 3, 'Thành viên 3', null, 'Sách bị móp góc khi nhận hàng',
 $m$Hộp giao đến bị móp, sách bên trong cũng cong một góc bìa. Mình có ảnh chụp, shop hướng dẫn mình cách xử lý nhé.$m$,
 'in_progress', null, 4, null),
(4, 'm', 4, 'Thành viên 4', null, 'Mã giảm giá không áp dụng được',
 $m$Mình nhập mã giảm giá nhưng hệ thống báo không đủ điều kiện, trong khi đơn của mình trên mức tối thiểu ghi trong mô tả. Nhờ shop xem lại.$m$,
 'replied', $m$Chào bạn, mã này chỉ áp dụng cho phương thức thanh toán banking và cho các sách được chọn trong giỏ. Bạn kiểm tra giúp phương thức thanh toán và các sách đã tick chọn, sau đó áp dụng lại mã nhé. Nếu vẫn lỗi, bạn gửi mã đơn để bên mình kiểm tra.$m$, 8, 20),
(5, 'm', 5, 'Thành viên 5', null, 'Yêu cầu hỗ trợ thông tin xuất hóa đơn',
 $m$Mình cần hóa đơn cho đơn hàng vừa rồi để thanh toán nội bộ. Mình cần cung cấp những thông tin gì?$m$,
 'replied', $m$Chào bạn, bạn vui lòng gửi tên công ty, mã số thuế, địa chỉ và mã đơn hàng. Bên mình sẽ kiểm tra và phản hồi trong thời gian sớm nhất.$m$, 16, 30),
(6, 'm', 6, 'Thành viên 6', null, 'Góp ý về giao diện trang web',
 $m$Trang sách rất dễ dùng, nhưng mình mong phần bộ lọc có thể lưu lại khi quay lại trang trước. Cảm ơn shop đã làm trang web rất gọn.$m$,
 'new', null, 3, null),
(7, 'm', 7, 'Thành viên 7', null, 'Khi nào có hàng lại?',
 $m$Cuốn mình quan tâm đang hết hàng. Shop dự kiến khi nào nhập thêm để mình đặt?$m$,
 'closed', $m$Chào bạn, bên mình đang liên hệ nhà cung cấp và sẽ cập nhật tồn kho ngay khi hàng về. Bạn có thể thêm sách vào danh sách yêu thích để theo dõi nhé.$m$, 25, 4),
(8, 'm', 8, 'Thành viên 8', null, 'Muốn đổi địa chỉ nhận hàng',
 $m$Mình vừa đặt đơn nhưng nhập nhầm địa chỉ nhà cũ. Có sửa được không ạ?$m$,
 'new', null, 0.5, null),
(9, 'g', 1, 'Nguyễn Hoài An', '0987654321', 'Hợp tác cung cấp sách cho thư viện trường học',
 $m$Trường chúng tôi đang xây dựng thư viện và muốn tìm đối tác cung cấp sách thiếu nhi. Xin cho biết chính sách giá với đơn số lượng lớn.$m$,
 'new', null, 2, null),
(10, 'g', 2, 'Trần Quốc Bảo', null, 'Hỏi về mua sỉ',
 $m$Mình muốn mua khoảng 50 cuốn cho câu lạc bộ đọc sách. Có ưu đãi cho số lượng này không?$m$,
 'in_progress', null, 6, null),
(11, 'g', 3, 'Lê Thanh Mai', '0912345678', 'Cách thanh toán chuyển khoản',
 $m$Mình quét mã QR nhưng nội dung chuyển khoản có cần nhập đúng mã đơn không? Mình sợ nhập sai thì đơn không được xác nhận.$m$,
 'replied', $m$Chào bạn, mã QR đã điền sẵn nội dung chuyển khoản chính là mã đơn của bạn, bạn không cần sửa gì. Lưu ý mã QR có hiệu lực 10 phút, quá hạn đơn sẽ tự hủy nên bạn thanh toán sớm giúp bên mình nhé.$m$, 10, 6),
(12, 'g', 4, 'Phạm Minh Đức', null, 'Có nhận đặt trước sách chưa phát hành không?',
 $m$Mình thấy một cuốn sắp ra mắt nhưng chưa có trên website. Shop có cho đặt trước không?$m$,
 'replied', $m$Chào bạn, hiện nhà sách chưa hỗ trợ đặt trước các sách chưa phát hành. Khi sách có trên website, bạn đặt hàng như bình thường nhé. Cảm ơn bạn đã quan tâm.$m$, 18, 24),
(13, 'g', 5, 'Võ Ngọc Hân', null, 'Không nhận được email xác thực',
 $m$Mình đăng ký tài khoản nhưng chờ mãi không thấy email chứa mã OTP, kiểm tra cả thư rác rồi.$m$,
 'new', null, 1.5, null),
(14, 'g', 6, 'Đặng Gia Huy', null, 'Ảnh bìa một số sách không tải được',
 $m$Mình dùng điện thoại và một vài ảnh bìa sách hiện ô trống. Chắc là lỗi tạm thời nhưng báo để shop biết.$m$,
 'closed', null, 20, null),
(15, 'g', 7, 'Bùi Khánh Linh', null, 'Quên mật khẩu đăng nhập',
 $m$Mình quên mật khẩu và không biết lấy lại bằng cách nào.$m$,
 'replied', $m$Chào bạn, bạn bấm "Quên mật khẩu" ở trang đăng nhập, nhập email, hệ thống sẽ gửi mã OTP để bạn đặt lại mật khẩu mới. Mã có hiệu lực trong 10 phút.$m$, 14, 3),
(16, 'g', 8, 'Hồ Anh Thư', null, 'Cảm ơn shop',
 $m$Mình mới nhận sách, đóng gói rất cẩn thận. Cảm ơn shop nhiều, chắc chắn sẽ ủng hộ tiếp.$m$,
 'closed', null, 30, null),
(17, 'g', 9, 'Ngô Quốc Việt', '0933221144', 'Đề xuất thêm thể loại truyện tranh',
 $m$Mình mong shop bổ sung thêm mục truyện tranh và sách thiếu nhi tiếng Việt, hiện lựa chọn còn ít.$m$,
 'replied', $m$Cảm ơn bạn đã góp ý. Bên mình ghi nhận đề xuất và sẽ cân nhắc khi cập nhật danh mục sách trong thời gian tới.$m$, 22, 48),
(18, 'g', 10, 'Dương Thùy Chi', null, 'Hỏi thông tin về tác giả',
 $m$Mình muốn biết thêm về một tác giả có sách trên shop. Trang tác giả có thể cập nhật tiểu sử đầy đủ hơn được không?$m$,
 'new', null, 5, null),
(19, 'g', 11, 'Lý Bảo Ngọc', '0977112233', 'Thời gian giao hàng về Đà Nẵng',
 $m$Nếu đặt hôm nay thì khoảng bao lâu mình nhận được hàng ở Đà Nẵng?$m$,
 'replied', $m$Chào bạn, thời gian giao hàng phụ thuộc đơn vị vận chuyển và khu vực, thông thường từ 2 đến 4 ngày làm việc. Bạn có thể theo dõi trạng thái đơn trong mục "Đơn hàng của tôi" nhé.$m$, 7, 8),
(20, 'g', 12, 'Trịnh Hải Yến', null, 'Thông tin về chương trình khuyến mãi',
 $m$Shop có chương trình khuyến mãi nào dịp cuối năm không? Mình muốn gom đơn để mua một lần.$m$,
 'in_progress', null, 9, null);

create temp table seed_member on commit drop as
select row_number() over (order by email) as slot, id, full_name, email, phone
from users where email like 'seed.user%@bookstore.test' order by email limit 8;

insert into contact_messages (user_id, access_token_hash, name, email, phone, subject, message, status,
                              admin_reply, replied_by, replied_at, created_at, updated_at)
select m.id,
       encode(sha256(convert_to(gen_random_uuid()::text, 'UTF8')), 'hex'),
       case when m.id is not null then m.full_name else s.name end,
       case when m.id is not null then m.email else 'khach.' || lpad(s.k::text, 2, '0') || '@bookstore.test' end,
       coalesce(m.phone, s.phone),
       s.subject, s.message, s.status,
       s.reply,
       case when s.reply is not null then a.id end,
       case when s.reply is not null then t.created_at + s.reply_after_hours * interval '1 hour' end,
       t.created_at,
       coalesce(case when s.reply is not null then t.created_at + s.reply_after_hours * interval '1 hour' end, t.created_at)
from seed_msg s
cross join (select id from users where role = 'admin' and deleted_at is null order by created_at limit 1) a
cross join lateral (select now() - s.days_ago * interval '1 day' as created_at) t
left join seed_member m on s.kind = 'm' and m.slot = s.slot;

-- ============================ KIỂM TRA ============================
do $$
declare bad int; n_msg int; n_member int;
begin
  select count(*), count(*) filter (where user_id is not null) into n_msg, n_member
    from contact_messages where email like '%@bookstore.test';
  if n_msg <> 20 then
    raise exception 'Số dòng không đúng: % tin', n_msg;
  end if;
  select count(*) into bad from contact_messages
   where email like '%@bookstore.test'
     and ((status in ('new', 'in_progress') and admin_reply is not null)
       or (status = 'replied' and (admin_reply is null or replied_by is null or replied_at is null))
       or (replied_at is not null and replied_at <= created_at)
       or created_at > now() or coalesce(replied_at, created_at) > now());
  if bad > 0 then raise exception '% tin nhắn vi phạm quy tắc trạng thái/phản hồi', bad; end if;
  raise notice 'Seed xong: % tin nhắn (% của thành viên)', n_msg, n_member;
end $$;

commit;
