-- Migration 2/7: người dùng, địa chỉ, tài khoản ngân hàng nhận hoàn tiền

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

-- Tài khoản ngân hàng nhận hoàn tiền; form hoàn tiền autofill từ đây, khách sửa tùy ý.
create table user_bank_accounts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users(id) on delete cascade,
  bank_name      varchar(100) not null check (length(btrim(bank_name)) > 0),
  account_number varchar(30)  not null check (length(btrim(account_number)) > 0),
  account_name   varchar(100) not null check (length(btrim(account_name)) > 0),
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index idx_user_bank_accounts_user on user_bank_accounts(user_id);
create unique index uq_user_bank_accounts_one_default on user_bank_accounts(user_id) where is_default;
