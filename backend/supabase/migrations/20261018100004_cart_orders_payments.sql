-- Migration 4/7: giỏ hàng, mã giảm giá, đơn hàng, thanh toán, trả hàng, sổ cái ví

set search_path = public, extensions;

create table carts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table cart_items (
  id         uuid primary key default gen_random_uuid(),
  cart_id    uuid not null references carts(id) on delete cascade,
  book_id    uuid not null references books(id) on delete cascade,
  quantity   int not null check (quantity > 0),
  selected   boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, book_id)
);
create index idx_cart_items_book on cart_items(book_id);

create table coupons (
  id               uuid primary key default gen_random_uuid(),
  code             varchar(30) not null unique check (code = upper(code)),
  description      text,
  discount_type    discount_type not null,
  discount_value   bigint not null check (discount_value > 0),
  max_discount     bigint check (max_discount >= 0),
  min_order_amount bigint not null default 0 check (min_order_amount >= 0),
  payment_method   payment_method,
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  usage_limit      int check (usage_limit > 0),
  per_user_limit   int not null default 1 check (per_user_limit > 0),
  used_count       int not null default 0 check (used_count >= 0),
  is_active        boolean not null default true,
  created_by       uuid references users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (ends_at > starts_at),
  check (usage_limit is null or used_count <= usage_limit),
  check (discount_type = 'fixed' or discount_value <= 100)
);

create table orders (
  id                uuid primary key default gen_random_uuid(),
  code              varchar(20) not null unique
                    default ('DH' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD')
                             || lpad(nextval('order_code_seq')::text, 6, '0')),
  user_id           uuid not null references users(id),
  status            order_status not null default 'pending_confirmation',
  payment_method    payment_method not null,
  idempotency_key   varchar(64) not null,
  recipient_name    varchar(100) not null,
  recipient_phone   varchar(15) not null,
  ship_address_line varchar(500) not null,
  note              text,
  subtotal          bigint not null check (subtotal >= 0),
  discount_amount   bigint not null default 0 check (discount_amount >= 0),
  shipping_fee      bigint not null check (shipping_fee >= 0),
  total_amount      bigint not null check (total_amount >= 0),
  coupon_id         uuid references coupons(id),
  coupon_code       varchar(30),
  paid_at           timestamptz,
  confirmed_at      timestamptz,
  shipped_at        timestamptz,
  delivered_at      timestamptz,
  completed_at      timestamptz,
  cancelled_at      timestamptz,
  cancel_reason     text,
  cancelled_by      actor_type,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (total_amount = subtotal - discount_amount + shipping_fee),
  constraint uq_orders_user_idempotency unique (user_id, idempotency_key)
);
create index idx_orders_status_created on orders(status, created_at);
create index idx_orders_user_created   on orders(user_id, created_at desc);
create index idx_orders_coupon         on orders(coupon_id);

create table order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id) on delete cascade,
  book_id        uuid not null references books(id),
  title_snapshot varchar(255) not null,
  cover_snapshot text,
  unit_price     bigint not null check (unit_price >= 0),
  quantity       int not null check (quantity > 0),
  line_total     bigint not null check (line_total >= 0),
  created_at     timestamptz not null default now(),
  check (line_total = unit_price * quantity)
);
create index idx_order_items_order on order_items(order_id);
create index idx_order_items_book  on order_items(book_id);

create table order_status_history (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references orders(id) on delete cascade,
  from_status order_status,
  to_status   order_status not null,
  actor_type  actor_type not null,
  actor_id    uuid references users(id),
  note        text,
  created_at  timestamptz not null default now()
);
create index idx_order_status_history_order on order_status_history(order_id, created_at);

create table coupon_usages (
  id              uuid primary key default gen_random_uuid(),
  coupon_id       uuid not null references coupons(id),
  user_id         uuid not null references users(id),
  order_id        uuid not null unique references orders(id) on delete cascade,
  discount_amount bigint not null check (discount_amount >= 0),
  released_at     timestamptz,
  created_at      timestamptz not null default now()
);
create index idx_coupon_usages_coupon_user on coupon_usages(coupon_id, user_id);

create table payments (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null unique references orders(id) on delete cascade,
  method     payment_method not null,
  amount     bigint not null check (amount > 0),
  status     payment_status not null default 'pending',
  paid_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table return_requests (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references orders(id),
  user_id       uuid not null references users(id),
  reason        text not null,
  image_urls    text[],
  status        return_status not null default 'requested',
  refund_amount bigint check (refund_amount >= 0),
  admin_note    text,
  reviewed_by   uuid references users(id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index idx_return_requests_user on return_requests(user_id);
-- Mỗi đơn chỉ có một yêu cầu "đang mở"
create unique index uq_return_requests_open on return_requests(order_id)
  where status in ('requested', 'approved');

create table return_request_items (
  id                uuid primary key default gen_random_uuid(),
  return_request_id uuid not null references return_requests(id) on delete cascade,
  order_item_id     uuid not null references order_items(id),
  quantity          int not null check (quantity > 0)
);
create index idx_return_items_request on return_request_items(return_request_id);

-- Sổ cái ví: chỉ thêm dòng mới, không sửa/xóa dòng cũ
create table wallet_transactions (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references wallets(user_id),
  type              wallet_tx_type not null,
  amount            bigint not null check (amount <> 0),
  balance_after     bigint not null check (balance_after >= 0),
  order_id          uuid references orders(id),
  return_request_id uuid references return_requests(id),
  note              text,
  created_at        timestamptz not null default now()
);
create index idx_wallet_tx_user  on wallet_transactions(user_id, created_at desc);
create index idx_wallet_tx_order on wallet_transactions(order_id);
