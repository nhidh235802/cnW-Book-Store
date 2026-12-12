-- Seed hoạt động mẫu của các tài khoản seed.user: yêu thích, khiếu nại, yêu cầu trả hàng.
--
--   * favorites: mỗi tài khoản thích 0–9 sách (trigger tự cộng books.favorite_count)
--   * complaints: 15 khiếu nại (5 new, 3 in_progress, 5 resolved, 2 rejected)
--   * return_requests: tối đa 10 yêu cầu trên các đơn đang delivered (6 requested, 4 rejected).
--     Không tạo approved/completed vì hai trạng thái đó phải sửa đơn, tồn kho và thanh toán.
--
-- Dấu hiệu nhận biết để dọn: favorites của tài khoản seed.user; id của khiếu nại / trả hàng là
-- md5('seed:activity:...'). Hoàn tác: seed_activity_cleanup.sql
-- (phải chạy TRƯỚC seed_reviews_cleanup.sql vì khiếu nại và trả hàng trỏ tới đơn seed).
-- Cần: đã chạy seed_reviews.sql. Nên chạy sau seed_catalog.sql để sách mới cũng được yêu thích.
-- Chạy được một lần (chạy lại sẽ báo lỗi và không đổi gì).

begin;
set local search_path = public, extensions;

do $$
begin
  if not exists (select 1 from users where role = 'admin' and deleted_at is null) then
    raise exception 'Cần ít nhất một tài khoản admin';
  end if;
  if not exists (select 1 from users where email like 'seed.user%@bookstore.test') then
    raise exception 'Chưa có tài khoản seed.user: chạy seed_reviews.sql trước';
  end if;
  if exists (select 1 from complaints where id = md5('seed:activity:complaint:1')::uuid) then
    raise exception 'Seed activity đã được chạy. Chạy seed_activity_cleanup.sql trước nếu muốn tạo lại';
  end if;
end $$;

select setseed(0.2029);

-- ============================ YÊU THÍCH ============================
create temp table seed_fan on commit drop as
select id, floor(random() * 10)::int as n
from users where email like 'seed.user%@bookstore.test' and deleted_at is null
order by email;

insert into favorites (user_id, book_id, created_at)
select f.id, b.id, now() - random() * 60 * interval '1 day'
from seed_fan f
cross join lateral (
  select id from books
   where status = 'active' and deleted_at is null
   order by md5(f.id::text || id::text)
   limit f.n
) b
on conflict do nothing;

-- Sách mới thêm không được yêu thích trước ngày nó xuất hiện
update favorites fv
   set created_at = b.created_at + random() * (now() - b.created_at)
  from books b
 where b.id = fv.book_id and fv.created_at < b.created_at
   and fv.user_id in (select id from seed_fan);

-- ============================ KHIẾU NẠI ============================
create temp table seed_cp (
  k int, type complaint_type, with_order boolean, subject text, content text,
  status complaint_status, note text
) on commit drop;

insert into seed_cp values
(1, 'product', true, 'Sách bị gãy gáy khi mở lần đầu', 'Mình vừa mở sách thì gáy bị tách, vài trang giữa rời ra. Shop đổi giúp mình cuốn khác được không?', 'new', null),
(2, 'order', true, 'Thiếu một cuốn trong kiện hàng', 'Đơn của mình ghi đủ nhưng khi mở hộp thì thiếu một cuốn. Nhờ shop kiểm tra lại khâu đóng gói.', 'new', null),
(3, 'payment', true, 'Số tiền thanh toán không khớp', 'Mình thấy số tiền bị trừ khác với tổng đơn hiển thị trên web. Shop đối soát giúp mình.', 'new', null),
(4, 'service', false, 'Gọi hỗ trợ nhưng không ai phản hồi', 'Mình nhắn tin hỏi hai lần trong tuần mà chưa nhận được trả lời.', 'new', null),
(5, 'product', true, 'Bìa sách bị trầy xước', 'Bìa trước có vết xước dài, trong khi mình mua để làm quà.', 'new', null),
(6, 'order', true, 'Giao hàng trễ hơn dự kiến', 'Đơn giao chậm gần một tuần so với thời gian được báo lúc đặt.', 'in_progress', null),
(7, 'product', true, 'Trang in bị mờ', 'Khoảng hai chục trang cuối chữ rất mờ, đọc khó.', 'in_progress', null),
(8, 'other', false, 'Không đổi được địa chỉ trong tài khoản', 'Mình sửa địa chỉ mặc định nhưng lúc đặt hàng vẫn hiện địa chỉ cũ.', 'in_progress', null),
(9, 'order', true, 'Nhận nhầm sách', 'Mình đặt một cuốn nhưng nhận được cuốn khác cùng tác giả.', 'resolved', 'Shop xin lỗi bạn. Bên mình đã gửi lại đúng cuốn bạn đặt và nhờ đơn vị vận chuyển thu hồi cuốn nhầm.'),
(10, 'product', true, 'Sách bị ẩm khi nhận', 'Hộp ướt một góc, mép sách bị cong.', 'resolved', 'Bên mình đã gửi cuốn thay thế và phản ánh với đơn vị vận chuyển về khâu bảo quản.'),
(11, 'payment', true, 'Đã chuyển khoản nhưng đơn chưa xác nhận', 'Mình chuyển khoản xong gần một tiếng mà đơn vẫn chờ thanh toán.', 'resolved', 'Giao dịch đã được đối soát và đơn của bạn đã được xác nhận. Cảm ơn bạn đã chờ.'),
(12, 'service', true, 'Nhân viên giao hàng không gọi trước', 'Bạn giao hàng để gói ngoài cửa mà không báo.', 'resolved', 'Shop đã nhắc đơn vị vận chuyển gọi trước khi giao. Mong bạn thông cảm.'),
(13, 'other', false, 'Đề nghị xuất lại biên nhận', 'Mình cần biên nhận ghi đúng tên người mua.', 'resolved', 'Bên mình đã gửi lại biên nhận theo thông tin bạn cung cấp.'),
(14, 'product', true, 'Yêu cầu đổi vì không thích nội dung', 'Sách không giống mình tưởng tượng nên muốn đổi cuốn khác.', 'rejected', 'Rất tiếc, chính sách đổi trả không áp dụng cho trường hợp sách đúng mô tả và không có lỗi in ấn.'),
(15, 'payment', true, 'Muốn áp mã giảm giá sau khi đã đặt', 'Mình quên nhập mã, shop hoàn lại phần chênh lệch được không?', 'rejected', 'Mã giảm giá chỉ áp dụng tại thời điểm đặt hàng nên bên mình không thể áp lại cho đơn đã đặt.');

