-- Season 01, clean and jerk only. Ratios are coach programming choices, not %1RM.
do $$
declare n int;
begin
 with config(ws,mode,pct,lo,hi) as (values
 (date '2027-01-04','work',100,6,7),(date '2027-01-11','work',105,7,7),
 (date '2027-01-18','work',90,7,7),(date '2027-01-25','deload',60,5,5),
 (date '2027-02-01','work',110,7,8),(date '2027-02-08','test',null,null,null))
 update private.nolto_s1 w set items=(select jsonb_agg(case when x->>'class_type_id'='bomb_strength'
 then x||jsonb_build_object('complex_load',jsonb_build_object('mode',k.mode,'pct',k.pct,'lo',k.lo,'hi',k.hi)) else x end order by i)
 from jsonb_array_elements(w.items) with ordinality a(x,i)),rev=rev+1
 from config k where w.ws=k.ws and w.approved is null and exists(select from jsonb_array_elements(w.items)x
 where x->>'class_type_id'='bomb_strength' and x#>>'{movements,0,exercise_id}'='clean_jerk');
 get diagnostics n=row_count;
 if n<>6 then raise exception 'Review the six weeks before applying the complex rules';end if;
end $$;

create or replace function private.nolto_complex_target(cid uuid,uid uuid,level text,m jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare cfg jsonb; prior record; adjusted numeric; target numeric; src text:='coach_required'; c public.group_classes;
begin
 select * into c from public.group_classes where id=cid;
 cfg:=private.nolto_plan(cid)->'complex_load';
 if cfg->>'mode' in ('work','deload') then
  select l.weight,l.rpe,old.cfg into prior
  from public.group_last_sets l
  join public.group_participants p on p.id=l.participant_id and p.user_id=l.user_id and p.class_id=l.class_id
  join public.group_classes pc on pc.id=l.class_id
  cross join lateral (select private.nolto_plan(pc.id)->'complex_load' as cfg) old
  where l.user_id=uid and pc.starts_at<c.starts_at and pc.class_type_id='bomb_strength'
   and pc.week_id<>c.week_id and p.status='completed' and p.difficulty=level
   and l.exercise_id='clean_jerk' and l.movement_id=pc.movements#>>'{0,id}'
   and old.cfg->>'mode'='work' and l.weight>0 and l.rpe between 1 and 10
   and coalesce(p.results->l.movement_id->>'dnf','false')<>'true'
  order by pc.starts_at desc,l.updated_at desc limit 1;
  if found then
   adjusted:=prior.weight+case
    when prior.rpe>=(prior.cfg->>'hi')::numeric+2 then -5
    when prior.rpe>(prior.cfg->>'hi')::numeric then -2.5
    when prior.rpe<(prior.cfg->>'lo')::numeric then 2.5 else 0 end;
   -- Normalize from the member's actual week. Retain the existing 5% increase ceiling.
   target:=least(prior.weight*1.05,round(adjusted*(cfg->>'pct')::numeric/(prior.cfg->>'pct')::numeric/2.5)*2.5);
   if target>=7.5 then src:='complex_training';else target:=null;end if;
  end if;
 end if;
 return jsonb_build_object('weight',target,'source',src,'program_version',c.program_version,'created_at',now(),
 'sets',(select jsonb_agg(s||jsonb_build_object('weight',target,'source',src) order by i) from jsonb_array_elements(m->'sets') with ordinality a(s,i)));
end $$;
revoke all on function private.nolto_complex_target(uuid,uuid,text,jsonb) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.nolto_season(action text DEFAULT 'list'::text, d date DEFAULT NULL::date, version integer DEFAULT NULL::integer, edits jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w private.nolto_s1; r jsonb; p jsonb; idx int; updated jsonb; entry jsonb; y boolean:=auth.uid() in ('f13eb78f-6946-450c-9020-182f5fd83aaf'::uuid,'5c0737d3-f196-4cb2-ab3b-86e78c7835e9'::uuid);
begin
 if auth.uid() is null or not coalesce(public.is_ntac_admin(),false) then raise exception '관리자 전용입니다.';end if;
 if action='list' then
 return jsonb_build_object('canApprove',y,'weeks',(select jsonb_agg(jsonb_build_object('ws',ws,'rev',rev,'queued',queued,'approved',approved,'items',items) order by ws) from private.nolto_s1));
 end if;
 select * into w from private.nolto_s1 where ws=d for update;
 if not found or w.rev is distinct from version or w.approved is not null then raise exception '승인되었거나 수정된 주차입니다. 새로고침해 주세요.';end if;
 if action='edit' then
 if jsonb_array_length(edits) is distinct from 4 then raise exception '4개 수업을 확인하세요.';end if;
 updated:=w.items;
 for idx in 0..3 loop
 
 entry:=edits->idx;
 if entry ? 'complex_pct' then
   if (w.items->idx)#>>'{complex_load,mode}' is null or (w.items->idx)#>>'{complex_load,mode}' not in ('work','deload')
    or entry->'reviewed' is distinct from 'true'::jsonb or jsonb_typeof(entry->'complex_pct') is distinct from 'number'
    or (entry->>'complex_pct')::numeric not between 1 and 150 then raise exception '훈련 중량 비율과 TV 기준을 확인하세요.';end if;
   updated:=jsonb_set(updated,array[idx::text,'complex_load','pct'],entry->'complex_pct');
 end if;
 -- nolto_tv_review
 if entry->>'description' is distinct from (w.items->idx->>'description') or entry ?| array['scales','at','movements'] then
   declare old_item jsonb:=updated->idx; sc jsonb:=entry->'scales'; a jsonb:=entry->'at'; m jsonb:=entry#>'{movements,0}'; old_m jsonb:=old_item#>'{movements,0}';
   begin
    if entry->'reviewed' is distinct from 'true'::jsonb then raise exception '새로고침 후 TV 기준을 확인해 주세요.';end if;
    if jsonb_typeof(sc) is distinct from 'array' or jsonb_array_length(sc)>24 or exists(
      select from jsonb_array_elements(sc)s where coalesce(s->>'block','') not in ('A','B','C') or coalesce(s->>'kind','') not in ('s','g')
      or jsonb_typeof(s->'label') is distinct from 'string' or length(trim(s->>'label')) not between 1 and 24
      or jsonb_typeof(s->'v') is distinct from 'array' or jsonb_array_length(s->'v')<>3
      or exists(select from jsonb_array_elements(s->'v')v where jsonb_typeof(v)<>'string' or length(trim(v#>>'{}')) not between 1 and 32)
    ) then raise exception 'TV 항목과 L1~L3 값을 확인해 주세요.';end if;
    if jsonb_typeof(a) is distinct from 'array' or jsonb_array_length(a)<>3 or exists(select from jsonb_array_elements(a)t where jsonb_typeof(t)<>'number' or (t::text)::numeric not between 0 and 60)
    or (a->>0)::numeric>(a->>1)::numeric or (a->>1)::numeric>(a->>2)::numeric then raise exception 'A, B, C 시작 분을 확인해 주세요.';end if;
    if entry->'movements' is distinct from old_item->'movements' then
      if old_m->>'training_type' is distinct from 'strength' or jsonb_array_length(entry->'movements') is distinct from 1
      or (m-array['label','exercise_id','sets','target_reps','load_basis','record_use']) is distinct from (old_m-array['label','exercise_id','sets','target_reps','load_basis','record_use'])
      or m->>'load_basis' is distinct from (case when m->>'exercise_id' in ('double_db_bp','double_kb_dl') then 'each' else 'total' end)
      or m->>'target_reps' is distinct from m#>>'{sets,0,reps}' or length(trim(coalesce(m->>'label',''))) not between 1 and 48 then raise exception '메인 종목과 세트를 확인해 주세요.';end if;
      if old_item ? 'complex_load' and m->>'exercise_id'='clean_jerk' and (m->>'record_use') is distinct from (case when old_item#>>'{complex_load,mode}'='test' then 'strength_estimate' else 'log_only' end) then raise exception '콤플렉스와 1RM 테스트의 기록 방식을 확인하세요.';end if;
      perform private.group_validate_movements(entry->'movements');
    end if;
    updated:=jsonb_set(updated,array[idx::text],old_item||jsonb_build_object('scales',sc,'at',a,'movements',entry->'movements'));
   end;
 end if;

 if entry->>'description' ~ '[가-힣ㄱ-ㅎㅏ-ㅣ]' or entry->>'description' !~ '^ATHLETE  /  W' or entry->>'description' ~* '\m(L[123]|LV[.]?[123]|scaled|scaling|beginner|intermediate)\M' then raise exception '공개 WOD는 영어 ATHLETE 형식으로 작성하세요. 레벨별 안내는 코치 메모에 입력하세요.';end if;
 if length(trim(coalesce(entry->>'description',''))) not between 10 and 8000 or length(trim(coalesce(entry->>'ops',''))) not between 1 and 3000 then raise exception '본문과 운영법을 확인하세요.';end if;
 updated:=jsonb_set(updated,array[idx::text],updated->idx||jsonb_build_object('description',entry->>'description','ops',entry->>'ops'));
 end loop;
 update private.nolto_s1 set items=updated,rev=rev+1 where ws=d;
 return jsonb_build_object('saved',true);
 end if;
 if action is distinct from 'approve' or y is not true then raise exception '설관장님 또는 윤관장님 계정에서만 최종 승인할 수 있습니다.';end if;
 if w.queued is null or now()<((d-2)+time '09:00') at time zone 'Asia/Seoul' then raise exception '직전 토요일 09시부터 승인 가능합니다.';end if;
 if now()>=((d+time '00:00') at time zone 'Asia/Seoul') then raise exception '해당 주가 시작되어 자동 일괄 공개를 중단했습니다.';end if;
 if exists(select 1 from public.group_weeks where week_start=d and status<>'archived') then raise exception '같은 날짜의 기존 주간안이 있습니다. 충돌을 먼저 확인하세요.';end if;
 p:=private.nolto_payload(d,w.items);
 r:=public.group_save_week(p);
 if (r->>'conflicts')::int<>0 or (r->>'created')::int<4 or (select count(distinct class_type_id) from public.group_classes where week_id=(r->>'id')::uuid)<>4 then raise exception '시간표 충돌로 전체 공개를 취소했습니다.';end if;
 update private.nolto_s1 set approved=now(),approver=auth.uid(),week_id=(r->>'id')::uuid,rev=rev+1 where ws=d;
 return r;
end$function$
;
CREATE OR REPLACE FUNCTION private.group_recommend_before_equipment(cid uuid, uid uuid, level text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare answer jsonb; c public.group_classes; m jsonb; s jsonb; latest record; recsets jsonb; w numeric; effective numeric; rm numeric; old_time timestamptz;
begin
 answer:=private.group_recommend_full_sets(cid,uid,level);
 select * into c from public.group_classes where id=cid;
 for m in select value from jsonb_array_elements(c.movements) loop
  if m->>'training_type' is distinct from 'strength' or m->>'unit' is distinct from 'kg' or m->>'load_basis' is distinct from 'total' then continue; end if;
  if c.class_type_id='bomb_strength' and m->>'exercise_id'='clean_jerk' and exists(
    select from private.nolto_s1 w where w.week_id=c.week_id and w.ws<='2027-02-08') then
    answer:=answer||jsonb_build_object(m->>'id',private.nolto_complex_target(cid,uid,level,m));
    continue;
  end if;
  select l.*,pc.starts_at into latest from public.group_last_sets l join public.group_classes pc on pc.id=l.class_id join public.group_participants p on p.id=l.participant_id
   where l.user_id=uid
   and not (l.exercise_id='clean_jerk' and pc.class_type_id='bomb_strength' and exists(select from private.nolto_s1 sw where sw.week_id=pc.week_id and sw.ws<'2027-02-08'))
   and not exists(select from public.group_strength_maxes b where b.user_id=l.user_id and b.exercise_id=l.exercise_id and b.unit='kg' and b.load_basis='total'
    and b.reason='member_1rm' and b.updated_at>=coalesce(p.completed_at,pc.starts_at)
    and b.measured_on between (least(c.starts_at,now()) at time zone 'Asia/Seoul')::date-180 and (least(c.starts_at,now()) at time zone 'Asia/Seoul')::date)
   and l.exercise_id=m->>'exercise_id' and l.class_id<>cid and p.status='completed' and pc.status<>'cancelled'
    and pc.starts_at<c.starts_at and l.updated_at<=now() and pc.starts_at>c.starts_at-interval '90 days'
    and l.reps+10-l.rpe<=15
   order by pc.starts_at desc,l.updated_at desc limit 1;
  if latest.participant_id is null then continue; end if;
  select pc.starts_at into old_time from public.group_participants p join public.group_classes pc on pc.id=p.class_id
   where p.id::text=coalesce(answer->(m->>'id')->>'source_id',answer->(m->>'id')->'sets'->0->>'source_id');
  if old_time>latest.starts_at then continue; end if;
  recsets:='[]';rm:=latest.weight*(1+(latest.reps+10-latest.rpe)/30);
  for s in select value from jsonb_array_elements(m->'sets') loop
   effective:=case when m->>'prescription_mode'='percent_1rm' then 0 else (s->>'reps')::numeric+(s->>'rir')::numeric end;w:=null;
   if effective<=15 then
    w:=least(case when m->>'prescription_mode'='percent_1rm' then rm*(s->>'percent_1rm')::numeric/100 else rm/(1+effective/30) end,latest.weight*1.05);
    if w<=0 or w<coalesce((m->>'min_load')::numeric,0) then w:=null;end if;
   end if;
   recsets:=recsets||jsonb_build_array(s||jsonb_build_object('weight',w,'source',case when w is null then 'coach_required' else 'recent_last_set' end,'source_id',latest.participant_id,'estimated_1rm',round(rm,2)));
  end loop;
  answer:=answer||jsonb_build_object(m->>'id',jsonb_build_object('weight',recsets->0->'weight','source',recsets->0->'source','sets',recsets,'source_id',latest.participant_id,'rule_version','last-set-rpe-v1','program_version',c.program_version,'created_at',now()));
 end loop;
 return answer;
end $function$
;
CREATE OR REPLACE FUNCTION public.nolto_my_benchmarks()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
with me as (select auth.uid() as id), completed as (
 select m->>'exercise_id' lift,coalesce(m->>'exercise_id'='clean_jerk' and c.class_type_id='bomb_strength' and w.ws='2027-02-08',false) as measured,(c.starts_at at time zone 'Asia/Seoul')::date lift_date,
        p.results->(m->>'id') result, l.weight,l.reps,l.rpe
 from me join public.group_participants p on p.user_id=me.id
 join public.group_classes c on c.id=p.class_id
 cross join lateral jsonb_array_elements(c.movements)m
 left join private.nolto_s1 w on w.week_id=c.week_id
 left join public.group_last_sets l on l.participant_id=p.id and l.movement_id=m->>'id'
 where not (m->>'exercise_id'='clean_jerk' and c.class_type_id='bomb_strength' and coalesce(w.ws<'2027-02-08',false))
 and p.status='completed' and c.status<>'cancelled' and m->>'unit'='kg' and m->>'load_basis'='total'
 and coalesce(p.results->(m->>'id')->>'dnf','false')<>'true'
), sets as (
 select lift,lift_date,measured,weight,reps,case when measured then 0 else 10-rpe end as rir from completed where weight>0 and reps>0
 union all
 select lift,lift_date,measured,(s->>'weight')::numeric,(s->>'reps')::numeric,case when measured then 0 when s->>'rir' ~ '^[0-9]+([.][0-9]+)?$' then (s->>'rir')::numeric else 0 end from completed
 cross join lateral jsonb_array_elements(case when jsonb_typeof(result->'sets')='array' then result->'sets' else '[]'::jsonb end)s
 where completed.weight is null and coalesce(s->>'dnf','false')<>'true' and s->>'weight' ~ '^[0-9]+([.][0-9]+)?$' and s->>'reps' ~ '^[0-9]+([.][0-9]+)?$'
), best as (
 select distinct on(lift) lift,lift_date,measured,round(case when reps+coalesce(rir,0)=1 then weight else weight*(1+(reps+coalesce(rir,0))/30.0) end,1) as estimate
 from sets where (not measured or reps=1) and weight>0 and reps>0 and reps+coalesce(rir,0) between 1 and 15 order by lift,lift_date desc,estimate desc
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
CREATE OR REPLACE FUNCTION private.group_save_last_sets(pid uuid, expected_revision integer, entries jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nextp record; p public.group_participants; c public.group_classes; manager boolean; phase text;
 entry jsonb; m jsonb; seen text[]:='{}'; mid text; idx integer; w numeric; reps integer; rpe numeric; saved jsonb; actual jsonb;
begin
 if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
 select cl.* into c from public.group_classes cl join public.group_participants pp on pp.class_id=cl.id where pp.id=pid for update of cl;
 select * into p from public.group_participants where id=pid for update;
 if not found then raise exception '참가 정보를 찾을 수 없어요.'; end if;
 manager:=private.group_manage(p.class_id);
 if not manager and (p.user_id<>auth.uid() or not private.group_access(p.class_id) or (not coalesce(p.exception_access,false) and not exists(select 1 from public.group_members gm where gm.user_id=auth.uid() and gm.active))) then raise exception '본인 또는 담당 코치만 기록할 수 있어요.'; end if;
 if p.revision is distinct from expected_revision then raise exception '다른 기기에서 기록이 바뀌었어요. 새로고침 후 다시 입력해 주세요.'; end if;
 phase:=private.group_class_phase(c.status,c.starts_at,c.duration_minutes);
 if c.archived_at is not null or phase in ('draft','cancelled') or p.status not in ('planned','active','completed') or (not public.is_ntac_admin() and (phase not in ('live','ended') or p.status='planned')) then raise exception '참여한 수업에서 운동 후 기록해 주세요.'; end if;
 if not manager and (p.finalized or now()>coalesce(c.ended_at,c.starts_at+make_interval(mins=>c.duration_minutes))+interval '24 hours') then raise exception '기록 수정 기간이 끝났어요. 코치에게 요청해 주세요.'; end if;
 if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) not between 1 and 9 then raise exception '기록할 운동을 확인해 주세요.'; end if;
 saved:=p.results;
 for entry in select value from jsonb_array_elements(entries) loop
  mid:=entry->>'movement_id';
  if mid is null or mid=any(seen) then raise exception '운동별 한 번만 입력해 주세요.'; end if;
  seen:=array_append(seen,mid);
  select value into m from jsonb_array_elements(c.movements) where value->>'id'=mid;
  if m is null or m->>'training_type' is distinct from 'strength' or m->>'unit' is distinct from 'kg' or m->>'load_basis' is distinct from 'total'
   or m->>'exercise_id' not in ('back_squat','front_squat','bench_press','pendlay_row','deadlift','overhead_press','push_press','push_jerk','power_clean','hang_power_clean','clean_jerk','snatch') then raise exception 'kg·바벨 포함 기준의 핵심 운동만 기록할 수 있어요.'; end if;
  if jsonb_typeof(entry->'set_index') is distinct from 'number' or jsonb_typeof(entry->'weight') is distinct from 'number' or jsonb_typeof(entry->'reps') is distinct from 'number' or jsonb_typeof(entry->'rpe') is distinct from 'number' then raise exception '중량·반복 수·RPE를 입력해 주세요.'; end if;
  if (entry->>'set_index')::numeric<>trunc((entry->>'set_index')::numeric) or (entry->>'reps')::numeric<>trunc((entry->>'reps')::numeric) then raise exception '세트와 반복 수는 정수로 입력해 주세요.'; end if;
  idx:=(entry->>'set_index')::integer;w:=(entry->>'weight')::numeric;reps:=(entry->>'reps')::integer;rpe:=(entry->>'rpe')::numeric;
  if idx not between 1 and jsonb_array_length(m->'sets') or w not between 0.01 and 2000 or reps not between 1 and 30 or rpe not between 1 and 10 or w::text in ('NaN','Infinity','-Infinity') or rpe::text in ('NaN','Infinity','-Infinity') then raise exception '중량·반복 수·RPE 범위를 확인해 주세요.'; end if;
  insert into public.group_last_sets(participant_id,movement_id,class_id,user_id,exercise_id,set_index,weight,reps,rpe)
   values(pid,mid,c.id,p.user_id,m->>'exercise_id',idx,w,reps,rpe)
   on conflict(participant_id,movement_id) do update set set_index=excluded.set_index,weight=excluded.weight,reps=excluded.reps,rpe=excluded.rpe,updated_at=now();
  actual:=jsonb_build_object('weight',w,'reps',reps,'rir',10-rpe);
  saved:=saved||jsonb_build_object(mid,jsonb_build_object('sets',(select jsonb_agg(case when n=idx then actual else coalesce(p.results->mid->'sets'->(n-1),'{}'::jsonb) end order by n) from generate_series(1,jsonb_array_length(m->'sets')) n)));
 end loop;
 update public.group_participants set results=saved,status='completed',completed_at=coalesce(completed_at,now()),revision=revision+1,updated_at=now() where id=pid;
 if c.class_type_id='bomb_strength' and private.nolto_plan(c.id)#>>'{complex_load,mode}'='work' then
  for nextp in select pp.id,pp.difficulty,cc.id cid,cc.movements#>>'{0,id}' mid
   from public.group_participants pp join public.group_classes cc on cc.id=pp.class_id
   where pp.user_id=p.user_id and pp.status in ('active','planned') and not pp.finalized
   and cc.class_type_id='bomb_strength' and cc.starts_at>greatest(c.starts_at,now()) and cc.week_id<>c.week_id
   and cc.movements#>>'{0,exercise_id}'='clean_jerk' and private.nolto_plan(cc.id)#>>'{complex_load,mode}' in ('work','deload')
   and coalesce(pp.recommendations->(cc.movements#>>'{0,id}')->>'source','') in ('coach_required','complex_training','')
   for update of pp loop
   update public.group_participants set recommendations=coalesce(recommendations,'{}'::jsonb)||
    jsonb_build_object(nextp.mid,private.group_recommend(nextp.cid,p.user_id,nextp.difficulty)->nextp.mid)
    where id=nextp.id;
  end loop;
 end if;
 insert into public.group_audit(class_id,participant_id,actor_id,action,detail) values(c.id,pid,auth.uid(),'save_record',jsonb_build_object('mode','last_completed_set','entries',entries));
end $function$
;
