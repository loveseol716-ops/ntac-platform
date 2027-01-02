-- Prefer a freshly supplied personal maximum to history already present at entry.
do $patch$
declare src text;
begin
 src:=pg_get_functiondef('private.group_recommend_full_sets(uuid,uuid,text)'::regprocedure);
 if strpos(src,'where p.user_id=uid and p.status=')=0 then raise exception 'Unexpected full-set function';end if;
 execute replace(src,'where p.user_id=uid and p.status=', $part$where p.user_id=uid
   and (baseline.reason is distinct from 'member_1rm' or coalesce(p.completed_at,pc.starts_at)>baseline.updated_at)
   and p.status=$part$);
 src:=pg_get_functiondef('private.group_recommend_before_equipment(uuid,uuid,text)'::regprocedure);
 if strpos(src,'where l.user_id=uid and l.exercise_id=')=0 then raise exception 'Unexpected last-set function';end if;
 execute replace(src,'where l.user_id=uid and l.exercise_id=', $part$where l.user_id=uid
   and not exists(select from public.group_strength_maxes b where b.user_id=l.user_id and b.exercise_id=l.exercise_id and b.unit='kg' and b.load_basis='total'
    and b.reason='member_1rm' and b.updated_at>=coalesce(p.completed_at,pc.starts_at)
    and b.measured_on between (least(c.starts_at,now()) at time zone 'Asia/Seoul')::date-180 and (least(c.starts_at,now()) at time zone 'Asia/Seoul')::date)
   and l.exercise_id=$part$);
 src:=pg_get_functiondef('public.nolto_my_benchmarks()'::regprocedure);
 if strpos(src,'lift_date,basis from public.group_strength_maxes')=0 then raise exception 'Unexpected benchmarks';end if;
 execute replace(src,'lift_date,basis from public.group_strength_maxes','lift_date,basis,reason=''member_1rm'' as personal from public.group_strength_maxes');
end $patch$;

create or replace function public.nolto_save_my_max(lift_id text, kg numeric, tested date)
returns jsonb language plpgsql security definer set search_path='' as $fn$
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
 and exists(select from jsonb_array_elements(c.movements)m where m->>'exercise_id'=lift_id and m->>'training_type'='strength' and m->>'unit'='kg' and m->>'load_basis'='total')
 for update of p loop
 recalculated:=private.group_recommend(rec.class_id,u,rec.difficulty);
 update public.group_participants set recommendations=coalesce(rec.recommendations,'{}'::jsonb)||
 (select jsonb_object_agg(m->>'id',recalculated->(m->>'id')) from jsonb_array_elements(rec.movements)m where m->>'exercise_id'=lift_id and m->>'training_type'='strength' and m->>'unit'='kg' and m->>'load_basis'='total')
 where id=rec.id;
 changes:=changes+1;
 end loop;
 return jsonb_build_object('updated',changes);
end $fn$;
revoke all on function public.nolto_save_my_max(text,numeric,date) from public,anon;
grant execute on function public.nolto_save_my_max(text,numeric,date) to authenticated;