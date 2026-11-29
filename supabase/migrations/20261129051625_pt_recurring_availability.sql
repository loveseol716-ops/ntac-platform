create extension if not exists pg_cron;

-- Legacy slots are manual. A retired slot is a previous automatic opening
-- removed by a rule change, not a coach's explicit closure.
alter table public.pt_slots
  add column recurrence_state text not null default 'manual'
    check (recurrence_state in ('manual', 'automatic', 'retired'));

create function private.pt_sync_recurring_slots(target uuid)
returns void language plpgsql set search_path = '' as $$
declare
  cfg public.pt_availability_defaults;
  local_today date := (now() at time zone 'Asia/Seoul')::date;
  wanted timestamptz[];
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text, 92026));
  select d.* into cfg
  from public.pt_availability_defaults d
  join public.profiles p on p.id = d.coach_id
  where d.coach_id = target and p.role in ('owner','admin','coach');
  if not found then return; end if;

  select coalesce(array_agg(t.start_at), '{}'::timestamptz[]) into wanted
  from generate_series(0,34) as days(offset_day)
  cross join lateral (
    select local_today + days.offset_day as day,
           extract(isodow from local_today + days.offset_day) <= 5 as weekday
  ) d
  cross join lateral generate_series(
    (d.day + case when d.weekday then cfg.weekday_start else cfg.weekend_start end)
      at time zone 'Asia/Seoul',
    ((d.day + case when d.weekday then cfg.weekday_end else cfg.weekend_end end)
      at time zone 'Asia/Seoul') - interval '1 hour',
    interval '1 hour'
  ) t(start_at)
  where (case when d.weekday then cfg.weekday_enabled else cfg.weekend_enabled end)
    and t.start_at > now();

  update public.pt_slots s
  set is_open = false, recurrence_state = 'retired'
  where s.coach_id = target and s.is_open and s.recurrence_state = 'automatic'
    and s.starts_at > now() and not (s.starts_at = any(wanted));

  insert into public.pt_slots(coach_id, starts_at, ends_at, recurrence_state)
  select target, t, t + interval '1 hour', 'automatic'
  from unnest(wanted) as t
  where not exists (
    select 1 from public.pt_slots s
    where s.coach_id = target and s.recurrence_state <> 'retired'
      and s.starts_at > t - interval '3 hours'
      and s.starts_at < t + interval '1 hour' and s.ends_at > t
  )
  on conflict do nothing;
end $$;

create function private.pt_refresh_recurring_slots()
returns void language plpgsql set search_path = '' as $$
declare target uuid;
begin
  for target in select coach_id from public.pt_availability_defaults order by coach_id
  loop
    perform private.pt_sync_recurring_slots(target);
  end loop;
end $$;

-- Existing defaults RLS authorizes the initiating coach/admin; the trigger
-- only synchronizes the row that policy allowed them to save.
create function private.pt_sync_saved_availability()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (public.is_ntac_admin()
      or (new.coach_id = auth.uid() and private.pt_is_coach())) then
    raise exception '예약 시간을 설정할 권한이 없습니다.';
  end if;
  perform private.pt_sync_recurring_slots(new.coach_id);
  return new;
end $$;

revoke all on function private.pt_sync_recurring_slots(uuid),
  private.pt_refresh_recurring_slots(), private.pt_sync_saved_availability()
  from public, anon, authenticated, service_role;

create trigger pt_sync_saved_availability
after insert or update on public.pt_availability_defaults
for each row execute function private.pt_sync_saved_availability();

select private.pt_refresh_recurring_slots();
select cron.schedule('ntac-pt-recurring-availability', '5 * * * *',
  'select private.pt_refresh_recurring_slots()');
