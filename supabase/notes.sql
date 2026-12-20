-- Notes and quotes. Always private: only the owner can read or change them.
-- The app works without this table; notes then stay on the device until it exists.
-- Safe to run more than once.

begin;

create table if not exists public.notes (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id text not null,
  session_id text,
  kind text not null default 'note' check (kind in ('note', 'quote')),
  text text not null,
  page integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz
);

create index if not exists notes_user_book on public.notes (user_id, book_id);

alter table public.notes enable row level security;

drop policy if exists "notes: owner only" on public.notes;
create policy "notes: owner only"
  on public.notes
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.notes from anon;
grant select, insert, update, delete on public.notes to authenticated;

commit;

-- Let the API pick up the new table right away
notify pgrst, 'reload schema';
