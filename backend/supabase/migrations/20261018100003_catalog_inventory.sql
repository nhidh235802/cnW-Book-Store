-- Migration 3/7: danh mục sách, kho, yêu thích

set search_path = public, extensions;

create table categories (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references categories(id) on delete set null,
  name       varchar(100) not null,
  slug       varchar(120) not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_categories_parent on categories(parent_id);

create table authors (
  id         uuid primary key default gen_random_uuid(),
  name       varchar(150) not null,
  slug       varchar(160) not null unique,
  bio        text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table publishers (
  id         uuid primary key default gen_random_uuid(),
  name       varchar(150) not null,
  slug       varchar(160) not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table books (
  id             uuid primary key default gen_random_uuid(),
  title          varchar(255) not null,
  slug           varchar(280) not null unique,
  description    text,
  price          bigint not null check (price >= 0),
  sale_price     bigint check (sale_price >= 0 and sale_price <= price),
  cover_url      text,
  publisher_id   uuid references publishers(id) on delete set null,
  page_count     int,
  publish_year   smallint,
  language       varchar(20) not null default 'vi',
  status         book_status not null default 'active',
  stock          int not null default 0 check (stock >= 0),
  rating_avg     numeric(3,2) not null default 0 check (rating_avg between 0 and 5),
  rating_count   int not null default 0 check (rating_count >= 0),
  favorite_count int not null default 0 check (favorite_count >= 0),
  view_count     int not null default 0 check (view_count >= 0),
  sold_count     int not null default 0 check (sold_count >= 0),
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index idx_books_status         on books(status, deleted_at);
create index idx_books_publisher      on books(publisher_id);
create index idx_books_title_trgm     on books using gin (public.f_unaccent(title) extensions.gin_trgm_ops);
create index idx_authors_name_trgm    on authors using gin (public.f_unaccent(name) extensions.gin_trgm_ops);
create index idx_publishers_name_trgm on publishers using gin (public.f_unaccent(name) extensions.gin_trgm_ops);

create table book_authors (
  book_id    uuid not null references books(id) on delete cascade,
  author_id  uuid not null references authors(id) on delete cascade,
  sort_order int not null default 0,
  primary key (book_id, author_id)
);
create index idx_book_authors_author on book_authors(author_id);

create table book_categories (
  book_id     uuid not null references books(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  primary key (book_id, category_id)
);
create index idx_book_categories_category on book_categories(category_id);

create table book_images (
  id         uuid primary key default gen_random_uuid(),
  book_id    uuid not null references books(id) on delete cascade,
  url        text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index idx_book_images_book on book_images(book_id);

create table favorites (
  user_id    uuid not null references users(id) on delete cascade,
  book_id    uuid not null references books(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index idx_favorites_book on favorites(book_id);

create or replace function public.sync_favorite_count()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    update books set favorite_count = favorite_count + 1 where id = new.book_id;
  elsif tg_op = 'DELETE' then
    update books set favorite_count = greatest(favorite_count - 1, 0) where id = old.book_id;
  end if;
  return null;
end;
$$;

create trigger trg_favorites_count
after insert or delete on favorites
for each row execute function public.sync_favorite_count();

create table stock_imports (
  id            uuid primary key default gen_random_uuid(),
  supplier_name varchar(150),
  note          text,
  total_cost    bigint not null default 0 check (total_cost >= 0),
  created_by    uuid references users(id),
  created_at    timestamptz not null default now()
);

create table stock_import_items (
  id        uuid primary key default gen_random_uuid(),
  import_id uuid not null references stock_imports(id) on delete cascade,
  book_id   uuid not null references books(id),
  quantity  int not null check (quantity > 0),
  unit_cost bigint not null default 0 check (unit_cost >= 0)
);
create index idx_stock_import_items_import on stock_import_items(import_id);
create index idx_stock_import_items_book   on stock_import_items(book_id);

create table stock_movements (
  id          bigint generated always as identity primary key,
  book_id     uuid not null references books(id),
  type        stock_movement_type not null,
  quantity    int not null,
  stock_after int not null,
  ref_type    varchar(20) check (ref_type in ('order', 'import', 'return', 'manual')),
  ref_id      uuid,
  note        text,
  created_by  uuid references users(id),
  created_at  timestamptz not null default now(),
  check (
    (type = 'sale' and quantity < 0)
    or (type in ('import', 'cancel_release', 'return', 'refused_return') and quantity > 0)
    or (type = 'adjustment' and quantity <> 0)
  )
);
create index idx_stock_movements_book on stock_movements(book_id, created_at desc);
-- Chống cộng/trừ kho hai lần cho cùng một chứng từ khi job hoặc webhook chạy lại.
create unique index uq_stock_movements_ref on stock_movements(type, ref_id, book_id)
  where ref_id is not null and type in ('sale', 'cancel_release', 'refused_return', 'return');
