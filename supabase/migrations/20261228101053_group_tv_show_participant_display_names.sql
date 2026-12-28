do $migration$
declare
  definition text := pg_get_functiondef('public.group_live_display(text)'::regprocedure);
  previous_name constant text := $part$'name',case when g.show_on_tv then coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')) end,'status',p.status$part$;
  next_name constant text := $part$'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status$part$;
begin
  if strpos(definition,previous_name)=0 then
    raise exception 'Unexpected group_live_display definition';
  end if;
  execute replace(definition,previous_name,next_name);
end
$migration$;
