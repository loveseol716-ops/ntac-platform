alter table private.incheon27_weeks add column prepared boolean not null default false,add column revision int not null default 0;
do $$begin
 if exists(select from private.incheon27) or exists(select from private.incheon27_weeks where cue<>'' or volume<>100 or effort<>0) then raise exception 'season changed';end if;
end$$;
update private.incheon27_weeks set active=false;
alter table private.incheon27_weeks alter column active set default false, add check(not active or prepared);
update private.incheon27_weeks set prepared=true, revision=1,cue='첫 주는 리듬 적응이 목표예요. 월·금은 대화 가능한 강도로, 화·목은 마지막 반복까지 같은 리듬으로 진행하세요. 마치면 거리·시간·체감 강도를 남겨 주세요.' where monday='2027-01-04';
create table private.season27_pending(like private.incheon27 including defaults including constraints,primary key(uid),foreign key(uid) references public.profiles(id) on delete cascade,submitted timestamptz not null default now());
alter table private.season27_pending enable row level security;
revoke all on private.season27_pending from public,anon,authenticated;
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
  if not exists(select from private.incheon27 where uid=me) and not exists(select from public.profiles where id=me and role='owner') then raise exception '참여 승인이 필요합니다.';end if;
  if today not between date '2027-01-04' and date '2027-05-16' then raise exception '시즌 참여 기간은 2027년 1월 4일~5월 16일입니다.'; end if;
  if opt.uid is null and (payload->>'consent') is distinct from 'true' then raise exception '러닝 기록 동의가 필요합니다.';end if;
  insert into private.run_settings(uid,share) values(me,false) on conflict do nothing;
  insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt)
  values(me,date_trunc('week',today::timestamp)::date,(payload->>'freq')::int,(payload->>'mins')::int,(payload->>'longest')::int,(payload->>'days')::int,(payload->>'experienced')::boolean,(payload->>'rpe_only')::boolean,(payload->>'tt')::int)
  on conflict(uid,effective) do update set freq=excluded.freq,mins=excluded.mins,longest=excluded.longest,days=excluded.days,experienced=excluded.experienced,rpe_only=excluded.rpe_only,tt=excluded.tt,c_ok=false;
 elsif a='season27_c' and staff and cansee and opt.uid is not null then
  update private.incheon27 set c_ok=(payload->>'approve')::boolean where uid=who and effective=(select max(effective) from private.incheon27 where uid=who and effective<=wk);
  if not found then raise exception '신청 내역이 없습니다.';end if;
 elsif a='settings' and who=me and payload->>'consent'='true' then
  insert into private.run_settings(uid,share,alias,board_at,coach_at)
  values(me,coalesce((payload->>'share')::boolean,false),nullif(btrim(payload->>'alias'),''),case when nullif(btrim(payload->>'alias'),'') is not null then now() end,case when (payload->>'share')::boolean then now() end)
  on conflict(uid) do update set share=excluded.share,alias=excluded.alias,board_at=excluded.board_at,coach_at=excluded.coach_at;
 elsif a='withdraw' and who=me then
  delete from private.season27_pending where uid=me;
  delete from private.run_settings where uid=me;
  delete from private.run_weeks where uid=me;
 elsif a='save' and who=me and opt.uid is not null then
  if d>today then raise exception '미래 기록은 입력할 수 없습니다.';end if;
  if tid is not null and not exists(select from public.run_trainer_records t where t.id=tid and t.user_id=me and (t.completed_at at time zone 'Asia/Seoul')::date=d) then raise exception '트레이너 완료 날짜를 확인해 주세요.';end if;
  if rid is null then
    insert into private.run_entries(uid,day,kind,meters,seconds,rpe,trainer,session27,work_pace27) values(me,d,k,m,(payload->>'seconds')::int,(payload->>'rpe')::int,tid,payload->>'session27',(payload->>'work_pace27')::int);
  else
    update private.run_entries set day=d,kind=k,meters=m,seconds=(payload->>'seconds')::int,rpe=(payload->>'rpe')::int,trainer=tid,session27=case when payload?'session27' then payload->>'session27' else session27 end,work_pace27=case when payload?'work_pace27' then (payload->>'work_pace27')::int else work_pace27 end where uid=me and id=rid;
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
 'weeks27',(select jsonb_agg(case when w.active then to_jsonb(w) else jsonb_build_object('monday',w.monday,'active',false) end order by monday) from private.incheon27_weeks w),
 'seasonEligible',exists(select from private.run_people p where p.id=who and (p.role='owner' or (p.ntac_enabled and exists(select from private.incheon27 where uid=who)))),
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
end $function$;
create function private.can_join27(u uuid) returns boolean language sql stable set search_path='' as $$
select exists(select from public.profiles p where p.id=u and p.deleted_at is null
 and not exists(select from private.ntac_withdrawal_requests where user_id=u)
 and not exists(select from private.ntac_privacy_preferences where user_id=u and health_decided_at is not null and health_consent is not true)
 and (exists(select from public.group_members where user_id=u and active) or exists(select from public.pt_members where profile_id=u and active) or p.ntac_enabled))
