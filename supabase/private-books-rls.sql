-- Private books and their sessions are readable only by their owner.
--
-- Restrictive policies are combined with AND, so they also limit any existing
-- policy that is too open. They grant nothing by themselves and only affect reads.
-- Safe to run more than once.

begin;

-- Stop if RLS is off: the policies below would be ignored.
do $$
begin
  if exists (
    select 1 from pg_class
    where oid in ('public.books'::regclass, 'public.sessions'::regclass)
      and not relrowsecurity
  ) then
    raise exception 'RLS is disabled on books or sessions. Nothing was changed.';
  end if;
end $$;

drop policy if exists "private books: owner only" on public.books;
create policy "private books: owner only"
  on public.books
  as restrictive
  for select
  to public
  using (
    private::text in ('0', 'false')
    or user_id::text = (select auth.uid())::text
  );

drop policy if exists "sessions of private books: owner only" on public.sessions;
create policy "sessions of private books: owner only"
  on public.sessions
  as restrictive
  for select
  to public
  using (
    user_id::text = (select auth.uid())::text
    or exists (
      select 1
      from public.books b
      where b.id = sessions.book_id
        and b.private::text in ('0', 'false')
    )
  );

commit;