-- Mỗi khiếu nại một đơn đã giao khác nhau; đơn giao gần nhất dành cho khiếu nại còn mở
create temp table seed_cp_order on commit drop as
select row_number() over (order by o.delivered_at desc, o.id) as slot, o.id, o.user_id, o.delivered_at
from orders o join users u on u.id = o.user_id
where u.email like 'seed.user%@bookstore.test' and o.status in ('delivered', 'completed')
order by o.delivered_at desc, o.id
limit 15;

with src as (
  select c.*,
         case when c.with_order then o.id end as order_id,
         o.user_id,
         least(o.delivered_at + (4 + random() * 40) * interval '1 hour', now() - interval '3 days') as at
  from seed_cp c join seed_cp_order o on o.slot = c.k
), timed as (
  select *, greatest(at, case when order_id is not null then (select delivered_at from orders where id = order_id) end) as created
  from src
)
insert into complaints (id, code, user_id, order_id, type, subject, content, status, resolution_note, resolved_at, created_at, updated_at)
select md5('seed:activity:complaint:' || k)::uuid,
       'KN' || to_char(created at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || lpad(nextval('complaint_code_seq')::text, 6, '0'),
       user_id, order_id, type, subject, content, status, note,
       case when status in ('resolved', 'rejected') then least(created + interval '1 day', now()) end,
       created,
       case when status in ('resolved', 'rejected') then least(created + interval '1 day', now()) else created end
from timed
order by timed.created;

-- ============================ TRẢ HÀNG ============================
create temp table seed_rr on commit drop as
select row_number() over (order by o.delivered_at desc, o.id) as k, o.id as order_id, o.user_id,
       least(o.delivered_at + (6 + random() * 96) * interval '1 hour', now()) as created
from orders o join users u on u.id = o.user_id
where u.email like 'seed.user%@bookstore.test' and o.status = 'delivered'
  and not exists (select 1 from return_requests r where r.order_id = o.id)
order by o.delivered_at desc, o.id
limit 10;

-- Trigger bắt yêu cầu bắt đầu ở 'requested'; từ chối là một bước cập nhật sau đó.
insert into return_requests (id, order_id, user_id, reason, seal_confirmed, status, created_at, updated_at)
select md5('seed:activity:return:' || k)::uuid, order_id, user_id,
       (array['Sách bị móp góc khi giao tới', 'Đặt nhầm đầu sách', 'Bìa bị rách một đoạn',
              'Được tặng trùng cuốn này', 'Sách in lỗi, thiếu trang theo mục lục'])[1 + (k - 1) % 5],
       true, 'requested', created, created
from seed_rr;

update return_requests r
   set status = 'rejected',
       admin_note = 'Ảnh và mô tả cho thấy sách không thuộc trường hợp được đổi trả.',
       reviewed_by = (select id from users where role = 'admin' and deleted_at is null order by created_at limit 1),
       reviewed_at = least(s.created + interval '1 day', now())
  from seed_rr s
 where r.id = md5('seed:activity:return:' || s.k)::uuid and s.k > 6;

-- ============================ KIỂM TRA ============================
do $$
declare n_fav int; n_cp int; n_rr int; bad int;
begin
  select count(*) into n_fav from favorites
   where user_id in (select id from users where email like 'seed.user%@bookstore.test');
  select count(*) into n_cp from complaints
   where id in (select md5('seed:activity:complaint:' || k)::uuid from generate_series(1, 15) k);
  select count(*) into n_rr from return_requests
   where id in (select md5('seed:activity:return:' || k)::uuid from generate_series(1, 10) k);
  if n_cp <> 15 then raise exception 'Chỉ tạo được % / 15 khiếu nại (thiếu đơn đã giao)', n_cp; end if;

  select count(*) into bad from books b
   where b.favorite_count <> (select count(*) from favorites f where f.book_id = b.id);
  if bad > 0 then raise warning '% sách có favorite_count lệch với bảng favorites', bad; end if;

  select count(*) into bad from complaints c left join orders o on o.id = c.order_id
   where c.created_at > now() or c.resolved_at < c.created_at
      or (c.order_id is not null and c.created_at < o.delivered_at);
  if bad > 0 then raise exception '% khiếu nại sai mốc thời gian', bad; end if;

  raise notice 'Seed xong: % lượt yêu thích, % khiếu nại, % yêu cầu trả hàng', n_fav, n_cp, n_rr;
end $$;

commit;