$$;
revoke all on function private.can_join27(uuid) from public,anon,authenticated;
create function public.season27_gate(payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Seoul')::date; wk date:=date_trunc('week',today)::date;
 a text:=coalesce(payload->>'action','read'); own boolean; u uuid:=(payload->>'uid')::uuid; w date:=(payload->>'monday')::date;
 pending private.season27_pending; eligible boolean;
begin
 select role='owner' into own from public.profiles where id=me and deleted_at is null;
 if not found then raise exception '로그인이 필요합니다.';end if;
 eligible:=private.can_join27(me) and not exists(select from private.incheon27 where uid=me);
 if a in ('desk','draft','publish','approve','reject') then
  if own is not true then raise exception '대표 계정에서 승인해 주세요.';end if;
  if a in ('draft','publish') then
   update private.incheon27_weeks set active=a='publish',revision=revision+1,
    volume=(payload->>'volume')::int,effort=(payload->>'effort')::int,cue=trim(payload->>'cue')
    where monday=w and prepared and not active and revision=(payload->>'revision')::int;
   if not found then raise exception '최신 초안을 다시 확인해 주세요.';end if;
  elsif a in ('approve','reject') then
   delete from private.season27_pending where uid=u and submitted=(payload->>'submitted')::timestamptz returning * into pending;
   if not found then raise exception '신청 목록을 새로고침해 주세요.';end if;
   if a='approve' then
    if not private.can_join27(u) or today not between date '2027-01-04' and date '2027-05-16' then raise exception '회원 자격 또는 시즌 기간을 확인해 주세요.';end if;
    update public.profiles set ntac_enabled=true,coach_care=true,membership='NTAC ATHLETE' where id=u and deleted_at is null;
    insert into private.run_settings(uid,share) values(u,false) on conflict do nothing;
    insert into private.incheon27(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt)
     values(u,wk,pending.freq,pending.mins,pending.longest,pending.days,pending.experienced,pending.rpe_only,pending.tt);
   end if;
  end if;
  return jsonb_build_object('today',today,'weeks27',(select jsonb_agg(t order by monday) from private.incheon27_weeks t),
   'queue',(select jsonb_agg(jsonb_build_object('uid',s.uid,'submitted',s.submitted,'name',p.full_name,'freq',s.freq) order by s.submitted) from private.season27_pending s join public.profiles p on p.id=s.uid where p.deleted_at is null));
 end if;
 if a='cancel' then delete from private.season27_pending where uid=me;
 elsif a='apply' then
  if not eligible or today not between date '2027-01-04' and date '2027-05-16' or payload->>'consent' is distinct from 'true' then raise exception '신청 기간과 회원 자격, 동의를 확인해 주세요.';end if;
  insert into private.season27_pending(uid,effective,freq,mins,longest,days,experienced,rpe_only,tt)
   values(me,wk,(payload->>'freq')::int,(payload->>'mins')::int,(payload->>'longest')::int,(payload->>'days')::int,(payload->>'experienced')::boolean,(payload->>'rpe_only')::boolean,(payload->>'tt')::int);
 elsif a<>'read' then raise exception '잘못된 요청입니다.';end if;
 return jsonb_build_object('today',today,'seasonEligible',eligible,'pending',exists(select from private.season27_pending where uid=me),
 'weeks27',(select jsonb_agg(case when active then to_jsonb(t) else jsonb_build_object('monday',monday,'active',false) end order by monday) from private.incheon27_weeks t));
end$$;
revoke all on function public.season27_gate(jsonb) from public,anon;
grant execute on function public.season27_gate(jsonb) to authenticated;