-- Require an explicit TT or a completed experience survey for every new prescription.
-- Keep all existing approvals and settings; request confirmation only for the
-- previously unverified, all-zero, non-RPE profiles with no 30-minute TT.
alter table private.season27_pending
  add column setup_method text check (setup_method in ('tt','survey')),
  add column setup_confirmed_at timestamptz;
alter table private.incheon27
  add column setup_method text check (setup_method in ('tt','survey')),
  add column setup_confirmed_at timestamptz,
  add column setup_review_required boolean not null default false,
  add column setup_review_original jsonb;

with settings as (
  select i.*, row_number() over (partition by i.uid order by i.effective desc) as newest,
    row_number() over (partition by i.uid order by i.effective) as oldest
  from private.incheon27 i
  join public.profiles p on p.id=i.uid
  where p.role<>'owner' and p.deleted_at is null and p.ntac_enabled and private.can_join27(i.uid)
    and not exists(select 1 from private.season27_pending q where q.uid=i.uid)
    and not exists(select 1 from public.running_profiles r where r.user_id=i.uid and r.test_type='30_min_tt' and r.average_pace_seconds is not null)
), candidates as (
  select latest.uid,latest.effective from settings latest
  join settings first on first.uid=latest.uid and first.oldest=1
  where latest.newest=1 and latest.tt is null and not latest.rpe_only and latest.days=0 and latest.mins=0 and latest.longest=0
    and first.tt is null and not first.rpe_only and first.days=0 and first.mins=0 and first.longest=0
)
update private.incheon27 i
set setup_review_required=true,setup_review_original=to_jsonb(i)-'uid'-'setup_review_original'-'setup_review_required'
from candidates c where i.uid=c.uid and i.effective=c.effective;

create function private.check_season27_setup(p jsonb,u uuid)
returns void language plpgsql stable set search_path='' as $$
declare
 method text:=p->>'setup_method'; src text:=p->>'survey_source'; answers jsonb:=p->'survey_answers';
 n int; d int; v int; m int; c int; t int; actual_blocks int;
 tt int; rpe boolean;
 current_day date:=(now() at time zone 'Asia/Seoul')::date;
begin
 if method is null or method not in ('tt','survey') or jsonb_typeof(p->'freq') is distinct from 'number'
    or jsonb_typeof(p->'rpe_only') is distinct from 'boolean' or jsonb_typeof(p->'experienced') is distinct from 'boolean' then
  raise exception 'TT 입력 또는 러닝 설문을 완료해 주세요. 앱을 새로고침한 뒤 다시 시도해 주세요.';
 end if;
 n:=(p->>'freq')::int; tt:=(p->>'tt')::int; rpe:=(p->>'rpe_only')::boolean;
 if n not in (2,3,4) or (tt is not null and (tt not between 1000 and 13000 or rpe)) then
  raise exception '주간 횟수와 TT 기록을 확인해 주세요.';
 end if;
 if method='tt' then
  if tt is null or rpe or (p->>'days')::int is distinct from 0 or (p->>'mins')::int is distinct from 0 or (p->>'longest')::int is distinct from 0 then
   raise exception '유효한 30분 TT 평균 페이스를 입력해 주세요.';
  end if;
  return;
 end if;
 if jsonb_typeof(answers) is distinct from 'object' or jsonb_typeof(answers->'continuous') is distinct from 'number' then
  raise exception '러닝 경험 설문을 끝까지 완료해 주세요.';
 end if;
 c:=(answers->>'continuous')::int;
 if c not in (5,20,35,50,60) or rpe is distinct from (c<30) then
  raise exception '연속 러닝 시간 답변을 확인해 주세요.';
 end if;
 if src='history' then
  -- Recompute auto-filled answers from the caller's existing activity records.
  select count(distinct coalesce(e.actual27,e.day)),count(distinct ((coalesce(e.actual27,e.day)-(current_day-28))/7)),
    round(coalesce(sum(e.seconds),0)::numeric/240)::int,round(coalesce(max(e.seconds),0)::numeric/60)::int
  into d,actual_blocks,v,m from private.run_entries e
  where e.uid=u and coalesce(e.actual27,e.day)>=current_day-28 and coalesce(e.actual27,e.day)<current_day and e.seconds>0;
  if d<8 or actual_blocks<3 or v<1 or v>2000 or m>1000 or m*d+2<4*v then
   raise exception '최근 러닝 기록이 충분하지 않습니다. 러닝 설문에 직접 답해 주세요.';
  end if;
 elsif src='manual' then
  if jsonb_typeof(answers->'days') is distinct from 'number' then raise exception '최근 러닝 횟수를 선택해 주세요.';end if;
  d:=(answers->>'days')::int;
  if d not in (0,4,8,12,16) then raise exception '최근 러닝 횟수를 확인해 주세요.';end if;
  if d=0 then v:=0;m:=0;
  else
   if jsonb_typeof(answers->'time') is distinct from 'number' then raise exception '평소 러닝 시간을 선택해 주세요.';end if;
   t:=(answers->>'time')::int;
   if t not in (5,20,35,50,65) then raise exception '평소 러닝 시간 답변을 확인해 주세요.';end if;
   m:=greatest(t,c);v:=round((t*(d-1)+m)::numeric/4)::int;
  end if;
 else raise exception '러닝 설문을 완료해 주세요.';
 end if;
 if (p->>'days')::int is distinct from d or (p->>'mins')::int is distinct from v or (p->>'longest')::int is distinct from m then
  raise exception '러닝 설문 답변과 초기 설정이 일치하지 않습니다. 다시 확인해 주세요.';
 end if;
