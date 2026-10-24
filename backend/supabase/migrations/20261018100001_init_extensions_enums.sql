-- Migration 1/7: extension, enum, hàm và sequence dùng chung

set search_path = public, extensions;

create extension if not exists citext   with schema extensions;
create extension if not exists pg_trgm  with schema extensions;
create extension if not exists unaccent with schema extensions;

-- unaccent không IMMUTABLE nên không dùng trực tiếp trong index; bọc lại.
create or replace function public.f_unaccent(text)
returns text
language sql
immutable
parallel safe
strict
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

create type user_role           as enum ('user', 'admin');
create type user_status         as enum ('unverified', 'active', 'locked');
create type payment_method      as enum ('cod', 'banking');
create type payment_status      as enum ('pending', 'success', 'failed', 'expired', 'refunded');
create type order_status        as enum ('pending_payment', 'pending_confirmation', 'confirmed',
                                         'shipping', 'delivery_refused', 'delivered', 'completed',
                                         'cancelled', 'returned');
create type book_status         as enum ('active', 'hidden', 'discontinued');
create type content_status      as enum ('pending', 'approved', 'rejected');
create type stock_movement_type as enum ('import', 'sale', 'cancel_release', 'return',
                                         'refused_return', 'adjustment');
create type discount_type       as enum ('percent', 'fixed');
create type return_status       as enum ('requested', 'approved', 'rejected', 'completed');
create type complaint_type      as enum ('order', 'product', 'payment', 'service', 'other');
create type complaint_status    as enum ('new', 'in_progress', 'resolved', 'rejected');
create type actor_type          as enum ('user', 'admin', 'system');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create sequence order_code_seq;
create sequence complaint_code_seq;
