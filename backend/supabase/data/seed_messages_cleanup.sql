-- Hoàn tác seed_messages.sql: xóa các tin nhắn liên hệ mẫu (email @bookstore.test).

begin;
set local search_path = public, extensions;

delete from contact_messages where email like '%@bookstore.test';

commit;
