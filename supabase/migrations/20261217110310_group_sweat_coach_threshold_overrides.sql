create table private.group_sweat_threshold_overrides (
  user_id uuid not null references public.profiles(id) on delete cascade,
  machine text not null check (machine in ('RowErg','SkiErg','BikeErg')),
  seconds integer not null check (seconds between 30 and 1200),
  primary key (user_id, machine)
);
alter table private.group_sweat_threshold_overrides enable row level security;

create function public.group_admin_sweat_thresholds(member_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(public.is_ntac_admin(),false) then raise exception '관리자만 사용할 수 있어요.'; end if;
  return coalesce((select jsonb_object_agg(o.machine,o.seconds)
    from private.group_sweat_threshold_overrides o where o.user_id=member_id),'{}'::jsonb);
end $$;

create function public.group_admin_save_sweat_thresholds(member_id uuid, records jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(public.is_ntac_admin(),false) then raise exception '관리자만 사용할 수 있어요.'; end if;
  if jsonb_typeof(records) is distinct from 'array' then raise exception '페이스 기록을 확인해 주세요.'; end if;
  if jsonb_array_length(records)>3 then raise exception '장비별로 하나씩 입력해 주세요.'; end if;
  perform 1 from public.profiles where id=member_id for update;
  if not found then raise exception '회원을 확인해 주세요.'; end if;
  delete from private.group_sweat_threshold_overrides where user_id=member_id;
  insert into private.group_sweat_threshold_overrides(user_id,machine,seconds)
    select member_id,r.machine,r.seconds from jsonb_to_recordset(records) r(machine text,seconds integer);
end $$;

revoke all on function public.group_admin_sweat_thresholds(uuid),public.group_admin_save_sweat_thresholds(uuid,jsonb) from public,anon;
grant execute on function public.group_admin_sweat_thresholds(uuid),public.group_admin_save_sweat_thresholds(uuid,jsonb) to authenticated;

CREATE OR REPLACE FUNCTION private.group_sweat_targets(description text, member_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'label',regexp_replace(r.label,'[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$','','i'),'machine',r.machine,'interval',r.interval,
    'source',coalesce(case when o.seconds is not null then 'coach' end,b.source,case when run.seconds is not null then 'tt' end),
    'seconds',case when base.seconds is not null
      then greatest(30,base.seconds+case when o.seconds is null and b.source = 'questionnaire' then 0 when base.clamp_faster then greatest(0,r.delta) else r.delta end) end,
    'seconds_high',case when base.seconds is not null
      then greatest(30,base.seconds+case when o.seconds is null and b.source = 'questionnaire' then 0 when base.clamp_faster then greatest(0,r.delta_high) else r.delta_high end) end
  ) order by r.rule_order),'[]'::jsonb)
  from private.group_sweat_interval_rules(description) r
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine
  left join private.group_sweat_threshold_overrides o on o.user_id=member_id and o.machine=r.machine
  left join lateral (
    select rp.average_pace_seconds::integer as seconds from public.running_profiles rp
    where rp.user_id=member_id and r.machine='트레드밀' and b.user_id is null and rp.average_pace_seconds between 30 and 1200
    limit 1
  ) run on true
  cross join lateral (
    select case when o.seconds is not null then o.seconds
      when r.machine <> '트레드밀' and r.label ~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$'
      and b.source in ('tt','estimated') then round(b.seconds * 1.07)
      else coalesce(b.seconds,run.seconds) end as seconds,
      o.seconds is null and coalesce(b.source in ('steady','questionnaire') or (b.source = 'estimated'
        and (r.machine = '트레드밀' or r.label !~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$')),false) as clamp_faster
  ) base
$function$;
notify pgrst,'reload schema';
