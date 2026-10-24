-- Migration 4/7: giỏ hàng, mã giảm giá, đơn hàng, thanh toán, trả hàng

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
create index idx_cart_items_cart on cart_items(cart_id);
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
  -- Null = đơn của guest (chỉ banking, không coupon, thông báo qua guest_email + recipient_phone).
  user_id           uuid references users(id),
  guest_email       citext,
  -- BEFORE INSERT bên dưới chọn trạng thái ban đầu theo phương thức thanh toán.
  status            order_status not null,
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
  refused_at        timestamptz,
  delivered_at      timestamptz,
  completed_at      timestamptz,
  cancelled_at      timestamptz,
  returned_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (discount_amount <= subtotal),
  check (total_amount = subtotal - discount_amount + shipping_fee),
  constraint uq_orders_user_idempotency unique (user_id, idempotency_key),
  -- Khóa tham chiếu để payments/return_requests không lệch dữ liệu đơn gốc.
  constraint uq_orders_payment_terms unique (id, payment_method, total_amount),
  constraint uq_orders_transfer_ref unique (id, code),
  constraint uq_orders_owner unique (id, user_id),
  constraint ck_orders_method_status check (
    (payment_method = 'cod' and status not in ('pending_payment', 'cancelled'))
    or (payment_method = 'banking' and status <> 'pending_confirmation')
  ),
  -- Guest: chỉ banking, không coupon, bắt buộc email để nhận thông báo trạng thái.
  constraint ck_orders_guest check (
    user_id is not null
    or (payment_method = 'banking'
      and guest_email is not null and length(btrim(guest_email::text)) > 0
      and coupon_id is null)
  ),
  -- Có giảm giá thì phải có coupon, và coupon_id/coupon_code đi cùng nhau.
  constraint ck_orders_coupon check (
    ((coupon_id is null) = (coupon_code is null))
    and (coupon_id is not null or discount_amount = 0)
  )
);
-- Đơn guest không có user_id nên unique (user_id, idempotency_key) không chống trùng được.
create unique index uq_orders_guest_idempotency on orders(idempotency_key) where user_id is null;
create index idx_orders_status_created on orders(status, created_at);
create index idx_orders_user_created   on orders(user_id, created_at desc);
create index idx_orders_coupon         on orders(coupon_id);
-- Cho job S08 (hoàn kho đơn không nhận) và S09 (tự hoàn tất đơn đã giao).
create index idx_orders_refused_at   on orders(refused_at)   where status = 'delivery_refused';
create index idx_orders_delivered_at on orders(delivered_at) where status = 'delivered';

create or replace function public.init_order_status()
returns trigger
language plpgsql
as $$
declare
  initial_status order_status;
begin
  initial_status := case when new.payment_method = 'banking'
                         then 'pending_payment'::order_status
                         else 'pending_confirmation'::order_status end;
  if new.status is null then
    new.status := initial_status;
  elsif new.status <> initial_status then
    raise exception 'Invalid initial status % for payment method %', new.status, new.payment_method
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_orders_init_status
before insert on orders
for each row execute function public.init_order_status();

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
  order_id        uuid not null unique,
  discount_amount bigint not null check (discount_amount >= 0),
  released_at     timestamptz,
  created_at      timestamptz not null default now(),
  constraint fk_coupon_usages_order_owner foreign key (order_id, user_id)
    references orders(id, user_id) on delete cascade
);
create index idx_coupon_usages_coupon_user on coupon_usages(coupon_id, user_id);

create table payments (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null unique,
  method                 payment_method not null,
  amount                 bigint not null check (amount > 0),
  status                 payment_status not null default 'pending',
  transfer_ref           varchar(50) unique,
  qr_code_url            text,
  expires_at             timestamptz,
  webhook_received_at    timestamptz,
  gateway_transaction_id varchar(100) unique
                         check (length(btrim(gateway_transaction_id)) > 0),
  paid_at                timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint fk_payments_order_terms foreign key (order_id, method, amount)
    references orders(id, payment_method, total_amount) on delete cascade,
  constraint fk_payments_transfer_ref foreign key (order_id, transfer_ref)
    references orders(id, code) on delete cascade,
  constraint ck_payments_method_details check (
    (method = 'banking'
      and transfer_ref is not null
      and qr_code_url is not null and length(btrim(qr_code_url)) > 0
      and expires_at is not null and expires_at > created_at)
    or (method = 'cod'
      and transfer_ref is null and qr_code_url is null and expires_at is null
      and webhook_received_at is null and gateway_transaction_id is null
      and status <> 'expired')
  ),
  constraint ck_payments_paid_details check (
    status not in ('success', 'refunded')
    or (paid_at is not null
      and (method = 'cod'
        or (webhook_received_at is not null and gateway_transaction_id is not null)))
  )
);

