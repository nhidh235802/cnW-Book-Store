-- Seed 100 khách hàng + đơn đã giao + review cho mọi sách đang bán.
--
-- Mỗi review đi kèm một đơn đã giao thật của chính người viết (is_verified_purchase = true):
-- đơn đi đúng luồng trạng thái (COD: pending_confirmation → confirmed → shipping → delivered → completed;
-- banking: pending_payment → confirmed → ...), có order_status_history, payments, trừ kho + stock_movements
-- (loại sale) và tăng sold_count, giống hệ thống chạy thật.
--
-- Kết quả:
--   * 100 tài khoản seed.user001..100@bookstore.test (mật khẩu ngẫu nhiên đã bỏ: không đăng nhập được)
--   * mỗi sách active có 3–8 review (tất cả hiển thị công khai: hệ thống không còn kiểm duyệt review)
--   * ~10% đơn để ở trạng thái delivered, còn lại completed
--
-- Dấu hiệu nhận biết để dọn: email seed.user%@bookstore.test, orders.note = 'seed:reviews',
-- stock_movements.note = 'seed:reviews', payment_webhook_events.gateway_transaction_id LIKE 'SEED-%'.
-- Hoàn tác: seed_reviews_cleanup.sql.
--
-- Cần: schema sau migration 20261207000001 (reviews không còn cột status/reject_reason/reviewed_*),
-- có ít nhất một admin (người xác nhận/giao đơn) và một sách active.
-- Chạy được một lần (chạy lại sẽ báo lỗi và không đổi gì). Kết quả cố định (setseed) nếu DB không đổi.
-- Lưu ý: trigger rating tính lại rating_avg/rating_count của sách từ MỌI review, nên điểm
-- mẫu nhập từ seed_bookshop.sql sẽ được thay bằng điểm của các review này.

begin;
set local search_path = public, extensions;

do $$
begin
  if not exists (select 1 from users where role = 'admin' and deleted_at is null) then
    raise exception 'Cần ít nhất một tài khoản admin (dùng làm người xử lý đơn)';
  end if;
  if not exists (select 1 from books where status = 'active' and deleted_at is null) then
    raise exception 'Không có sách active nào để tạo review';
  end if;
  if exists (select 1 from users where email like 'seed.user%@bookstore.test') then
    raise exception 'Seed đã được chạy (đã có tài khoản seed.user%%). Chạy seed_reviews_cleanup.sql trước nếu muốn tạo lại';
  end if;
end $$;

select setseed(0.2026);

