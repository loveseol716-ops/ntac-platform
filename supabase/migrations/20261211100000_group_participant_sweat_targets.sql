create function public.group_participant_sweat_targets(pid uuid)
returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce((
    select private.group_sweat_targets(c.description, p.user_id)
    from public.group_participants p
    join public.group_classes c on c.id = p.class_id
    where p.id = pid
      and p.status in ('active', 'completed')
      and c.class_type_id = 'gentle_sweat'
      and c.archived_at is null
      and private.group_manage(c.id)
  ), '[]'::jsonb)
$$;

revoke all on function public.group_participant_sweat_targets(uuid) from public, anon, authenticated;
grant execute on function public.group_participant_sweat_targets(uuid) to authenticated;

notify pgrst, 'reload schema';