-- amount là số tiền phải trả (= orders.total_amount), không phải số tiền webhook nhận được.
-- Một giao dịch đủ tiền (amount >= total_amount) đến trước expires_at mới được
-- xác nhận đơn pending_payment. Chuyển thiếu không tự cộng dồn giữa các giao dịch.
-- Tiền dư/thiếu/đến muộn được đối soát; không xác nhận lại đơn cancelled.
-- expires_at được tính từ cùng banking_qr_ttl_minutes dùng cho delayed job.
-- Webhook và worker phải đổi trạng thái có điều kiện trong cùng transaction với
-- cập nhật payments, stock, coupon_usages và order_status_history.
-- Banking failed -> pending được phép khi khách thanh toán lại, miễn là chưa quá expires_at
-- (giữ nguyên expires_at; hết hạn mà vẫn failed thì job hủy xử lý như chưa trả tiền).
-- Đơn COD không nhận hàng: payments pending -> failed khi đơn thành returned.
-- Đơn banking đã trả mà không nhận hàng: payments giữ success, không hoàn tiền.
create index idx_payments_pending_expiry on payments(expires_at)
  where method = 'banking' and status in ('pending', 'failed');

-- Một dòng cho mỗi GIAO DỊCH Sepay, không phải mỗi lần gateway gửi webhook.
-- Webhook gửi lại chỉ tăng receipt_count/last_received_at, giữ kết quả và payload gốc.
create table payment_webhook_events (
  id                     bigint generated always as identity primary key,
  gateway_transaction_id varchar(100) not null unique
                         check (length(btrim(gateway_transaction_id)) > 0
                           and gateway_transaction_id = btrim(gateway_transaction_id)),
  transfer_ref           varchar(50),
  amount                 bigint not null check (amount >= 0),
  order_id               uuid references orders(id) on delete set null,
  -- duplicate là lần nhận lại, không phải kết quả thay thế giao dịch ban đầu.
  result                 varchar(20) not null
                         check (result in ('matched', 'underpaid', 'overpaid', 'late', 'unmatched')),
  payload                jsonb not null,
  received_at            timestamptz not null default now(),
  last_received_at       timestamptz not null default now(),
  receipt_count          int not null default 1 check (receipt_count > 0),
  check (last_received_at >= received_at)
);
create index idx_payment_webhook_events_order on payment_webhook_events(order_id);

-- Gọi sau xác thực webhook; ghi sự kiện và xử lý đơn trong CÙNG transaction.
-- is_new=false: chỉ ghi nhận lần gửi lại, không xử lý tiền/kho/coupon/email lần nữa.
-- ON CONFLICT khóa dòng để hai webhook cùng transaction ID không cùng là is_new.
create or replace function public.record_payment_webhook_event(
  p_gateway_transaction_id varchar(100),
  p_transfer_ref varchar(50),
  p_amount bigint,
  p_order_id uuid,
  p_result varchar(20),
  p_payload jsonb
)
returns table (event_id bigint, is_new boolean)
language sql
as $$
  insert into public.payment_webhook_events as e
    (gateway_transaction_id, transfer_ref, amount, order_id, result, payload)
  values
    (p_gateway_transaction_id, p_transfer_ref, p_amount, p_order_id, p_result, p_payload)
  on conflict (gateway_transaction_id) do update
    set receipt_count = e.receipt_count + 1,
        last_received_at = greatest(e.last_received_at, clock_timestamp())
  returning e.id, e.receipt_count = 1;
$$;

