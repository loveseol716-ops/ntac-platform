-- Use the booked duration on the display and in the controller.
-- Keep existing display-token checks, consent filtering and the legacy s1 payload.
do $tv$
declare
  src text;
  edit record;
begin
  for edit in select * from (values
    ('public.group_live_wall(uuid,uuid,text,integer)', 'greatest(program.duration_minutes,60)', 'program.duration_minutes'),
    ('private.group_wall_class(public.group_walls,timestamptz)', 'greatest(c.duration_minutes,60)', 'c.duration_minutes'),
    ('public.group_live_display(text)', 'greatest(c.duration_minutes,60)', 'c.duration_minutes'),
    ('public.group_record_reminder(text)', 'next_class.starts_at > coalesce', 'next_class.starts_at >= coalesce'),
    ('public.nolto_display(text)', 'a:=private.nolto_plan(cid);', $patch$a:=private.nolto_plan(cid);
 if a is not null and b->>'kind'='recommendations' then
   select * into f from private.nolto_floor z where z.cid=(b#>>'{class,id}')::uuid;
   b:=b||jsonb_build_object('guide27',jsonb_build_object(
     'type',a->>'class_type_id','at',a->'at','name',a->>'name',
     'description',a->>'description','pin',f.pin,'anchor',f.anchor));
 end if;$patch$)
  ) changes(fn,needle,replacement)
  loop
    src:=pg_get_functiondef(edit.fn::regprocedure);
    if strpos(src,edit.needle)=0 then raise exception 'TV function changed: %',edit.fn;end if;
    execute replace(src,edit.needle,edit.replacement);
  end loop;
end $tv$;
