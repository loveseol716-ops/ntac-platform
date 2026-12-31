-- day stays the stable scheduled slot. actual27 drives history and totals.
alter table private.run_entries add column actual27 date;
do $patch$
declare body text:=pg_get_functiondef('public.ntac_runs(jsonb)'::regprocedure);
begin
 if strpos(body,$a$  if d>today or d not between date '2027-01-04'$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$  if d>today or d not between date '2027-01-04'$a$,$b$  if coalesce((payload->>'actual27')::date,d)>today or coalesce((payload->>'actual27')::date,d)<date '2027-01-04' or d not between date '2027-01-04'$b$);
 if strpos(body,$a$as e(uid,day,kind,meters,seconds,rpe,trainer,session27,low27,high27,source27)$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$as e(uid,day,kind,meters,seconds,rpe,trainer,session27,low27,high27,source27)$a$,$b$as e(uid,day,actual27,kind,meters,seconds,rpe,trainer,session27,low27,high27,source27)$b$);
 if strpos(body,$a$values(me,d,'unknown',m,$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$values(me,d,'unknown',m,$a$,$b$values(me,d,coalesce((payload->>'actual27')::date,d),'unknown',m,$b$);
 if strpos(body,$a$do update set rpe=excluded.rpe,trainer=$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$do update set rpe=excluded.rpe,trainer=$a$,$b$do update set actual27=excluded.actual27,rpe=excluded.rpe,trainer=$b$);
 if strpos(body,$a$end,day=d,kind=k,meters=m$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$end,day=d,kind=k,meters=m$a$,$b$end,actual27=case when source27 is not null then d end,day=case when source27 is null then d else day end,kind=k,meters=m$b$);
 if strpos(body,$a$to_jsonb(e)-'uid' order by day desc,id$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$to_jsonb(e)-'uid' order by day desc,id$a$,$b$(to_jsonb(e)-'uid')||jsonb_build_object('scheduled27',e.day,'day',coalesce(e.actual27,e.day)) order by coalesce(e.actual27,e.day) desc,id$b$);
 if strpos(body,$a$where e.uid=who and day between least(wk,$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$where e.uid=who and day between least(wk,$a$,$b$where e.uid=who and (day between wk and wk+6 or coalesce(e.actual27,e.day) between least(wk,$b$);
 if strpos(body,$a$interval '1 year')::date-1)) end,$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$interval '1 year')::date-1)) end,$a$,$b$interval '1 year')::date-1))) end,$b$);
 if strpos(body,$a$e.uid=s.uid and e.day between wk and wk+6$a$)=0 then raise exception 'unexpected runs definition'; end if;
 body:=replace(body,$a$e.uid=s.uid and e.day between wk and wk+6$a$,$b$e.uid=s.uid and coalesce(e.actual27,e.day) between wk and wk+6$b$);
 execute body;
end $patch$;
CREATE OR REPLACE FUNCTION public.ntac_watch_distance27(member_id uuid, workout_day date, distance_m integer, duration_s integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if (workout_day>(now() at time zone 'Asia/Seoul')::date and not exists(select from private.run_entries where uid=member_id and day=workout_day and actual27<=(now() at time zone 'Asia/Seoul')::date and rpe is not null)) or workout_day not between date '2027-01-04' and date '2027-05-16'
 or not exists(select from private.run_settings where uid=member_id)
 or not exists(select from private.incheon27 where uid=member_id and effective<=workout_day)
 or not exists(select from private.incheon27_weeks where monday=date_trunc('week',workout_day::timestamp)::date and active)
 then raise exception 'No active workout or consent';end if;
 perform pg_advisory_xact_lock(hashtextextended(member_id::text||workout_day::text,0));
 insert into private.run_entries as e(uid,day,kind,meters,seconds,source27)
 values(member_id,workout_day,'unknown',distance_m,duration_s,'watch')
 on conflict(uid,day) where source27 is not null do update set meters=excluded.meters,seconds=excluded.seconds,source27='watch'
 where e.source27 in ('plan','watch');
end $function$
;