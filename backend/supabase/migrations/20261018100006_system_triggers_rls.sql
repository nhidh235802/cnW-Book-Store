-- Migration 6/7: nhật ký admin, cấu hình hệ thống, trigger updated_at, bật RLS

set search_path = public, extensions;

create table audit_logs (
  id          bigint generated always as identity primary key,
  admin_id    uuid references users(id),
  action      varchar(50) not null,
  entity_type varchar(30) not null,
  entity_id   uuid,
  old_values  jsonb,
  new_values  jsonb,
  ip          inet,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index idx_audit_entity on audit_logs(entity_type, entity_id);
create index idx_audit_admin  on audit_logs(admin_id, created_at);

create table system_settings (
  key        varchar(50) primary key,
  value      jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger updated_at cho mọi bảng có cột updated_at
do $$
declare
  t text;
begin
  for t in
    select c.table_name
      from information_schema.columns c
      join pg_tables p on p.schemaname = c.table_schema and p.tablename = c.table_name
     where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$I
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Bật RLS, không tạo policy: chặn API công khai của Supabase (anon key).
-- NestJS kết nối bằng connection string Postgres / service role nên vẫn
-- đọc ghi bình thường (cả hai đều bỏ qua RLS).
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