end $$;
revoke all on function private.check_season27_setup(jsonb,uuid) from public,anon,authenticated;

-- Patch the current live RPC definitions without replacing unrelated running,
-- approval, record-completion or watch logic. Fail closed if anchors changed.
do $$
declare s text:=pg_get_functiondef('public.season27_gate(jsonb)'::regprocedure);
 r text:=pg_get_functiondef('public.ntac_runs(jsonb)'::regprocedure);
begin
 if strpos(s,$a$insert into private.season27_pending(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level)$a$)=0
 or strpos(s,$a$values(u,wk,pending.freq,pending.mins,pending.longest,pending.days,pending.experienced,pending.rpe_only,pending.tt,pending.selected_level);$a$)=0
 or strpos(r,$a$insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level)$a$)=0
 or strpos(r,$a$selected_level=excluded.selected_level,c_ok=false;$a$)=0
 or strpos(r,$a$and not (today between date '2026-12-31' and date '2027-01-03' and exists(select from private.run_people where id=me and role='owner' and ntac_enabled))$a$)=0
 then raise exception 'season setup RPC definition changed';end if;
 s:=replace(s,$a$insert into private.season27_pending(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level)$a$,
 $b$perform private.check_season27_setup(payload,me);
  insert into private.season27_pending(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level,setup_method,setup_confirmed_at)$b$);
 s:=replace(s,$a$(payload->>'selected_level')::smallint);$a$,$b$(payload->>'selected_level')::smallint,payload->>'setup_method',now());$b$);
 s:=replace(s,$a$insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level)$a$,
 $b$if pending.setup_confirmed_at is null then raise exception '초기 설정 확인이 필요한 신청입니다. 신청자에게 TT 또는 설문을 다시 완료하도록 안내해 주세요.';end if;
    insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level,setup_method,setup_confirmed_at)$b$);
 s:=replace(s,$a$values(u,wk,pending.freq,pending.mins,pending.longest,pending.days,pending.experienced,pending.rpe_only,pending.tt,pending.selected_level);$a$,
 $b$values(u,wk,pending.freq,pending.mins,pending.longest,pending.days,pending.experienced,pending.rpe_only,pending.tt,pending.selected_level,pending.setup_method,pending.setup_confirmed_at);$b$);
 if strpos(s,$a$'approved',exists(select from public.profiles p where p.id=me$a$)=0 then raise exception 'season setup member response changed';end if;
 s:=replace(s,$a$'approved',exists(select from public.profiles p where p.id=me$a$,
 $b$'tt27',(select average_pace_seconds from public.running_profiles where user_id=me and test_type='30_min_tt'),
 'approved',exists(select from public.profiles p where p.id=me$b$);
 r:=replace(r,$a$and not (today between date '2026-12-31' and date '2027-01-03' and exists(select from private.run_people where id=me and role='owner' and ntac_enabled))$a$,
 $b$and not (today between date '2026-12-31' and date '2027-01-03' and (exists(select from private.run_people where id=me and role='owner' and ntac_enabled) or exists(select from private.incheon27 where uid=me and setup_review_required)))$b$);
 r:=replace(r,$a$insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level)$a$,
 $b$perform private.check_season27_setup(payload,me);
  insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt,selected_level,setup_method,setup_confirmed_at)$b$);
 r:=replace(r,$a$(payload->>'selected_level')::smallint)
  on conflict(uid,effective)$a$,$b$(payload->>'selected_level')::smallint,payload->>'setup_method',now())
  on conflict(uid,effective)$b$);
 r:=replace(r,$a$selected_level=excluded.selected_level,c_ok=false;$a$,
 $b$selected_level=excluded.selected_level,c_ok=false,setup_method=excluded.setup_method,setup_confirmed_at=excluded.setup_confirmed_at,setup_review_required=false;
  update private.incheon27 set setup_review_required=false where uid=me and setup_review_required;$b$);
 if strpos(s,$a$payload->>'setup_method',now());$a$)=0
 or strpos(s,$a$pending.setup_method,pending.setup_confirmed_at);$a$)=0
 or strpos(r,$a$payload->>'setup_method',now())$a$)=0
 then raise exception 'season setup RPC insert anchor changed';end if;
 execute s; execute r;
end $$;