create table return_requests (
  id                    uuid primary key default gen_random_uuid(),
  -- Trả toàn bộ đơn (không tách từng sách); mỗi đơn chỉ một yêu cầu, bị từ chối là kết thúc.
  order_id              uuid not null unique,
  user_id               uuid not null references users(id),
  reason                text not null,
  image_urls            text[],
  -- Khách tick cam kết "tôi chưa bóc seal" khi gửi yêu cầu.
  seal_confirmed        boolean not null check (seal_confirmed),
  -- requested: chờ admin duyệt
  -- approved : admin đã duyệt, đơn thành returned, kho đã cộng lại, chờ khách điền STK nhận hoàn
  -- completed: khách đã điền STK, hoàn tiền (mô phỏng) xong
  status                return_status not null default 'requested',
  refund_amount         bigint check (refund_amount >= 0),
  -- Điền sau khi admin duyệt (autofill từ user_bank_accounts, khách được sửa).
  bank_name             varchar(100),
  bank_account_number   varchar(30),
  bank_account_name     varchar(100),
  refund_transferred_at timestamptz,
  refund_transfer_note  text,
  admin_note            text,
  reviewed_by           uuid references users(id),
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint fk_return_requests_order_owner foreign key (order_id, user_id)
    references orders(id, user_id),
  constraint ck_return_requests_refund_amount check (
    status not in ('approved', 'completed') or refund_amount is not null
  ),
  -- Ba cột bank cùng null hoặc cùng có giá trị không rỗng.
  constraint ck_return_requests_bank check (
    num_nonnulls(bank_name, bank_account_number, bank_account_name) in (0, 3)
    and coalesce(length(btrim(bank_name)) > 0, true)
    and coalesce(length(btrim(bank_account_number)) > 0, true)
    and coalesce(length(btrim(bank_account_name)) > 0, true)
  ),
  constraint ck_return_requests_transfer check (
    (status = 'completed' and refund_transferred_at is not null and bank_name is not null)
    or (status <> 'completed' and refund_transferred_at is null)
  )
);
create index idx_return_requests_user on return_requests(user_id);

-- Chỉ tạo yêu cầu khi đơn đang delivered. FOR SHARE khóa dòng đơn nên không thể
-- đồng thời chuyển sang completed (xem trigger trg_orders_guard_status).
create or replace function public.guard_return_request_insert()
returns trigger
language plpgsql
as $$
declare
  o_status order_status;
begin
  if new.status is distinct from 'requested' then
    raise exception 'Return request must start at requested, got %', new.status
      using errcode = '23514';
  end if;
  select status into o_status from orders where id = new.order_id for share;
  if o_status is distinct from 'delivered' then
    raise exception 'Order % is not delivered (status %)', new.order_id, o_status
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_return_requests_guard_insert
before insert on return_requests
for each row execute function public.guard_return_request_insert();

-- requested -> approved/rejected; approved -> completed; không mở lại trạng thái cuối.
-- Giữ nguyên chủ đơn/chứng từ để không chuyển một phiếu hợp lệ sang đơn khác.
create or replace function public.guard_return_request_transition()
returns trigger
language plpgsql
as $$
begin
  if new.order_id is distinct from old.order_id
     or new.user_id is distinct from old.user_id then
    raise exception 'Return request order and owner cannot be changed'
      using errcode = '23514';
  end if;
  if new.status is distinct from old.status and not (
    (old.status = 'requested' and new.status in ('approved', 'rejected'))
    or (old.status = 'approved' and new.status = 'completed')
  ) then
    raise exception 'Invalid return request status transition % -> %', old.status, new.status
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_return_requests_guard_update
before update on return_requests
for each row execute function public.guard_return_request_transition();

-- Chặn bước chuyển trạng thái sai (kể cả khi admin chỉnh trạng thái đơn).
-- completed / returned / cancelled là trạng thái cuối. Không cho completed khi còn yêu cầu trả hàng đang mở.
create or replace function public.guard_order_status_transition()
returns trigger
language plpgsql
as $$
begin
  if not (
    (old.status = 'pending_payment'         and new.status in ('confirmed', 'cancelled'))
    or (old.status = 'pending_confirmation' and new.status = 'confirmed')
    or (old.status = 'confirmed'            and new.status = 'shipping')
    or (old.status = 'shipping'             and new.status in ('delivered', 'delivery_refused'))
    or (old.status = 'delivery_refused'     and new.status = 'returned')
    or (old.status = 'delivered'            and new.status in ('completed', 'returned'))
  ) then
    raise exception 'Invalid order status transition % -> %', old.status, new.status
      using errcode = '23514';
  end if;
  if new.status = 'completed' and exists (
    select 1 from return_requests r
     where r.order_id = new.id and r.status in ('requested', 'approved')
  ) then
    raise exception 'Order % has an open return request', new.id using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_orders_guard_status
before update of status on orders
for each row when (old.status is distinct from new.status)
execute function public.guard_order_status_transition();

-- Quy tắc còn lại do service đảm nhiệm (transaction + khóa đơn gốc):
-- trả hàng toàn bộ đơn trong return_window_days; refund_amount = subtotal - discount_amount
-- (không hoàn phí ship); duyệt thì đơn thành returned và cộng kho cho mọi dòng order_items.
-- Chỉ completed sau khi khách điền STK và hoàn tiền xong; cập nhật payments.refunded cùng transaction.
-- Khách không điền STK thì yêu cầu giữ nguyên approved, cửa hàng không bị ảnh hưởng.
