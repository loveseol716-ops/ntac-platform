-- Preserve historical survey rows, but exclude them from recommendations.
CREATE OR REPLACE FUNCTION public.group_my_sweat_paces()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('machine',machine,'seconds',seconds,'source',source,'count',cardinality(cal_classes),'done',cal_done)), '[]'::jsonb)
  from private.group_sweat_paces where user_id=auth.uid() and source='tt'
$function$
;
CREATE OR REPLACE FUNCTION private.group_sweat_targets(description text, member_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$

 select coalesce(jsonb_agg(jsonb_build_object(
 'label',regexp_replace(r.label,'[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$','','i'),
 'machine',r.machine,'interval',r.interval,'source','tt',
 'seconds',greatest(30,v.base+r.delta),'seconds_high',greatest(30,v.base+r.delta_high)
 ) order by r.rule_order),'[]'::jsonb)
 from private.group_sweat_interval_rules(description) r
 left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine and b.source='tt'
 cross join lateral (
 select case when r.machine='트레드밀' then private.nolto_run_seconds(member_id)
 when r.label ~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$' then round(b.seconds*1.07)
 else b.seconds end as base
 ) v where v.base is not null
$function$;
CREATE OR REPLACE FUNCTION public.group_my_sweat_targets(cid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce((select private.group_sweat_targets(c.description,auth.uid()) from public.group_classes c
 where auth.uid() is not null and c.id=cid and c.class_type_id in ('gentle_sweat','bomb_sweat') and c.archived_at is null and c.status in ('published','open','live','ended') and private.group_access(c.id)), '[]'::jsonb)
$function$
;
create or replace function private.nolto_write_tt(u uuid,records jsonb,measured date) returns void
language plpgsql set search_path='' as $$
declare r record; today date:=(now() at time zone 'Asia/Seoul')::date;
begin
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

end $$;
revoke all on function private.nolto_write_tt(uuid,jsonb,date) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.nolto_save_tt(records jsonb, measured date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid();
begin
 if u is null or (not exists(select from public.group_members where user_id=u and active) and not (jsonb_array_length(records)=1 and records#>>'{0,machine}'='트레드밀' and exists(select from public.profiles where id=u and ntac_enabled))) then raise exception '그룹수업 멤버만 입력할 수 있어요.';end if;
 perform private.nolto_write_tt(u,records,measured);
 return public.nolto_my_benchmarks();
end $function$
;
create or replace function public.nolto_admin_tt(member_id uuid,records jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_ntac_admin(),false) then raise exception '관리자만 사용할 수 있어요.';end if;
 if not exists(select from public.group_members g where g.user_id=member_id and g.active) then raise exception '활동 중인 회원을 선택하세요.';end if;
 if records is not null then perform private.nolto_write_tt(member_id,records,null);end if;
 return jsonb_build_object('running',private.nolto_run_seconds(member_id),'paces',
 coalesce((select jsonb_agg(jsonb_build_object('machine',machine,'seconds',seconds,'source',source)) from private.group_sweat_paces where user_id=member_id and source='tt'),'[]'::jsonb));
end $$;
revoke all on function public.nolto_admin_tt(uuid,jsonb) from public,anon;
grant execute on function public.nolto_admin_tt(uuid,jsonb) to authenticated;
revoke execute on function public.nolto_pace_check(text,integer,uuid,integer,integer,integer), public.group_admin_save_sweat_thresholds(uuid,jsonb), public.group_save_sweat_paces(jsonb) from public,anon,authenticated;