alter table cart_items add column observed_price bigint check (observed_price >= 0);

-- Written in the same transaction as the merged lines. A consumed guest
-- token cannot be replayed, even if Redis cleanup fails after commit.
create table cart_merges (
  user_id uuid not null references users(id) on delete cascade,
  request_key uuid not null,
  fingerprint text not null,
  guest_hash text unique,
  adjustments jsonb not null,
  primary key (user_id, request_key)
);
alter table cart_merges enable row level security;