-- Tham số và danh sách tên
create temp table seed_cfg on commit drop as
select
  100 as n_users,
  (select id from users where role = 'admin' and deleted_at is null order by created_at limit 1) as admin_id,
  (select (value #>> '{}')::bigint from system_settings where key = 'shipping_fee') as fee,
  '$argon2id$v=19$m=65536,p=4,t=3$OgNm6IMnJYejWNoy/N0jEQ$AW6QHZ4T6CxmWh9uuEoBLZQgeL+A8C+825JltUuVdMA'::text as pw_hash,
  array['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô','Dương','Lý'] as ho,
  array['Văn','Minh','Quốc','Hữu','Đức','Gia','Bảo','Anh','Thanh','Hoàng'] as dem_m,
  array['Thị','Ngọc','Thu','Mai','Phương','Khánh','Thanh','Hoài','Diệu','Kim'] as dem_f,
  array['Hùng','Dũng','Nam','Long','Phúc','Khoa','Tuấn','Hải','Sơn','Quang','Việt','Thịnh','Đạt','Trung','Kiên','Huy','Bình','Cường','Toàn','Lâm'] as ten_m,
  array['Lan','Hương','Linh','Trang','Hà','Ngân','Thảo','Nhi','Vy','Yến','Chi','Uyên','Quỳnh','Hạnh','Dung','Phượng','Thúy','Giang','Nhung','My'] as ten_f,
  array['Ngõ 12 Nguyễn Trãi, Thanh Xuân, Hà Nội','Số 25 Lê Văn Lương, Cầu Giấy, Hà Nội','Số 8 Trần Phú, Hà Đông, Hà Nội',
        'Số 102 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội','Số 45 Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh',
        'Số 17 Điện Biên Phủ, Bình Thạnh, TP. Hồ Chí Minh','Số 63 Hai Bà Trưng, Hải Châu, Đà Nẵng',
        'Số 9 Lê Lợi, TP. Huế','Số 31 Trần Hưng Đạo, Ninh Kiều, Cần Thơ','Số 74 Quang Trung, TP. Vinh, Nghệ An'] as addr;

-- 1. Tài khoản
create temp table seed_u on commit drop as
with g as (
  select i, (random() < 0.52) as female, random() as r1, random() as r2, random() as r3, random() as r4, random() as r5, random() as r6
  from seed_cfg c, generate_series(1, c.n_users) i
)
select g.i as idx,
       gen_random_uuid() as id,
       c.ho[1 + floor(g.r1 * array_length(c.ho, 1))::int] || ' ' ||
         case when g.female
           then c.dem_f[1 + floor(g.r2 * array_length(c.dem_f, 1))::int] || ' ' || c.ten_f[1 + floor(g.r3 * array_length(c.ten_f, 1))::int]
           else c.dem_m[1 + floor(g.r2 * array_length(c.dem_m, 1))::int] || ' ' || c.ten_m[1 + floor(g.r3 * array_length(c.ten_m, 1))::int]
         end as full_name,
       'seed.user' || lpad(g.i::text, 3, '0') || '@bookstore.test' as email,
       '09' || lpad(floor(g.r4 * 100000000)::int::text, 8, '0') as phone,
       c.addr[1 + floor(g.r6 * array_length(c.addr, 1))::int] as address,
       now() - (130 + g.r5 * 70) * interval '1 day' as created_at
from g cross join seed_cfg c;

insert into users (id, email, password_hash, full_name, phone, role, status, email_verified_at, created_at, updated_at)
select u.id, u.email, c.pw_hash, u.full_name, u.phone, 'user', 'active',
       u.created_at + interval '5 minutes', u.created_at, u.created_at
from seed_u u cross join seed_cfg c;

-- 2. Kế hoạch review: mỗi sách 3–7 review (+ 40% sách có thêm 1 review).
--    Người viết gán vòng tròn nên mỗi sách có các người viết khác nhau và 100 tài khoản đều được dùng.
create temp table seed_book on commit drop as
select id, n_ok, n_extra,
       sum(n_ok + n_extra) over (order by rk) - (n_ok + n_extra) as off
from (
  select id,
         3 + floor(random() * 5)::int as n_ok,
         case when random() < 0.4 then 1 else 0 end as n_extra,
         row_number() over (order by random()) as rk
  from books where status = 'active' and deleted_at is null
) b;

create temp table seed_plan on commit drop as
with s as (
  select b.id as book_id, ((b.off + k) % c.n_users) + 1 as user_idx,
         random() as roll
  from seed_book b cross join seed_cfg c, generate_series(0, b.n_ok + b.n_extra - 1) k
)
select book_id, user_idx,
       case when roll < 0.45 then 5 when roll < 0.78 then 4 when roll < 0.92 then 3
            when roll < 0.97 then 2 else 1 end as rating
from s;

-- 3. Các sách mỗi người mua, gom thành đơn 1–3 sách
create temp table seed_item on commit drop as
select p.user_idx, p.book_id, bk.title, bk.cover_url,
       coalesce(bk.sale_price, bk.price) as price,
       case when random() < 0.9 then 1 else 2 end as qty,
       (row_number() over (partition by p.user_idx order by random()) - 1) / (1 + p.user_idx % 3) as order_no
from seed_plan p join books bk on bk.id = p.book_id;

-- 4. Đơn hàng và mốc thời gian (tạo cách đây 20–110 ngày; review luôn sau ngày giao)
create temp table seed_ord on commit drop as
with base as (
  select gen_random_uuid() as id, user_idx, order_no,
         (case when random() < 0.4 then 'banking' else 'cod' end)::payment_method as method,
         now() - (20 + random() * 90) * interval '1 day' as created_at,
         random() as r1, random() as r2, random() as r3, random() as r4,
         (random() < 0.9) as complete
  from (select distinct user_idx, order_no from seed_item) x
), t1 as (
  select *, case when method = 'banking' then created_at + (2 + r4 * 15) * interval '1 minute'
                 else created_at + (0.05 + r1 * 0.25) * interval '1 day' end as confirmed_at
  from base
), t2 as (
  select *, confirmed_at + (0.2 + r2 * 0.8) * interval '1 day' as shipped_at from t1
), t3 as (
  select *, shipped_at + (1 + r3 * 3) * interval '1 day' as delivered_at from t2
)
select *, delivered_at + interval '7 days' as completed_at from t3;

-- Trạng thái đầu do trigger trg_orders_init_status chọn theo phương thức thanh toán.
insert into orders (id, code, user_id, status, payment_method, idempotency_key,
                    recipient_name, recipient_phone, ship_address_line, note,
                    subtotal, discount_amount, shipping_fee, total_amount, created_at, updated_at)
select o.id,
       'DH' || to_char(o.created_at at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || lpad(nextval('order_code_seq')::text, 6, '0'),
       u.id, null, o.method, 'seed-' || o.id,
       u.full_name, u.phone, u.address, 'seed:reviews',
       s.subtotal, 0, c.fee, s.subtotal + c.fee, o.created_at, o.created_at
from seed_ord o
join seed_u u on u.idx = o.user_idx
join (select user_idx, order_no, sum(price * qty) as subtotal from seed_item group by 1, 2) s
  on s.user_idx = o.user_idx and s.order_no = o.order_no
cross join seed_cfg c;

insert into order_items (order_id, book_id, title_snapshot, cover_snapshot, unit_price, quantity, line_total, created_at)
select o.id, i.book_id, i.title, i.cover_url, i.price, i.qty, i.price * i.qty, o.created_at
from seed_item i join seed_ord o on o.user_idx = i.user_idx and o.order_no = i.order_no;

insert into payments (order_id, method, amount, status, transfer_ref, qr_code_url, expires_at, created_at, updated_at)
select ord.id, ord.payment_method, ord.total_amount, 'pending',
       case when ord.payment_method = 'banking' then ord.code end,
       case when ord.payment_method = 'banking' then 'https://img.vietqr.io/image/seed-' || ord.code || '.png' end,
       case when ord.payment_method = 'banking' then ord.created_at + interval '10 minutes' end,
       ord.created_at, ord.created_at
from orders ord join seed_ord o on o.id = ord.id;

-- 5. Đi qua luồng trạng thái (trigger trg_orders_guard_status kiểm tra từng bước)
update orders ord
   set status = 'confirmed', confirmed_at = o.confirmed_at,
       paid_at = case when ord.payment_method = 'banking' then o.confirmed_at end
  from seed_ord o where o.id = ord.id;

update payments p
   set status = 'success', paid_at = o.confirmed_at, webhook_received_at = o.confirmed_at,
       gateway_transaction_id = 'SEED-' || p.transfer_ref
  from seed_ord o where o.id = p.order_id and p.method = 'banking';

insert into payment_webhook_events (gateway_transaction_id, transfer_ref, amount, order_id, result, payload, received_at, last_received_at)
select p.gateway_transaction_id, p.transfer_ref, p.amount, p.order_id, 'matched',
       jsonb_build_object('seed', true, 'transferAmount', p.amount, 'content', p.transfer_ref),
       p.paid_at, p.paid_at
from payments p join seed_ord o on o.id = p.order_id where p.method = 'banking';

update orders ord set status = 'shipping', shipped_at = o.shipped_at
  from seed_ord o where o.id = ord.id;

update orders ord
   set status = 'delivered', delivered_at = o.delivered_at,
       paid_at = case when ord.payment_method = 'cod' then o.delivered_at else ord.paid_at end
  from seed_ord o where o.id = ord.id;

update payments p set status = 'success', paid_at = o.delivered_at
  from seed_ord o where o.id = p.order_id and p.method = 'cod';

update orders ord set status = 'completed', completed_at = o.completed_at
  from seed_ord o where o.id = ord.id and o.complete;

-- 6. Lịch sử trạng thái
insert into order_status_history (order_id, from_status, to_status, actor_type, actor_id, created_at)
select o.id, null, case when o.method = 'banking' then 'pending_payment' else 'pending_confirmation' end::order_status,
       'user', u.id, o.created_at
from seed_ord o join seed_u u on u.idx = o.user_idx
union all
select o.id, case when o.method = 'banking' then 'pending_payment' else 'pending_confirmation' end::order_status,
       'confirmed', case when o.method = 'banking' then 'system' else 'admin' end::actor_type,
       case when o.method = 'banking' then null else c.admin_id end, o.confirmed_at
from seed_ord o cross join seed_cfg c
union all
select o.id, 'confirmed', 'shipping', 'admin', c.admin_id, o.shipped_at from seed_ord o cross join seed_cfg c
union all
select o.id, 'shipping', 'delivered', 'admin', c.admin_id, o.delivered_at from seed_ord o cross join seed_cfg c
union all
select o.id, 'delivered', 'completed', 'system', null, o.completed_at from seed_ord o where o.complete;

-- 7. Kho: trừ tồn khi đặt (movement loại sale), sold_count tăng khi đã giao
do $$
begin
  if exists (
    select 1 from books b
    join (select i.book_id, sum(i.qty) as q from seed_item i group by 1) t on t.book_id = b.id
    where b.stock < t.q
  ) then
    raise exception 'Có sách không đủ tồn kho cho đơn seed; dừng để không làm tồn kho âm';
  end if;
end $$;

insert into stock_movements (book_id, type, quantity, stock_after, ref_type, ref_id, note, created_at)
select i.book_id, 'sale', -i.qty,
       b.stock - sum(i.qty) over (partition by i.book_id order by o.created_at, o.id),
       'order', o.id, 'seed:reviews', o.created_at
from seed_item i
join seed_ord o on o.user_idx = i.user_idx and o.order_no = i.order_no
join books b on b.id = i.book_id;

update books b set stock = b.stock - t.q, sold_count = b.sold_count + t.q
from (select book_id, sum(qty)::int as q from seed_item group by 1) t
where t.book_id = b.id;

-- 8. Nội dung review
create temp table seed_text (tier text, part text, n int, cnt int, txt text) on commit drop;
insert into seed_text
select v.tier, v.part, u.o::int, array_length(v.a, 1), u.t
from (values
  ('pos','title', array['Rất đáng đọc','Hay hơn mong đợi','Đáng đồng tiền','Sách hay, giao nhanh','Cuốn sách mình rất thích','Nội dung cuốn hút','Đọc một mạch là hết','Chất lượng in tốt','Sẽ mua thêm sách cùng tác giả','Một lựa chọn rất ổn']),
  ('pos','open',  array['Mình đặt cuốn “{title}” sau khi đọc vài nhận xét và không thấy thất vọng.','Cuốn “{title}” đến tay mình trong tình trạng rất tốt.','Đọc xong “{title}” mà vẫn còn nghĩ mãi về nội dung.','Mua “{title}” định tặng bạn nhưng cuối cùng mình đọc trước mất.','“{title}” là cuốn mình đã để ý từ lâu và cuối cùng cũng mua.','Mình đọc “{title}” trong hai buổi tối và thấy rất đáng.']),
  ('pos','mid',   array['Giấy dày, chữ rõ, bìa chắc chắn, cầm đọc rất thích.','Nội dung mạch lạc, dễ theo dõi và có nhiều đoạn làm mình nhớ lâu.','Cách kể cuốn hút, đọc không thấy chán chút nào.','Bản dịch mượt, không bị gượng ở những đoạn khó.','Hình thức đẹp, đóng gói cẩn thận, không bị cong góc.','Phần mở đầu hơi chậm nhưng càng về sau càng hay.','Mỗi chương đều có điều gì đó để suy ngẫm.','Minh họa và trình bày dễ nhìn, đọc lâu không mỏi mắt.']),
  ('pos','close', array['Chắc chắn sẽ giới thiệu cho bạn bè.','Rất đáng để có trên giá sách.','Sẽ ủng hộ shop thêm lần nữa.','Giá hợp lý so với chất lượng.','Ai thích thể loại này thì đừng bỏ qua.','Giao hàng nhanh, đóng gói kỹ.']),
  ('neu','title', array['Tạm ổn','Bình thường','Đọc được','Không như kỳ vọng lắm','Có hay có dở']),
  ('neu','open',  array['Mình mua “{title}” vì thấy nhiều người nhắc đến.','Cuốn “{title}” nhìn chung ở mức khá.','Đọc xong “{title}” mình thấy cảm xúc khá lẫn lộn.','“{title}” không tệ nhưng cũng chưa làm mình thật sự ấn tượng.']),
  ('neu','mid',   array['Nội dung có những đoạn rất hay nhưng cũng có đoạn hơi dài dòng.','Chất lượng in ổn, nhưng cốt truyện chưa cuốn như mình nghĩ.','Một số chương hơi lê thê, phải cố mới đọc tiếp được.','Ý tưởng hay nhưng cách triển khai chưa trọn vẹn.','Bìa đẹp, bên trong thì ở mức bình thường.']),
  ('neu','close', array['Phù hợp với ai thích thể loại này.','Đọc giải trí thì được.','Giá hơi cao so với trải nghiệm.','Có thể mình chưa hợp gu thôi.']),
  ('neg','title', array['Hơi thất vọng','Không hợp với mình','Chưa như mong đợi','Cần cân nhắc trước khi mua']),
  ('neg','open',  array['Mình khá kỳ vọng vào “{title}” nhưng đọc xong thấy hụt hẫng.','“{title}” không hợp gu của mình.','Mình mua “{title}” theo lời khen nhưng trải nghiệm thực tế khác khá nhiều.']),
  ('neg','mid',   array['Nội dung lan man, mình khó theo kịp đến cuối.','Bản in có vài chỗ mờ chữ, đọc hơi mỏi mắt.','Cách triển khai chưa thuyết phục.','Nhịp truyện chậm, nhiều đoạn có thể rút gọn.','Kỳ vọng ban đầu cao quá nên cảm giác hụt.']),
  ('neg','close', array['Có thể người khác sẽ thấy hợp hơn.','Mình sẽ cân nhắc kỹ hơn trước khi mua sách tương tự.','Chỉ nên mua khi có khuyến mãi.'])
) as v(tier, part, a)
cross join lateral unnest(v.a) with ordinality as u(t, o);

-- 9. Review. Ngày viết là 1–10 ngày sau ngày giao đơn chứa sách đó.
insert into reviews (user_id, book_id, is_verified_purchase, rating, title, content, created_at, updated_at)
select b.uid, b.book_id, true, b.rating,
       case when b.r7 < 0.85
         then (select t.txt from seed_text t where t.tier = b.tier and t.part = 'title' and t.n = 1 + floor(b.r1 * t.cnt)::int) end,
       replace((select t.txt from seed_text t where t.tier = b.tier and t.part = 'open' and t.n = 1 + floor(b.r2 * t.cnt)::int), '{title}', b.title)
              || ' ' ||
              (select t.txt from seed_text t where t.tier = b.tier and t.part = 'mid' and t.n = 1 + floor(b.r3 * t.cnt)::int)
              || case when b.r5 < 0.6 then ' ' ||
                   (select t.txt from seed_text t where t.tier = b.tier and t.part = 'mid'
                       and t.n = 1 + ((floor(b.r3 * t.cnt)::int + 1 + floor(b.r4 * (t.cnt - 1))::int) % t.cnt)) else '' end
              || case when b.r6 < 0.8 then ' ' ||
                   (select t.txt from seed_text t where t.tier = b.tier and t.part = 'close' and t.n = 1 + floor(b.r4 * t.cnt)::int) else '' end,
       b.written_at, b.written_at
from (
  select u.id as uid, p.book_id, p.rating, bk.title,
         case when p.rating >= 4 then 'pos' when p.rating = 3 then 'neu' else 'neg' end as tier,
         o.delivered_at + (1 + random() * 239) * interval '1 hour' as written_at,
         random() as r1, random() as r2, random() as r3, random() as r4, random() as r5, random() as r6, random() as r7
  from seed_plan p
  join seed_u u on u.idx = p.user_idx
  join books bk on bk.id = p.book_id
  join seed_item i on i.user_idx = p.user_idx and i.book_id = p.book_id
  join seed_ord o on o.user_idx = i.user_idx and o.order_no = i.order_no

) b;

-- 10. Kiểm tra: lỗi ở đây sẽ hủy toàn bộ seed (rollback)
do $$
declare
  n_users int; n_orders int; n_reviews int; bad int;
begin
  select count(*) into n_users from users where email like 'seed.user%@bookstore.test';
  select count(*) into n_orders from orders where note = 'seed:reviews';
  select count(*) into n_reviews
    from reviews r join users u on u.id = r.user_id where u.email like 'seed.user%@bookstore.test';

  select count(*) into bad from books b
   where b.status = 'active' and b.deleted_at is null
     and (select count(*) from reviews r join users u on u.id = r.user_id
           where r.book_id = b.id and u.email like 'seed.user%@bookstore.test') < 3;
  if bad > 0 then raise exception '% sách có ít hơn 3 review', bad; end if;

  select count(*) into bad from reviews r
   where r.user_id in (select id from users where email like 'seed.user%@bookstore.test')
     and not exists (
       select 1 from orders o join order_items oi on oi.order_id = o.id
        where o.user_id = r.user_id and oi.book_id = r.book_id
          and o.status in ('delivered', 'completed') and o.delivered_at < r.created_at);
  if bad > 0 then raise exception '% review không có đơn đã giao trước đó', bad; end if;

  select count(*) into bad from users u
   where u.email like 'seed.user%@bookstore.test'
     and not exists (select 1 from reviews r where r.user_id = u.id);
  if bad > 0 then raise exception '% tài khoản seed không có review nào', bad; end if;

  raise notice 'Seed xong: % tài khoản, % đơn, % review', n_users, n_orders, n_reviews;
end $$;

commit;
