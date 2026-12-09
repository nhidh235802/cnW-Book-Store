-- Hoàn tác seed_reviews.sql: xóa tài khoản, đơn, review, thanh toán seed và trả lại tồn kho / sold_count.
-- Chỉ đụng các dòng có dấu hiệu seed (xem đầu file seed_reviews.sql). Chạy trong một transaction.
-- Lưu ý: rating_avg/rating_count của sách được trigger tính lại từ các review còn lại.

begin;
set local search_path = public, extensions;

-- Trả tồn kho và sold_count (mọi đơn seed đều đã giao nên đã tính vào sold_count)
update books b
   set stock = b.stock + t.q,
       sold_count = greatest(b.sold_count - t.q, 0)
  from (select book_id, sum(-quantity)::int as q
          from stock_movements where note = 'seed:reviews' and type = 'sale' group by 1) t
 where t.book_id = b.id;

delete from stock_movements where note = 'seed:reviews';
delete from payment_webhook_events where gateway_transaction_id like 'SEED-%';

-- orders xóa kéo theo order_items, payments, order_status_history (ON DELETE CASCADE)
delete from orders
 where note = 'seed:reviews'
   and user_id in (select id from users where email like 'seed.user%@bookstore.test');

-- users xóa kéo theo reviews (ON DELETE CASCADE) và kích hoạt trigger tính lại điểm sách
delete from users where email like 'seed.user%@bookstore.test';

commit;
