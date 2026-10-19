-- Migration 2/7: người dùng, địa chỉ, phương thức thanh toán mock, ví
-- (wallet_transactions nằm ở migration 4 vì có FK tới orders và return_requests)

set search_path = public, extensions;

create table users (
  id                uuid primary key default gen_random_uuid(),
  email             citext not null,
  password_hash     text not null,
  full_name         varchar(100) not null,
  phone             varchar(15),
  avatar_url        text,
  birth_date        date,
  role              user_role not null default 'user',
  status            user_status not null default 'unverified',
  email_verified_at timestamptz,
  locked_until      timestamptz,
  last_login_at     timestamptz,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Email chỉ duy nhất giữa các tài khoản chưa xóa mềm (đăng ký lại được sau khi xóa)
create unique index uq_users_email_active on users(email) where deleted_at is null;

create table addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users(id) on delete cascade,
  label          varchar(30),
  recipient_name varchar(100) not null,
  phone          varchar(15) not null,
  address_line   varchar(500) not null,
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index idx_addresses_user on addresses(user_id);
create unique index uq_addresses_one_default on addresses(user_id) where is_default;

create table saved_payment_methods (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  type         varchar(20) not null,
  display_name varchar(100) not null,
  last4        char(4),
  is_default   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index idx_saved_pm_user on saved_payment_methods(user_id);

create table wallets (
  user_id    uuid primary key references users(id) on delete cascade,
  balance    bigint not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tự tạo ví khi tạo tài khoản
create or replace function public.create_wallet_for_user()
returns trigger
language plpgsql
as $$
begin
  insert into wallets (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger trg_users_create_wallet
after insert on users
for each row execute function public.create_wallet_for_user();
