do $migration$
declare src text:=pg_get_functiondef('public.nolto_profile(jsonb)'::regprocedure);
begin
 if strpos(src,'select to_jsonb(l)-''uid'' from private.nolto_levels')=0 or strpos(src,'jsonb_build_object(''strength'',1')=0 then
   raise exception 'Unexpected nolto_profile definition';
 end if;
 src:=replace(src,'select to_jsonb(l)-''uid'' from private.nolto_levels',
 'select (to_jsonb(l)-''uid'') || jsonb_build_object(''configured'',true) from private.nolto_levels');
 src:=replace(src,'jsonb_build_object(''strength'',1','jsonb_build_object(''configured'',false,''strength'',1');
 execute src;
end $migration$;