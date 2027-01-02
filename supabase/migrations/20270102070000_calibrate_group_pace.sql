alter table private.group_sweat_paces
 add column cal_classes uuid[] not null default '{}',
 add column cal_stable int not null default 0,
 add column cal_done boolean not null default false;
CREATE OR REPLACE FUNCTION public.group_save_sweat_paces(records jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  if jsonb_typeof(records) is distinct from 'array' then raise exception '페이스 기록을 확인해 주세요.'; end if;
  if jsonb_array_length(records)>4 then raise exception '장비별 기록을 하나씩 입력해 주세요.'; end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  if not found then raise exception '프로필을 확인해 주세요.'; end if;
  delete from private.group_sweat_paces where user_id=auth.uid() and not exists(select from jsonb_array_elements(records) e where e->>'machine'=group_sweat_paces.machine);
  insert into private.group_sweat_paces(user_id,machine,seconds,source)
    select auth.uid(),x.machine,x.seconds,x.source
    from jsonb_to_recordset(records) as x(machine text,seconds numeric,source text)
    on conflict(user_id,machine) do update set seconds=excluded.seconds,source=excluded.source,
    cal_classes='{}',cal_done=false,cal_stable=0
    where excluded.source='tt' or group_sweat_paces.source not in ('steady','questionnaire') or excluded.source<>group_sweat_paces.source;
end $function$
;
CREATE OR REPLACE FUNCTION public.group_my_sweat_paces()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('machine',machine,'seconds',seconds,'source',source,'count',cardinality(cal_classes),'done',cal_done)), '[]'::jsonb)
  from private.group_sweat_paces where user_id=auth.uid()
$function$
;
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
), run as (
 select tt,rpe_only from private.incheon27,me where uid=me.id order by effective desc limit 1
)
select jsonb_build_object(
 'best',coalesce((select jsonb_object_agg(lift,to_jsonb(best)-'lift') from best where lift is not null),'{}'),
 'maxes',coalesce((select jsonb_object_agg(lift,to_jsonb(maxes)-'lift') from maxes),'{}'),
 'paces',public.group_my_sweat_paces(),
 'running',coalesce((select round(1800000.0/tt)::int from run where not rpe_only and tt between 1500 and 15000),
 (select average_pace_seconds from public.running_profiles where user_id=me.id and test_type='30_min_tt' and average_pace_seconds>0))
) from me where me.id is not null;
$function$;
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
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine
  left join private.group_sweat_threshold_overrides o on o.user_id=member_id and o.machine=r.machine
  left join lateral (
    select coalesce((select round(1800000.0/nullif(tt,0))::int from (select tt,rpe_only from private.incheon27 where uid=member_id order by effective desc limit 1) t where not rpe_only and tt between 1500 and 15000),
    (select average_pace_seconds from public.running_profiles where user_id=member_id and test_type='30_min_tt' and average_pace_seconds between 30 and 1200)) as seconds
    where r.machine='트레드밀' and b.user_id is null
  ) run on true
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

create or replace function public.nolto_pace_check(device text, tier integer default null, session_id uuid default null, split_seconds integer default null, feel integer default null, slot integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); b private.group_sweat_paces; seed int; goal jsonb; center numeric; delta numeric; stable int; n int;
begin
 if u is null or not exists(select from public.group_members where user_id=u and active) then raise exception '그룹수업 멤버만 사용할 수 있어요.';end if;
 if device is null or device not in ('RowErg','SkiErg','BikeErg','트레드밀') then raise exception '종목을 확인해 주세요.';end if;
 perform 1 from public.profiles where id=u for update;
 select * into b from private.group_sweat_paces where user_id=u and machine=device for update;
 if exists(select from private.group_sweat_threshold_overrides where user_id=u and machine=device and seconds is not null) then raise exception '코치가 설정한 페이스가 있어요.';end if;
 if tier is not null then
   if tier not between 1 and 3 or b.user_id is not null or (device='트레드밀' and public.nolto_my_benchmarks()->>'running' is not null) then raise exception '이미 기록이 있거나 레벨이 잘못됐어요. 다시 확인해 주세요.';end if;
   seed:=(case device when 'RowErg' then array[165,145,130] when 'SkiErg' then array[175,155,135] when 'BikeErg' then array[180,150,130] else array[480,405,345] end)[tier];
   insert into private.group_sweat_paces(user_id,machine,seconds,source) values(u,device,seed,'steady');
 else
   if b.user_id is null or b.source not in ('steady','questionnaire') or b.cal_done or session_id=any(b.cal_classes) then raise exception '이미 기록했거나 보정이 필요 없는 종목이에요.';end if;
   select private.group_sweat_targets(c.description,u)->slot into goal from public.group_classes c join public.group_participants p on p.class_id=c.id
   where c.id=session_id and p.user_id=u and p.status in ('completed','active') and c.class_type_id='gentle_sweat' and c.archived_at is null and c.status<>'cancelled'
   and c.starts_at between now()-interval '7 days' and now();
   if slot is null or slot<0 or goal->>'machine' is distinct from device or goal->>'source' not in ('steady','questionnaire') then raise exception '참여한 수업의 해당 구간만 기록할 수 있어요.';end if;
   center:=((goal->>'seconds')::numeric+(goal->>'seconds_high')::numeric)/2;
   if center is null or split_seconds is null or split_seconds not between center*0.6 and center*1.6 or feel is null or feel not between -1 and 1 then raise exception '전체 시간이 아닌 구간 평균 페이스와 체감 강도를 확인해 주세요.';end if;
   delta:=greatest(-0.05,least(0.05,0.5*(split_seconds/center-1)+feel*0.035));
   n:=cardinality(b.cal_classes)+1;
   stable:=case when abs(split_seconds/center-1)<=0.05 and feel=0 then b.cal_stable+1 else 0 end;
   update private.group_sweat_paces set seconds=greatest(30,least(1200,round(b.seconds*(1+delta)))),cal_classes=array_append(cal_classes,session_id),cal_stable=stable,cal_done=(n>=3 and stable>=2) or n>=5
   where user_id=u and machine=device;
 end if;
 return public.group_my_sweat_paces();
end $$;
revoke all on function public.nolto_pace_check(text,integer,uuid,integer,integer,integer) from public,anon;
grant execute on function public.nolto_pace_check(text,integer,uuid,integer,integer,integer) to authenticated;

create or replace function public.group_my_sweat_targets(cid uuid)
returns jsonb language sql stable security definer set search_path='' as $$
select coalesce((select jsonb_agg(t||jsonb_build_object('check',coalesce(
 t->>'source' in ('steady','questionnaire') and not b.cal_done and not cid=any(b.cal_classes)
 and c.starts_at between now()-interval '7 days' and now()
 and exists(select from public.group_participants where class_id=cid and user_id=auth.uid() and status in ('active','completed')),false),
 'count',coalesce(cardinality(b.cal_classes),0)) order by ord)
 from public.group_classes c cross join lateral jsonb_array_elements(private.group_sweat_targets(c.description,auth.uid())) with ordinality a(t,ord)
 left join private.group_sweat_paces b on b.user_id=auth.uid() and b.machine=t->>'machine'
 where c.id=cid and c.class_type_id='gentle_sweat' and c.archived_at is null and c.status in ('published','open','live','ended') and private.group_access(c.id)), '[]'::jsonb)
$$;