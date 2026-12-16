-- Saved articles: a signed-in user's snapshot of a converted page, owner-only.

create table public.saved_articles (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  url text not null,
  title text not null,
  author text,
  site text not null,
  words integer not null default 0,
  markdown text not null,
  saved_at timestamptz not null default now(),
  primary key (id),
  -- One row per user and source address; saving the same address again updates it.
  unique (user_id, url)
);

-- The list reads one user's rows newest first. (user_id, url) above already
-- serves lookups by address, so this index only covers the ordering.
create index saved_articles_user_id_saved_at_idx
  on public.saved_articles (user_id, saved_at desc);

alter table public.saved_articles enable row level security;

-- Least privilege: signed-in users read and delete their rows and write only the
-- snapshot columns. user_id, id and saved_at are never writable from the client.
revoke all on public.saved_articles from anon, authenticated;
grant select, delete on public.saved_articles to authenticated;
grant insert (url, title, author, site, words, markdown) on public.saved_articles to authenticated;
grant update (url, title, author, site, words, markdown) on public.saved_articles to authenticated;
grant select, insert, update, delete on public.saved_articles to service_role;

create policy "Users can view their own saved articles"
on public.saved_articles for select
to authenticated
using ( (select auth.uid()) = user_id );

create policy "Users can save articles for themselves"
on public.saved_articles for insert
to authenticated
with check ( (select auth.uid()) = user_id );

create policy "Users can update their own saved articles"
on public.saved_articles for update
to authenticated
using ( (select auth.uid()) = user_id )
with check ( (select auth.uid()) = user_id );

create policy "Users can delete their own saved articles"
on public.saved_articles for delete
to authenticated
using ( (select auth.uid()) = user_id );

-- The database, not the client, moves saved_at forward when a saved article is
-- overwritten by saving the same address again.
create function public.set_saved_article_saved_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.saved_at := now();
  return new;
end;
$$;

create trigger saved_articles_set_saved_at
  before update on public.saved_articles
  for each row execute procedure public.set_saved_article_saved_at();
