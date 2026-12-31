alter table private.run_entries
 add column source27 text check(source27 in ('plan','watch','manual')),
 add column low27 smallint check(low27 between 1 and 10),
 add column high27 smallint check(high27 between low27 and 10);
create unique index one_completion27 on private.run_entries(uid,day) where source27 is not null;

-- Modify only the completion branch of the existing authenticated RPC.
do $patch$
declare old_sql text:=pg_get_functiondef('public.ntac_runs(jsonb)'::regprocedure);
 marker text:=' elsif a=''save'' and who=me and opt.uid is not null then';
begin
 if strpos(old_sql,marker)=0 then raise exception 'ntac_runs save branch changed';end if;
 execute replace(replace(old_sql,marker,$branch$
 elsif a='complete27' and who=me and opt.uid is not null then
  if d>today or d not between date '2027-01-04' and date '2027-05-16'
   or not exists(select from private.incheon27 where uid=me and effective<=wk)
   or not exists(select from private.incheon27_weeks where monday=wk and active)
   or (payload->>'rpe') is null or payload->>'low27' is null or payload->>'high27' is null
   then raise exception '배정된 훈련과 날짜, RPE를 확인해 주세요.';end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text||d::text,0));
  if exists(select from private.run_entries where uid=me and day=d and source27 is not null and rpe is not null) then
   raise exception '이미 완료한 훈련입니다. 새로고침해 주세요.';
  end if;
  if payload->>'via'='trainer' then
   insert into public.run_trainer_records(user_id,program_id,calendar_event_id,program_name,target_rpe_min,target_rpe_max,actual_rpe,started_at,completed_at,base_pace_seconds)
   values(me,'ic27-'||d,'ic27-'||d,left(payload->>'title',80),(payload->>'low27')::int,(payload->>'high27')::int,(payload->>'rpe')::int,(payload->>'started')::timestamptz,now(),(payload->>'base')::int) returning id into tid;
  else tid:=null;end if;
  insert into private.run_entries as e(uid,day,kind,meters,seconds,rpe,trainer,session27,low27,high27,source27)
  values(me,d,'unknown',m,(payload->>'seconds')::int,(payload->>'rpe')::int,tid,payload->>'session27',(payload->>'low27')::int,(payload->>'high27')::int,'plan')
  on conflict(uid,day) where source27 is not null do update set rpe=excluded.rpe,trainer=excluded.trainer,session27=excluded.session27,low27=excluded.low27,high27=excluded.high27;
$branch$||marker),'update private.run_entries set day=d,kind=k,meters=m,','update private.run_entries set source27=case when source27 is not null and (meters<>m or seconds<>(payload->>''seconds'')::int) then ''manual'' else source27 end,day=d,kind=k,meters=m,');
end $patch$;

-- Trusted provider adapters supply the member and matched workout date, never a browser-entered distance.
create function public.ntac_watch_distance27(member_id uuid,workout_day date,distance_m integer,duration_s integer)
returns void language plpgsql security definer set search_path='' as $sync$
begin
 if workout_day>(now() at time zone 'Asia/Seoul')::date or workout_day not between date '2027-01-04' and date '2027-05-16'
 or not exists(select from private.run_settings where uid=member_id)
 or not exists(select from private.incheon27 where uid=member_id and effective<=workout_day)
 or not exists(select from private.incheon27_weeks where monday=date_trunc('week',workout_day::timestamp)::date and active)
 then raise exception 'No active workout or consent';end if;
 perform pg_advisory_xact_lock(hashtextextended(member_id::text||workout_day::text,0));
 insert into private.run_entries as e(uid,day,kind,meters,seconds,source27)
 values(member_id,workout_day,'unknown',distance_m,duration_s,'watch')
 on conflict(uid,day) where source27 is not null do update set meters=excluded.meters,seconds=excluded.seconds,source27='watch'
 where e.source27 in ('plan','watch');
end $sync$;
revoke all on function public.ntac_watch_distance27(uuid,date,integer,integer) from public,anon,authenticated;
grant execute on function public.ntac_watch_distance27(uuid,date,integer,integer) to service_role;