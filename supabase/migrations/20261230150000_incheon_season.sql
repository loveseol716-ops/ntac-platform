do $$begin if md5((select prosrc from pg_proc where oid='public.ntac_runs(jsonb)'::regprocedure)) <> '5fc61b72312d8977a8ede226c830bf27' then raise exception 'ntac_runs changed'; end if; end$$;
create table private.incheon27 (
 uid uuid references private.run_settings(uid) on delete cascade,
 effective date check(effective between '2027-01-04' and '2027-05-10' and extract(isodow from effective)=1),
 freq int not null check(freq between 2 and 4),
 mins int not null check(mins between 0 and 2000),
 longest int not null check(longest between 0 and 1000),
 days int not null check(days between 0 and 28),
 experienced boolean not null, rpe_only boolean not null, tt int,
 c_ok boolean not null default false,
 primary key(uid,effective),
 check((rpe_only and tt is null) or (not rpe_only and tt is not null and tt between 1000 and 13000)),
 check((days=0 and mins=0 and longest=0) or (days>0 and mins>0 and longest>0 and longest<=4*mins+2 and 4*mins<=longest*days+2))
);
create table private.incheon27_weeks(
 monday date primary key, active boolean not null default true,
 volume int not null default 100 check(volume between 50 and 110),
 effort int not null default 0 check(effort between -2 and 0),
 cue text not null default '' check(length(cue)<=180)
);
insert into private.incheon27_weeks(monday) select date '2027-01-04'+7*i from generate_series(0,18) i;
alter table private.incheon27 enable row level security;
alter table private.incheon27_weeks enable row level security;
revoke all on private.incheon27,private.incheon27_weeks from public,anon,authenticated;
create function private.incheon27_goal(member uuid, mon date) returns int language sql stable set search_path='' as $$
 select case when mon=date '2027-05-10' then 1 else s.freq end
 from private.incheon27 s join private.incheon27_weeks w on w.monday=mon and w.active
 where s.uid=member and s.effective<=mon order by s.effective desc limit 1
$$;
revoke all on function private.incheon27_goal(uuid,date) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.ntac_runs(payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); who uuid:=coalesce((payload->>'who')::uuid,me);
 today date:=(now() at time zone 'Asia/Seoul')::date; d date:=coalesce((payload->>'day')::date,today);
 wk date:=date_trunc('week',d::timestamp)::date; a text:=coalesce(payload->>'action','read');
 boss boolean; staff boolean; cansee boolean; opt private.run_settings; 
 rid uuid:=(payload->>'id')::uuid; tid uuid:=(payload->>'trainer')::uuid;
 m int:=(payload->>'meters')::int; n int:=(payload->>'runs')::int; k text:=payload->>'kind';
