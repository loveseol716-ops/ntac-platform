-- Keep the existing admin role check, Saturday approval window, row lock and approval audit.
DO $migration$
declare src text := pg_get_functiondef('public.nolto_season(text,date,integer,jsonb)'::regprocedure);
begin
  if strpos(src,$old$y boolean:=auth.uid()='f13eb78f-6946-450c-9020-182f5fd83aaf'::uuid;$old$)=0 or strpos(src,'윤관장님 계정에서만 최종 승인할 수 있습니다.')=0 then
    raise exception 'Unexpected season approval function';
  end if;
  src := replace(src,$old$y boolean:=auth.uid()='f13eb78f-6946-450c-9020-182f5fd83aaf'::uuid;$old$,$new$y boolean:=auth.uid() in ('f13eb78f-6946-450c-9020-182f5fd83aaf'::uuid,'5c0737d3-f196-4cb2-ab3b-86e78c7835e9'::uuid);$new$);
  src := replace(src,'윤관장님 계정에서만 최종 승인할 수 있습니다.','설관장님 또는 윤관장님 계정에서만 최종 승인할 수 있습니다.');
  execute src;
end $migration$;
notify pgrst, 'reload schema';
