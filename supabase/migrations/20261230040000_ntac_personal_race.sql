alter table public.ntac_home_race add column end_day date
  check(end_day is null or (race_day is not null and end_day between race_day and date '9999-12-31'));
grant update(end_day) on public.ntac_home_race to authenticated;
update public.ntac_home_race set name='BYD HYROX Incheon', race_day='2027-05-13', end_day='2027-05-16'
 where singleton and name is null;
create table public.ntac_personal_race(
  uid uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check(length(btrim(name)) between 1 and 80),
  race_day date not null check(race_day between date '2000-01-01' and date '9999-12-31'),
  division text not null check(length(btrim(division)) between 1 and 60)
);
alter table public.ntac_personal_race enable row level security;
revoke all on public.ntac_personal_race from public, anon, authenticated;
grant select,insert,update,delete on public.ntac_personal_race to authenticated;
create policy own_race on public.ntac_personal_race for all to authenticated
 using(uid=(select auth.uid()) and exists(select 1 from public.profiles where id=(select auth.uid()) and deleted_at is null and (ntac_enabled or role in ('admin','owner'))))
 with check(uid=(select auth.uid()) and exists(select 1 from public.profiles where id=(select auth.uid()) and deleted_at is null and (ntac_enabled or role in ('admin','owner'))));