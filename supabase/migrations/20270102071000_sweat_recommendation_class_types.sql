CREATE OR REPLACE FUNCTION public.group_my_sweat_targets(cid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce((select jsonb_agg(t||jsonb_build_object('check',coalesce(
 c.class_type_id='gentle_sweat' and t->>'source' in ('steady','questionnaire') and not b.cal_done and not cid=any(b.cal_classes)
 and c.starts_at between now()-interval '7 days' and now()
 and exists(select from public.group_participants where class_id=cid and user_id=auth.uid() and status in ('active','completed')),false),
 'count',coalesce(cardinality(b.cal_classes),0)) order by ord)
 from public.group_classes c cross join lateral jsonb_array_elements(private.group_sweat_targets(c.description,auth.uid())) with ordinality a(t,ord)
 left join private.group_sweat_paces b on b.user_id=auth.uid() and b.machine=t->>'machine'
 where auth.uid() is not null and c.id=cid and c.class_type_id in ('gentle_sweat','bomb_sweat') and c.archived_at is null and c.status in ('published','open','live','ended') and private.group_access(c.id)), '[]'::jsonb)
$function$;

CREATE OR REPLACE FUNCTION public.group_participant_sweat_targets(pid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select private.group_sweat_targets(c.description, p.user_id)
    from public.group_participants p
    join public.group_classes c on c.id = p.class_id
    where auth.uid() is not null and p.id = pid
      and p.status in ('active', 'completed')
      and c.class_type_id in ('gentle_sweat','bomb_sweat')
      and c.archived_at is null
      and private.group_manage(c.id)
  ), '[]'::jsonb)
$function$;

revoke all on function public.group_my_sweat_targets(uuid) from public, anon;
revoke all on function public.group_participant_sweat_targets(uuid) from public, anon;
grant execute on function public.group_my_sweat_targets(uuid), public.group_participant_sweat_targets(uuid) to authenticated;
notify pgrst, 'reload schema';
