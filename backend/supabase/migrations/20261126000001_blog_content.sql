-- Blog biên tập, trang tĩnh, liên hệ và newsletter.
set search_path = public, extensions;

create type blog_post_status as enum ('draft', 'published', 'archived');
create type contact_message_status as enum ('new', 'in_progress', 'replied', 'closed');
create type newsletter_status as enum ('active', 'unsubscribed');

create table blog_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references users(id) on delete restrict,
  title varchar(200) not null,
  slug varchar(220) not null unique,
  excerpt text,
  content text not null,
  cover_image_url text,
  topic varchar(100),
  tags text[] not null default '{}',
  status blog_post_status not null default 'draft',
  is_featured boolean not null default false,
  view_count bigint not null default 0 check (view_count >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ck_blog_posts_published_at check (status <> 'published' or published_at is not null)
);
create index idx_blog_posts_publication on blog_posts(status, published_at desc);
create index idx_blog_posts_featured on blog_posts(published_at desc) where is_featured and status = 'published';
create index idx_blog_posts_topic on blog_posts(topic) where status = 'published';
create index idx_blog_posts_tags on blog_posts using gin(tags);
create trigger trg_blog_posts_updated_at before update on blog_posts
for each row execute function public.set_updated_at();

create table saved_articles (
  user_id uuid not null references users(id) on delete cascade,
  post_id uuid not null references blog_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index idx_saved_articles_post on saved_articles(post_id);

create table static_pages (
  id uuid primary key default gen_random_uuid(),
  slug varchar(100) not null unique,
  title varchar(200) not null,
  content text not null,
  updated_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_static_pages_updated_at before update on static_pages
for each row execute function public.set_updated_at();

create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  access_token_hash text not null unique,
  name varchar(100) not null,
  email citext not null,
  phone varchar(15),
  subject varchar(200) not null,
  message text not null,
  status contact_message_status not null default 'new',
  admin_reply text,
  replied_by uuid references users(id) on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ck_contact_messages_reply check (
    (admin_reply is null and replied_at is null) or
    (admin_reply is not null and replied_at is not null)
  )
);
create index idx_contact_messages_status on contact_messages(status, created_at desc);
create index idx_contact_messages_user on contact_messages(user_id, created_at desc) where user_id is not null;
create trigger trg_contact_messages_updated_at before update on contact_messages
for each row execute function public.set_updated_at();

create table newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  status newsletter_status not null default 'active',
  unsubscribe_token_hash text not null unique,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ck_newsletter_unsubscribe_state check (
    (status = 'active' and unsubscribed_at is null) or
    (status = 'unsubscribed' and unsubscribed_at is not null)
  )
);
create index idx_newsletter_subscribers_active on newsletter_subscribers(email) where status = 'active';
create trigger trg_newsletter_subscribers_updated_at before update on newsletter_subscribers
for each row execute function public.set_updated_at();

-- Giữ cùng chính sách: chặn truy cập trực tiếp qua Supabase anon key.
alter table blog_posts enable row level security;
alter table saved_articles enable row level security;
alter table static_pages enable row level security;
alter table contact_messages enable row level security;
alter table newsletter_subscribers enable row level security;
