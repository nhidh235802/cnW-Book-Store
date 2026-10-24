-- Migration 5/7: review và khiếu nại

set search_path = public, extensions;

create table reviews (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references users(id) on delete cascade,
  book_id              uuid not null references books(id) on delete cascade,
  is_verified_purchase boolean not null default false,
  rating               smallint not null check (rating between 1 and 5),
  title                varchar(150),
  content              text,
  image_urls           text[],
  status               content_status not null default 'pending',
  reject_reason        text,
  reviewed_by          uuid references users(id),
  reviewed_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (user_id, book_id)
);
create index idx_reviews_book_status on reviews(book_id, status, created_at desc);

-- Tính lại rating_avg / rating_count (chỉ tính review đã duyệt)
create or replace function public.refresh_book_rating()
returns trigger
language plpgsql
as $$
declare
  b uuid;
begin
  for b in
    select distinct x from unnest(array[
      case when tg_op in ('UPDATE', 'DELETE') then old.book_id end,
      case when tg_op in ('INSERT', 'UPDATE') then new.book_id end
    ]) as x
    where x is not null
  loop
    update books
       set rating_count = s.cnt,
           rating_avg   = s.avg
      from (
        select count(*)::int as cnt,
               coalesce(round(avg(rating)::numeric, 2), 0) as avg
          from reviews
         where book_id = b and status = 'approved'
      ) s
     where books.id = b;
  end loop;
  return null;
end;
$$;

create trigger trg_reviews_rating
after insert or update of rating, status, book_id or delete on reviews
for each row execute function public.refresh_book_rating();

create table complaints (
  id              uuid primary key default gen_random_uuid(),
  code            varchar(20) not null unique
                  default ('KN' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD')
                           || lpad(nextval('complaint_code_seq')::text, 6, '0')),
  user_id         uuid not null references users(id),
  order_id        uuid,
  type            complaint_type not null,
  subject         varchar(200) not null,
  content         text not null,
  image_urls      text[],
  status          complaint_status not null default 'new',
  resolution_note text,
  resolved_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Chỉ khiếu nại trên đơn của chính mình (bỏ qua khi order_id null).
  constraint fk_complaints_order_owner foreign key (order_id, user_id)
    references orders(id, user_id)
);
create index idx_complaints_user   on complaints(user_id, created_at desc);
create index idx_complaints_status on complaints(status, created_at desc);
