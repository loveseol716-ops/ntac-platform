CREATE OR REPLACE FUNCTION private.nolto_complex_target(cid uuid, uid uuid, level text, m jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
  else
   -- W01 is 60% of a registered Clean & Jerk max. The coach's weekly
   -- programming ratio scales this starting load, never the 1RM itself.
   select b.weight * 0.60 * (cfg->>'pct')::numeric / 100 into target
   from public.group_strength_maxes b
   where b.user_id=uid and b.exercise_id='clean_jerk' and b.unit='kg' and b.load_basis='total'
     and b.measured_on between (least(c.starts_at,now()) at time zone 'Asia/Seoul')::date-180
                       and (least(c.starts_at,now()) at time zone 'Asia/Seoul')::date;
   if target>=7.5 then src:='one_rm';else target:=null;end if;
  end if;
 end if;
 return jsonb_build_object('weight',target,'source',src,'program_version',c.program_version,'created_at',now(),
 'sets',(select jsonb_agg(s||jsonb_build_object('weight',target,'source',src) order by i) from jsonb_array_elements(m->'sets') with ordinality a(s,i)));
end $function$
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
   and coalesce(pp.recommendations->(cc.movements#>>'{0,id}')->>'source','') in ('coach_required','complex_training','one_rm','')
   for update of pp loop
   update public.group_participants set recommendations=coalesce(recommendations,'{}'::jsonb)||
    jsonb_build_object(nextp.mid,private.group_recommend(nextp.cid,p.user_id,nextp.difficulty)->nextp.mid)
    where id=nextp.id;
  end loop;
 end if;
 insert into public.group_audit(class_id,participant_id,actor_id,action,detail) values(c.id,pid,auth.uid(),'save_record',jsonb_build_object('mode','last_completed_set','entries',entries));
end $function$
;
CREATE OR REPLACE FUNCTION public.nolto_save_my_max(lift_id text, kg numeric, tested date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Seoul')::date;
 prior public.group_strength_maxes; rec record; recalculated jsonb; changes int:=0;
begin
 if u is null or not exists(select from public.group_members where user_id=u and active) then raise exception '그룹수업 멤버만 입력할 수 있어요.';end if;
 if lift_id is null or lift_id not in ('back_squat','front_squat','bench_press','pendlay_row','deadlift','overhead_press','push_press','push_jerk','power_clean','hang_power_clean','clean_jerk','snatch') then raise exception '리프팅 종목을 확인해 주세요.';end if;
 if kg is null or kg not between 7.5 and 600 or kg<>round(kg,2) then raise exception '바벨 포함 총중량을 7.5~600kg 범위에서 소수 둘째 자리까지 입력해 주세요.';end if;
 if tested is null or tested not between today-180 and today then raise exception '오늘부터 180일 이내의 측정일을 선택해 주세요.';end if;
 perform 1 from public.profiles where id=u for update;
 select * into prior from public.group_strength_maxes b where b.user_id=u and b.exercise_id=lift_id and b.unit='kg' and b.load_basis='total' for update;
 if prior.reason is distinct from 'member_1rm' and prior.measured_on>tested then raise exception '코치가 등록한 더 최근 기록이 있어요. 측정일을 확인해 주세요.';end if;
 insert into public.group_strength_maxes(user_id,exercise_id,unit,load_basis,weight,measured_on,basis,reason,updated_by)
 values(u,lift_id,'kg','total',kg,tested,'measured','member_1rm',u)
 on conflict(user_id,exercise_id,unit,load_basis) do update set weight=excluded.weight,measured_on=excluded.measured_on,basis=excluded.basis,reason=excluded.reason,updated_by=u,updated_at=now()
 where group_strength_maxes.reason='member_1rm' or group_strength_maxes.measured_on<=tested;
 if not found then raise exception '기록이 변경됐어요. 다시 확인해 주세요.';end if;
 insert into public.group_audit(actor_id,action,detail) values(u,'strength_max',jsonb_build_object('user_id',u,'exercise_id',lift_id,'weight',kg,'measured_on',tested,'reason','member_1rm','previous_weight',prior.weight,'previous_date',prior.measured_on));
 for rec in select p.id,p.class_id,p.difficulty,c.movements,p.recommendations from public.group_participants p join public.group_classes c on c.id=p.class_id
 where p.user_id=u and p.status in ('active','planned') and not p.finalized and c.status not in ('cancelled','ended') and c.archived_at is null
 and c.starts_at+make_interval(mins=>greatest(60,c.duration_minutes))>=now()
 and not (lift_id='clean_jerk' and c.class_type_id='bomb_strength'
    and coalesce(p.recommendations->(c.movements#>>'{0,id}')->>'source','')='coach_override')
 and exists(select from jsonb_array_elements(c.movements)m where m->>'exercise_id'=lift_id and m->>'training_type'='strength' and m->>'unit'='kg' and m->>'load_basis'='total')
 for update of p loop
 recalculated:=private.group_recommend(rec.class_id,u,rec.difficulty);
 update public.group_participants set recommendations=coalesce(rec.recommendations,'{}'::jsonb)||
 (select jsonb_object_agg(m->>'id',recalculated->(m->>'id')) from jsonb_array_elements(rec.movements)m where m->>'exercise_id'=lift_id and m->>'training_type'='strength' and m->>'unit'='kg' and m->>'load_basis'='total')
 where id=rec.id;
 changes:=changes+1;
 end loop;
 return jsonb_build_object('updated',changes);
end $function$
;
