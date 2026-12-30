create table public.ntac_home_race (
  singleton boolean primary key default true check (singleton),
  name text,
  race_day date,
  constraint complete_race check (
    (name is null and race_day is null) or
    (name is not null and length(btrim(name)) between 1 and 80 and race_day is not null and race_day between date '2000-01-01' and date '9999-12-31')
  )
);
insert into public.ntac_home_race(singleton) values (true);
alter table public.ntac_home_race enable row level security;
revoke all on public.ntac_home_race from public, anon, authenticated;
grant select, update(name,race_day) on public.ntac_home_race to authenticated;
create policy race_visible on public.ntac_home_race for select to authenticated using
  (exists (select 1 from public.profiles where id=(select auth.uid()) and deleted_at is null and (ntac_enabled or role in ('admin','owner'))));
create policy race_editor on public.ntac_home_race for update to authenticated
  using (exists (select 1 from public.profiles where id=(select auth.uid()) and deleted_at is null and role in ('admin','owner')))
  with check (exists (select 1 from public.profiles where id=(select auth.uid()) and deleted_at is null and role in ('admin','owner')));
