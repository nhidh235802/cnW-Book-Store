-- Hoàn tác seed_activity.sql. Chạy TRƯỚC seed_reviews_cleanup.sql.
-- Lưu ý: nếu admin đã DUYỆT một yêu cầu trả hàng mẫu trên giao diện, file này chỉ xóa yêu cầu;
-- trạng thái đơn, tồn kho và thanh toán đã đổi khi duyệt được giữ nguyên.

begin;
set local search_path = public, extensions;

delete from return_requests
 where id in (select md5('seed:activity:return:' || k)::uuid from generate_series(1, 10) k);

delete from complaints
 where id in (select md5('seed:activity:complaint:' || k)::uuid from generate_series(1, 15) k);

-- Tài khoản seed.user không đăng nhập được nên mọi lượt thích của chúng đều do seed tạo.
-- Trigger tự trừ books.favorite_count.
delete from favorites
 where user_id in (select id from users where email like 'seed.user%@bookstore.test');

commit;
