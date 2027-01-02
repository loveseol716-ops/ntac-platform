-- Remove the athlete program body from TV responses. Reuse the token-scoped
-- participant list, then require explicit TV visibility for the profile board.
do $tv$
declare
  source text:=pg_get_functiondef('public.nolto_display(text)'::regprocedure);
  needle text:=$old$'description',a->>'description','pin',f.pin$old$;
begin
  if strpos(source,needle)=0 then raise exception 'Unexpected nolto_display version'; end if;
  execute replace(source,needle,$new$'profiles',coalesce((
       select jsonb_agg(jsonb_build_object(
         'name',coalesce(nullif(trim(r.item->>'name'),''),'멤버'),
         'strength',l.strength,'gym',l.gym
       ) order by r.ord)
       from jsonb_array_elements(b->'participants') with ordinality r(item,ord)
       join public.group_participants p on p.id=(r.item->>'id')::uuid
         and p.class_id=(b#>>'{class,id}')::uuid and p.status in ('active','completed')
       join public.group_members g on g.user_id=p.user_id and g.show_on_tv is true
       left join private.nolto_levels l on l.uid=p.user_id
     ),'[]'::jsonb),'pin',f.pin$new$);
end $tv$;