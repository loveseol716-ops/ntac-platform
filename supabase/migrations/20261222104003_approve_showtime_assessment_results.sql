create function public.group_apply_assessment_result(pid uuid, expected_revision integer, movement_id text)
returns void language plpgsql security definer set search_path='' as $$
declare
 p public.group_participants;
 c public.group_classes;
 movement jsonb;
 result jsonb;
 actual jsonb;
 value numeric;
 lift text;
 machine text;
 test_reps integer;
 measured date;
begin
 if not public.is_ntac_admin() then raise exception '관리자만 반영할 수 있어요.'; end if;
 select * into p from public.group_participants where id=pid for update;
 if not found or p.status <> 'completed' or p.revision is distinct from expected_revision then
  raise exception '완료된 기록을 새로고침해 확인해 주세요.';
 end if;
 select * into c from public.group_classes where id=p.class_id;
 if c.archived_at is not null or c.status='cancelled' then raise exception '유효한 테스트 수업을 확인해 주세요.'; end if;
 select m into movement from jsonb_array_elements(c.movements) m where m->>'id'=movement_id;
 if not found then raise exception '테스트 항목을 확인해 주세요.'; end if;
 if exists(select 1 from public.group_audit a where a.participant_id=pid and a.action='apply_assessment_result'
    and a.detail @> jsonb_build_object('movement_id',movement_id,'revision',expected_revision)) then return; end if;
 result:=p.results->movement_id;
 measured:=(c.starts_at at time zone 'Asia/Seoul')::date;
 if movement_id in ('w6-back-squat','w6-hang-power-clean') then
  lift:=case when movement_id='w6-back-squat' then 'back_squat' else 'hang_power_clean' end;
  test_reps:=case when lift='back_squat' then 5 else 1 end;
  actual:=result->'sets'->0;
  if movement->>'exercise_id' is distinct from lift or jsonb_typeof(actual->'weight') is distinct from 'number'
     or (actual->>'reps')::integer is distinct from test_reps or coalesce((actual->>'dnf')::boolean,false) then
   raise exception '지정된 반복 수를 성공한 중량 기록을 확인해 주세요.';
  end if;
  value:=(actual->>'weight')::numeric;
  if test_reps=5 then value:=round(value*(1+5::numeric/30),2); end if;
  insert into public.group_strength_maxes(user_id,exercise_id,unit,load_basis,weight,measured_on,basis,reason,updated_by)
   values(p.user_id,lift,'kg','total',value,measured,case when test_reps=5 then 'estimated' else 'measured' end,
    case when test_reps=5 then 'SHOWTIME 5RM · Epley' else 'SHOWTIME 실측 1RM' end,auth.uid())
  on conflict(user_id,exercise_id,unit,load_basis) do update set
   weight=excluded.weight,measured_on=excluded.measured_on,basis=excluded.basis,reason=excluded.reason,
   updated_by=excluded.updated_by,updated_at=now()
  where public.group_strength_maxes.measured_on <= excluded.measured_on;
  if not found then raise exception '이미 더 최근의 중량 기준값이 있어요.'; end if;
 elsif movement_id in ('w6-ski-2000','w6-row-2000') then
  machine:=case when movement_id='w6-ski-2000' then 'SkiErg' else 'RowErg' end;
  if c.class_type_id is distinct from 'gentle_sweat' or jsonb_typeof(result->'seconds') is distinct from 'number'
     or coalesce((result->>'dnf')::boolean,false) then raise exception '2,000m 완주 시간을 확인해 주세요.'; end if;
  value:=(result->>'seconds')::numeric/4;
  perform 1 from public.profiles where id=p.user_id for update;
  insert into private.group_sweat_paces(user_id,machine,seconds,source)
   values(p.user_id,machine,value,'tt') on conflict(user_id,machine) do update set seconds=excluded.seconds,source=excluded.source;
 else raise exception '이 항목은 추천 기준으로 반영할 수 없어요.';
 end if;
 insert into public.group_audit(class_id,participant_id,actor_id,action,detail)
 values(c.id,p.id,auth.uid(),'apply_assessment_result',jsonb_build_object('movement_id',movement_id,'revision',expected_revision,'value',value));
end $$;
revoke all on function public.group_apply_assessment_result(uuid,integer,text) from public,anon;
grant execute on function public.group_apply_assessment_result(uuid,integer,text) to authenticated;
notify pgrst,'reload schema';
