do $migration$
declare
  definition text := pg_get_functiondef('public.group_live_display(text)'::regprocedure);
  name_expression constant text := $part$'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status$part$;
  visibility_filter constant text := 'where coalesce(g.show_on_tv,false) and (';
  updated_definition text;
begin
  if strpos(definition, name_expression) = 0 then
    raise exception 'Unexpected group_live_display definition';
  end if;
  updated_definition := replace(definition, name_expression,
    $part$'name',case when g.show_on_tv then coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')) end,'status',p.status$part$);
  updated_definition := replace(updated_definition, visibility_filter, 'where (');
  execute updated_definition;
end
$migration$;
