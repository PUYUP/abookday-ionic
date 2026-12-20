-- Thoughts (table "notes") belong to a reading session (progress); the book follows from it.
-- Always private: only the owner can read or change them.
-- Creates the table, or upgrades earlier versions that also stored book_id and kind.
-- No note is deleted. Safe to run more than once.

begin;

create table if not exists public.notes (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id text not null,
  text text not null,
  page integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz
);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notes' and column_name = 'book_id'
  ) then
    -- The last session before the note was written, otherwise the first one after it
    update public.notes n
    set session_id = (
      select s.id::text
      from public.sessions s
      where s.book_id::text = n.book_id and s.user_id = n.user_id
      order by (s.start_time::timestamptz <= n.created_at) desc,
               abs(extract(epoch from (s.start_time::timestamptz - n.created_at)))
      limit 1
    )
    where n.session_id is null
       or not exists (select 1 from public.sessions s where s.id::text = n.session_id);

    alter table public.notes alter column book_id drop not null;

    if exists (select 1 from public.notes where session_id is null) then
      raise notice 'Some notes have no session yet. Open the app, let it sync, then run this again.';
    else
      alter table public.notes drop column book_id;
      alter table public.notes alter column session_id set not null;
    end if;
  end if;
end $$;

-- One kind only. What used to be a quote keeps its quotation marks.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notes' and column_name = 'kind'
  ) then
    update public.notes set text = '“' || text || '”' where kind = 'quote' and text !~ '^[“"]';
    alter table public.notes drop column kind;
  end if;
end $$;

create index if not exists notes_user_session on public.notes (user_id, session_id);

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

-- Let the API pick up the change right away
notify pgrst, 'reload schema';
