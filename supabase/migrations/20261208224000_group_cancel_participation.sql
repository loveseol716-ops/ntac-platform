create function public.group_cancel_participation(pid uuid, expected_revision integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  p public.group_participants;
  c public.group_classes;
begin
  select cl.* into c from public.group_classes cl
  join public.group_participants pp on pp.class_id=cl.id
  where pp.id=pid for update of cl;
  select * into p from public.group_participants where id=pid for update;

  if auth.uid() is null or p.id is null or not private.group_manage(p.class_id) then
    raise exception '담당 코치 또는 관리자만 참여를 취소할 수 있어요.';
  end if;
  if p.revision is distinct from expected_revision then
    raise exception '참여 상태가 변경됐어요. 다시 불러와 주세요.';
  end if;
  if c.archived_at is not null or c.status in ('draft','cancelled') or p.status not in ('planned','active') then
    raise exception '참여 예정이거나 참여 중인 멤버만 취소할 수 있어요.';
  end if;

  update public.group_participants set status='cancelled', completed_at=null,
    revision=revision+1, updated_at=now() where id=p.id;
  insert into public.group_audit(class_id,participant_id,actor_id,action,detail)
    values(p.class_id,p.id,auth.uid(),'cancel_participation',jsonb_build_object('previous_status',p.status));
end $$;

revoke all on function public.group_cancel_participation(uuid,integer) from public, anon;
grant execute on function public.group_cancel_participation(uuid,integer) to authenticated;
notify pgrst,'reload schema';
