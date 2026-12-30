create table private.run_settings(
 uid uuid primary key references public.profiles on delete cascade,
 consent_at timestamptz not null default now(), share boolean not null default false,
 alias text unique check(alias ~ '^[가-힣a-zA-Z0-9_]{2,12}$'), board_at timestamptz, coach_at timestamptz);
create table private.run_entries(
 id uuid primary key default gen_random_uuid(), uid uuid not null references private.run_settings on delete cascade,
 day date not null, kind text not null check(kind in ('out','in','unknown')), meters integer not null check(meters between 1 and 500000),
 seconds integer not null check(seconds between 1 and 86400), rpe int check(rpe between 1 and 10),
 trainer uuid unique references public.run_trainer_records on delete set null, unique(uid,day,meters,seconds,kind));
create table private.run_weeks(
 uid uuid references public.profiles on delete cascade, monday date not null, meters integer not null check(meters between 0 and 500000),
 runs integer not null check(runs between 0 and 50), task text not null default '' check(length(task)<=200),
 feedback text not null default '' check(length(feedback)<=600), primary key(uid,monday));
alter table private.run_settings enable row level security;
alter table private.run_entries enable row level security;
alter table private.run_weeks enable row level security;
revoke all on private.run_entries,private.run_weeks,private.run_settings from public,anon,authenticated;
create view private.run_people as
 select p.id,p.full_name,p.role,p.assigned_coach_id,p.ntac_enabled
 from public.profiles p left join private.ntac_privacy_preferences h on h.user_id=p.id
 where p.deleted_at is null and (p.ntac_enabled or p.role in ('admin','owner','coach'))
 and not exists(select from private.ntac_withdrawal_requests w where w.user_id=p.id)
 and (h.health_decided_at is null or h.health_consent is true);
revoke all on private.run_people from public,anon,authenticated;
create function public.ntac_runs(payload jsonb default '{}'::jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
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
 if a='settings' and who=me and payload->>'consent'='true' then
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
 return jsonb_build_object('today',today,'week',wk,'staff',staff,'visible',cansee,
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
 left join private.run_weeks w on w.uid=s.uid and w.monday=wk
 where s.alias is not null group by s.alias,w.meters,w.runs)b) end);
exception when unique_violation then raise exception '이미 등록된 별명 또는 러닝 기록입니다.';
end $$;
revoke all on function public.ntac_runs(jsonb) from public,anon;
grant execute on function public.ntac_runs(jsonb) to authenticated;