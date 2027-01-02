create or replace function private.nolto_run_seconds(member_id uuid)
returns integer language sql stable set search_path='' as $$
select coalesce(
 (select round(1800000.0/nullif(tt,0))::int from
   (select tt,rpe_only from private.incheon27 where uid=member_id order by effective desc limit 1) s
   where not rpe_only and tt between 1000 and 13000),
 (select average_pace_seconds from public.running_profiles where user_id=member_id and test_type='30_min_tt'),
 (select round(seconds)::int from private.group_sweat_paces where user_id=member_id and machine='트레드밀' and source='tt'))
$$;
revoke all on function private.nolto_run_seconds(uuid) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.nolto_my_benchmarks()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
with me as (select auth.uid() as id), completed as (
 select m->>'exercise_id' lift,(c.starts_at at time zone 'Asia/Seoul')::date lift_date,
        p.results->(m->>'id') result, l.weight,l.reps,l.rpe
 from me join public.group_participants p on p.user_id=me.id
 join public.group_classes c on c.id=p.class_id
 cross join lateral jsonb_array_elements(c.movements)m
 left join public.group_last_sets l on l.participant_id=p.id and l.movement_id=m->>'id'
 where p.status='completed' and c.status<>'cancelled' and m->>'unit'='kg' and m->>'load_basis'='total'
 and coalesce(p.results->(m->>'id')->>'dnf','false')<>'true'
), sets as (
 select lift,lift_date,weight,reps,10-rpe as rir from completed where weight>0 and reps>0
 union all
 select lift,lift_date,(s->>'weight')::numeric,(s->>'reps')::numeric,case when s->>'rir' ~ '^[0-9]+([.][0-9]+)?$' then (s->>'rir')::numeric else 0 end from completed
 cross join lateral jsonb_array_elements(case when jsonb_typeof(result->'sets')='array' then result->'sets' else '[]'::jsonb end)s
 where completed.weight is null and coalesce(s->>'dnf','false')<>'true' and s->>'weight' ~ '^[0-9]+([.][0-9]+)?$' and s->>'reps' ~ '^[0-9]+([.][0-9]+)?$'
), best as (
 select distinct on(lift) lift,lift_date,round(case when reps+coalesce(rir,0)=1 then weight else weight*(1+(reps+coalesce(rir,0))/30.0) end,1) as estimate
 from sets where weight>0 and reps>0 and reps+coalesce(rir,0) between 1 and 15 order by lift,lift_date desc,estimate desc
), maxes as (
 select distinct on(exercise_id) exercise_id lift,weight,measured_on lift_date,basis,reason='member_1rm' as personal from public.group_strength_maxes,me
 where user_id=me.id and unit='kg' and load_basis='total' order by exercise_id,measured_on desc
)
select jsonb_build_object(
 'best',coalesce((select jsonb_object_agg(lift,to_jsonb(best)-'lift') from best where lift is not null),'{}'),
 'maxes',coalesce((select jsonb_object_agg(lift,to_jsonb(maxes)-'lift') from maxes),'{}'),
 'paces',public.group_my_sweat_paces(),
 'running',private.nolto_run_seconds(me.id),'tested_at',(select tested_at from public.running_profiles where user_id=me.id and average_pace_seconds=private.nolto_run_seconds(me.id))
) from me where me.id is not null;
$function$
;
CREATE OR REPLACE FUNCTION private.group_sweat_targets(description text, member_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'label',regexp_replace(r.label,'[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$','','i'),'machine',r.machine,'interval',r.interval,
    'source',coalesce(case when o.seconds is not null then 'coach' end,case when b.source in ('steady','questionnaire') and b.cal_done then 'calibrated' else b.source end,case when run.seconds is not null then 'tt' end),
    'seconds',case when base.seconds is not null
      then greatest(30,base.seconds+case when o.seconds is null and b.source = 'questionnaire' then 0 when base.clamp_faster then greatest(0,r.delta) else r.delta end) end,
    'seconds_high',case when base.seconds is not null
      then greatest(30,base.seconds+case when o.seconds is null and b.source = 'questionnaire' then 0 when base.clamp_faster then greatest(0,r.delta_high) else r.delta_high end) end
  ) order by r.rule_order),'[]'::jsonb)
  from private.group_sweat_interval_rules(description) r
  left join lateral (select private.nolto_run_seconds(member_id) as seconds where r.machine='트레드밀') run on true
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine and run.seconds is null
  left join private.group_sweat_threshold_overrides o on o.user_id=member_id and o.machine=r.machine
  cross join lateral (
    select case when o.seconds is not null then o.seconds
      when r.machine <> '트레드밀' and r.label ~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$'
      and b.source in ('tt','estimated') then round(b.seconds * 1.07)
      else coalesce(b.seconds,run.seconds) end as seconds,
      o.seconds is null and coalesce(b.source in ('steady','questionnaire') or (b.source = 'estimated'
        and (r.machine = '트레드밀' or r.label !~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$')),false) as clamp_faster
  ) base
$function$
;
create or replace function public.nolto_save_tt(records jsonb, measured date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r record; today date:=(now() at time zone 'Asia/Seoul')::date;
begin
 if u is null or (not exists(select from public.group_members where user_id=u and active) and not (jsonb_array_length(records)=1 and records#>>'{0,machine}'='트레드밀' and exists(select from public.profiles where id=u and ntac_enabled))) then raise exception '그룹수업 멤버만 입력할 수 있어요.';end if;
 if jsonb_typeof(records) is distinct from 'array' or jsonb_array_length(records) not between 1 and 4 then raise exception '변경할 기록을 입력하세요.';end if;
 perform 1 from public.profiles where id=u for update;
 for r in select * from jsonb_to_recordset(records) as x(machine text,seconds numeric) loop
 if r.seconds is null or r.seconds not between 30 and 1200 or r.machine is null or r.machine not in ('RowErg','SkiErg','BikeErg','트레드밀') then raise exception '종목과 기록을 확인하세요.';end if;
 if r.machine='트레드밀' then
  if measured>today then raise exception '측정일을 확인해 주세요.';end if;
  if r.seconds<>round(r.seconds) or r.seconds not between 139 and 900 then raise exception '러닝 페이스는 2:19~15:00/km로 입력하세요.';end if;
  insert into public.running_profiles(user_id,average_pace_seconds,test_type,tested_at) values(u,r.seconds,'30_min_tt',coalesce(measured,today))
  on conflict(user_id) do update set average_pace_seconds=excluded.average_pace_seconds,tested_at=excluded.tested_at;
  update private.incheon27 set tt=round(1800000.0/r.seconds)::int,rpe_only=false
  where uid=u and effective=(select max(effective) from private.incheon27 where uid=u);
  update private.season27_pending set tt=round(1800000.0/r.seconds)::int,rpe_only=false where uid=u;
 end if;
 insert into private.group_sweat_paces(user_id,machine,seconds,source) values(u,r.machine,r.seconds,'tt')
 on conflict(user_id,machine) do update set seconds=excluded.seconds,source='tt',cal_classes='{}',cal_stable=0,cal_done=false;
 end loop;
 return public.nolto_my_benchmarks();
end $$;
revoke all on function public.nolto_save_tt(jsonb,date) from public,anon;
grant execute on function public.nolto_save_tt(jsonb,date) to authenticated;