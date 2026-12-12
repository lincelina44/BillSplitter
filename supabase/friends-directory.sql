-- Run in Supabase SQL Editor before using the Friends page.
create table if not exists public.friend_directories (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  directory jsonb not null default '{"friends":[],"groups":[]}'::jsonb,
  constraint directory_shape check (jsonb_typeof(directory) = 'object')
);
alter table public.friend_directories enable row level security;
revoke all on public.friend_directories from anon;
grant select, insert, update on public.friend_directories to authenticated;
create policy "Read own directory" on public.friend_directories for select to authenticated using (auth.uid() = user_id);
create policy "Insert own directory" on public.friend_directories for insert to authenticated with check (auth.uid() = user_id);
create policy "Update own directory" on public.friend_directories for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