begin
 select role in ('admin','owner'),role in ('admin','owner','coach') into boss,staff from private.run_people where id=me;
 if not found or d<date '2020-01-01' or d>today+366 then raise exception '러닝 이용 권한과 날짜를 확인해 주세요.';end if;
 if not exists(select from private.run_people p where p.id=who and (who=me or (p.ntac_enabled and staff and (boss or p.assigned_coach_id=me)))) then raise exception '접근할 수 없습니다.';end if;
 select * into opt from private.run_settings where uid=who;
 cansee:=who=me or coalesce(opt.share,false) and exists(select from private.run_people p where p.id=who and (p.assigned_coach_id=me or (boss and p.assigned_coach_id is null)));
 if a='season27' and who=me and exists(select from private.run_people where id=me and (ntac_enabled or boss)) then
  if today not between date '2027-01-04' and date '2027-05-16' then raise exception '시즌 참여 기간은 2027년 1월 4일~5월 16일입니다.'; end if;
  if opt.uid is null and (payload->>'consent') is distinct from 'true' then raise exception '러닝 기록 동의가 필요합니다.';end if;
  if payload->>'rpe_only'='false' and payload->>'tt' is null then raise exception '30분 TT 거리를 입력해 주세요.';end if;
  insert into private.run_settings(uid,share) values(me,false) on conflict do nothing;
  insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt)
  values(me,date_trunc('week',today::timestamp)::date,(payload->>'freq')::int,(payload->>'mins')::int,(payload->>'longest')::int,(payload->>'days')::int,(payload->>'experienced')::boolean,(payload->>'rpe_only')::boolean,(payload->>'tt')::int)
  on conflict(uid,effective) do update set freq=excluded.freq,mins=excluded.mins,longest=excluded.longest,days=excluded.days,experienced=excluded.experienced,rpe_only=excluded.rpe_only,tt=excluded.tt,c_ok=false;
 elsif a='season27_week' and boss and who=me then
  update private.incheon27_weeks set active=(payload->>'active')::boolean, volume=(payload->>'volume')::int, effort=(payload->>'effort')::int,cue=trim(payload->>'cue') where monday=wk;
  if not found then raise exception '시즌 주차를 선택해 주세요.';end if;
 elsif a='season27_c' and staff and cansee and opt.uid is not null then
  update private.incheon27 set c_ok=(payload->>'approve')::boolean where uid=who and effective=(select max(effective) from private.incheon27 where uid=who and effective<=wk);
  if not found then raise exception '신청 내역이 없습니다.';end if;
 elsif a='settings' and who=me and payload->>'consent'='true' then
  insert into private.run_settings(uid,share,alias,board_at,coach_at)
  values(me,coalesce((payload->>'share')::boolean,false),nullif(btrim(payload->>'alias'),''),case when nullif(btrim(payload->>'alias'),'') is not null then now() end,case when (payload->>'share')::boolean then now() end)
  on conflict(uid) do update set share=excluded.share,alias=excluded.alias,board_at=excluded.board_at,coach_at=excluded.coach_at;
 elsif a='withdraw' and who=me then
  delete from private.run_settings where uid=me;
  delete from private.run_weeks where uid=me;
 elsif a='save' and who=me and opt.uid is not null then
  if d>today then raise exception '미래 기록은 입력할 수 없습니다.';end if;
  if tid is not null and not exists(select from public.run_trainer_records t where t.id=tid and t.user_id=me and (t.completed_at at time zone 'Asia/Seoul')::date=d) then raise exception '트레이너 완료 날짜를 확인해 주세요.';end if;
  if rid is null then
    insert into private.run_entries(uid,day,kind,meters,seconds,rpe,trainer) values(me,d,k,m,(payload->>'seconds')::int,(payload->>'rpe')::int,tid);
  else
    update private.run_entries set day=d,kind=k,meters=m,seconds=(payload->>'seconds')::int,rpe=(payload->>'rpe')::int,trainer=tid where uid=me and id=rid;
    if not found then raise exception '수정할 기록이 없습니다.';end if;
  end if;
 elsif a='delete' and who=me then
  delete from private.run_entries where uid=me and id=rid;
  if not found then raise exception '삭제할 기록이 없습니다.';end if;
 elsif a='goal' and staff then
  if m+n<=0 then raise exception '목표 거리나 횟수를 입력해 주세요.';end if;
  insert into private.run_weeks(uid,monday,meters,runs,task) values(who,wk,m,n,btrim(payload->>'task'))
  on conflict(uid,monday) do update set meters=excluded.meters,runs=excluded.runs,task=excluded.task;
 elsif a='note' and staff and cansee and opt.uid is not null then
  insert into private.run_weeks(uid,monday,meters,runs,feedback) values(who,wk,0,0,btrim(payload->>'feedback'))
  on conflict(uid,monday) do update set feedback=excluded.feedback;
 elsif a<>'read' or a is null then raise exception '공유 설정과 이용 권한을 확인해 주세요.';
 end if;
 select * into opt from private.run_settings where uid=who;
 return jsonb_build_object(
 'season27',case when cansee then (select jsonb_agg(to_jsonb(s)-'uid' order by effective) from private.incheon27 s where uid=who) end,
 'weeks27',(select jsonb_agg(w order by monday) from private.incheon27_weeks w),
 'seasonEligible',exists(select from private.run_people p where p.id=who and (p.ntac_enabled or p.role in ('owner','admin'))),
 'race27',case when who=me then (select race_day from public.ntac_personal_race where uid=me and race_day between '2027-05-13' and '2027-05-16') end,
 'tt27',case when who=me then (select average_pace_seconds from public.running_profiles where user_id=me and test_type='30_min_tt') end,
 'today',today,'week',wk,'staff',staff,'visible',cansee,
 'consent',opt.uid is not null,'share',opt.share,'alias',case when me=who then opt.alias end,
 'people',case when staff then (select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'shared',coalesce(s.share,false) and (p.assigned_coach_id=me or (boss and p.assigned_coach_id is null))) order by p.full_name)
 from private.run_people p left join private.run_settings s on p.id=s.uid where p.ntac_enabled and p.id<>me and (boss or p.assigned_coach_id=me)) end,
 'goal',(select to_jsonb(w)-'uid'-'feedback'||jsonb_build_object('feedback',case when cansee then w.feedback end) from private.run_weeks w where uid=who and monday=wk),
 'entries',case when cansee then (select jsonb_agg(to_jsonb(e)-'uid' order by day desc,id) from private.run_entries e where e.uid=who and day between least(wk,date_trunc('year',d::timestamp)::date-366) and greatest(wk+6,(date_trunc('year',d::timestamp)+interval '1 year')::date-1)) end,
 'trainer',case when me=who and opt.uid is not null then (select jsonb_agg(t) from (select id,program_name,(completed_at at time zone 'Asia/Seoul')::date as day,actual_rpe from public.run_trainer_records r where r.user_id=me and completed_at is not null and not exists(select from private.run_entries e where e.trainer=r.id) order by completed_at desc limit 40)t) end,
 'board',case when me=who and opt.alias is not null then (select jsonb_agg(b) from (
 select s.alias,coalesce(sum(e.meters),0) as meters,case when w.meters+w.runs>0 then floor(100*least(1,coalesce(sum(e.meters),0)::numeric/nullif(w.meters,0),count(e.id)::numeric/nullif(w.runs,0))) end as percent
 from private.run_settings s join private.run_people p on p.id=s.uid
 left join private.run_entries e on e.uid=s.uid and e.day between wk and wk+6
 left join lateral (select coalesce(z.meters,0) meters,case when coalesce(z.meters+z.runs,0)>0 then z.runs else coalesce(private.incheon27_goal(s.uid,wk),0) end runs from (select 1) q left join private.run_weeks z on z.uid=s.uid and z.monday=wk) w on true
 where s.alias is not null group by s.alias,w.meters,w.runs)b) end);
exception when unique_violation then raise exception '이미 등록된 별명 또는 러닝 기록입니다.';
end $function$
;