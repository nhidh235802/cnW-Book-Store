-- Remove editorial blog data and review moderation state.
-- Run during a coordinated backend cutover: stop the old backend, apply this
-- migration, then start the backend version that no longer reads these columns.
set search_path = public, extensions;

-- Blog-only objects. The 20261126000001 migration also created live content
-- tables, so those are intentionally retained.
drop table if exists saved_articles;
drop table if exists blog_posts;
drop type if exists blog_post_status;
delete from audit_logs where entity_type = 'blog_post';

-- All existing reviews become public under the new no-approval rule.
-- Drop the old trigger before changing its function and remove obsolete state.
drop trigger if exists trg_reviews_rating on reviews;
update reviews set status = 'approved' where status <> 'approved';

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
         where book_id = b
      ) s
     where books.id = b;
  end loop;
  return null;
end;
$$;

alter table reviews
  drop column status,
  drop column reject_reason,
  drop column reviewed_by,
  drop column reviewed_at;
drop type if exists content_status;
drop index if exists idx_reviews_book_status;
create index idx_reviews_book_created on reviews(book_id, created_at desc);

create trigger trg_reviews_rating
after insert or update of rating, book_id or delete on reviews
for each row execute function public.refresh_book_rating();

-- Rebuild cached ratings from the now-public set of all reviews.
update books b
   set rating_count = s.cnt,
       rating_avg = s.avg
  from (
    select b2.id,
           (select count(*)::int from reviews r where r.book_id = b2.id) as cnt,
           coalesce((select round(avg(r.rating)::numeric, 2) from reviews r where r.book_id = b2.id), 0) as avg
      from books b2
  ) s
 where b.id = s.id;
