-- Hoàn tác seed_catalog.sql: xóa sách mới, phiếu nhập, biến động kho và tác giả do seed tạo.
-- Dừng (không đổi gì) nếu đã có đơn hàng hoặc phiếu nhập khác dùng các sách này.
-- Review, yêu thích, giỏ hàng của các sách này bị xóa theo (ON DELETE CASCADE).

begin;
set local search_path = public, extensions;

create temp table seed_ids on commit drop as
select i.book_id as id
from stock_import_items i join stock_imports s on s.id = i.import_id
where s.note like 'seed:catalog%';

do $$
begin
  if exists (select 1 from order_items where book_id in (select id from seed_ids)) then
    raise exception 'Đã có đơn hàng mua sách seed, không xóa được. Hãy ẩn sách thay vì xóa';
  end if;
  if exists (
    select 1 from stock_import_items i join stock_imports s on s.id = i.import_id
     where i.book_id in (select id from seed_ids) and coalesce(s.note, '') not like 'seed:catalog%'
  ) then
    raise exception 'Sách seed đã có phiếu nhập khác, không xóa được';
  end if;
end $$;

delete from stock_movements where book_id in (select id from seed_ids);
delete from stock_imports where note like 'seed:catalog%';  -- kéo theo stock_import_items
delete from books where id in (select id from seed_ids);

delete from authors a
 where a.id = md5('seed:catalog:author:' || a.slug)::uuid
   and not exists (select 1 from book_authors ba where ba.author_id = a.id);

commit;
