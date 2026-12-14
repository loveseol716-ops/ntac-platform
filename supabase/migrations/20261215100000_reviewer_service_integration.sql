create or replace function public.set_member_services_v4(
  target_id uuid,
  enable_ntac boolean,
  enable_pt boolean,
  enable_group boolean,
  enable_reviewer boolean,
  reviewer_program_id text,
  reviewer_starts_on date,
  reviewer_ends_on date,
  ntac_coach_id uuid,
  pt_coach_id uuid,
  expected_state jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.profiles;
  current_state jsonb;
  legacy_state jsonb;
begin
  if auth.uid() is null or not public.is_ntac_admin() then
    raise exception '관리자만 회원의 이용 서비스를 변경할 수 있어요.';
  end if;
  if enable_ntac is null or enable_pt is null or enable_group is null or enable_reviewer is null then
    raise exception '네 가지 서비스의 이용 여부를 모두 선택해 주세요.';
  end if;

  select * into p
  from public.profiles
  where id = target_id
  for update;
  if not found then
    raise exception '회원을 찾을 수 없습니다.';
  end if;

  select jsonb_build_object(
    'ntac', p.ntac_enabled,
    'pt', coalesce((select m.active from public.pt_members m where m.profile_id = p.id), false),
    'group', coalesce((select g.active from public.group_members g where g.user_id = p.id), false),
    'reviewer', coalesce((select r.active from public.reviewer_enrollments r where r.user_id = p.id), false),
    'reviewer_program_id', (select r.program_id from public.reviewer_enrollments r where r.user_id = p.id),
    'reviewer_starts_on', (select r.starts_on from public.reviewer_enrollments r where r.user_id = p.id),
    'reviewer_ends_on', (select r.ends_on from public.reviewer_enrollments r where r.user_id = p.id),
    'ntac_coach_id', p.assigned_coach_id,
    'pt_coach_id', (select m.coach_id from public.pt_members m where m.profile_id = p.id)
  )
  into current_state;

  if expected_state is distinct from current_state then
    raise exception '이용 서비스가 다른 화면에서 변경됐어요. 창을 닫고 새로고침한 후 다시 설정해 주세요.';
  end if;

  if enable_reviewer and (
    reviewer_program_id is null
    or reviewer_program_id not in ('gentle_strength','gentle_sweat','bomb_sweat','bomb_strength')
    or reviewer_starts_on is null
    or reviewer_ends_on is null
    or reviewer_ends_on < reviewer_starts_on
  ) then
    raise exception '리뷰어 프로그램과 올바른 활동 기간을 선택해 주세요.';
  end if;

  legacy_state := jsonb_build_object(
    'ntac', current_state->'ntac',
    'pt', current_state->'pt',
    'group', current_state->'group',
    'ntac_coach_id', current_state->'ntac_coach_id',
    'pt_coach_id', current_state->'pt_coach_id'
  );

  perform public.set_member_services_v3(
    target_id,
    enable_ntac,
    enable_pt,
    enable_group or enable_reviewer,
    ntac_coach_id,
    pt_coach_id,
    legacy_state
  );

  if enable_reviewer then
    insert into public.reviewer_enrollments (
      user_id, program_id, starts_on, ends_on, active, created_by
    )
    values (
      target_id, reviewer_program_id, reviewer_starts_on, reviewer_ends_on, true, auth.uid()
    )
    on conflict (user_id) do update
      set program_id = excluded.program_id,
          starts_on = excluded.starts_on,
          ends_on = excluded.ends_on,
          active = true;
  else
    update public.reviewer_enrollments
    set active = false
    where user_id = target_id and active;
  end if;
end;
$$;

revoke all on function public.set_member_services_v4(uuid,boolean,boolean,boolean,boolean,text,date,date,uuid,uuid,jsonb) from public, anon;
grant execute on function public.set_member_services_v4(uuid,boolean,boolean,boolean,boolean,text,date,date,uuid,uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
