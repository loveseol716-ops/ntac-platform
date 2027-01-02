-- Group registration and class guest creation both omit this column.
alter table public.group_members alter column show_on_tv set default true;

-- Only migrate untouched active membership defaults. Do not infer a choice
-- for edited profiles, accounts pending withdrawal or prior consent decisions.
update public.group_members g set show_on_tv=true
where g.active and not g.show_on_tv and trim(g.nickname)=''
  and exists(select from public.profiles p where p.id=g.user_id and p.deleted_at is null)
  and not exists(select from private.ntac_privacy_preferences cp where cp.user_id=g.user_id)
  and not exists(select from private.ntac_withdrawal_requests wr where wr.user_id=g.user_id)
  and g.updated_at=(select min(a.created_at) from public.group_audit a
      where a.action='membership' and a.detail->>'user_id'=g.user_id::text);

-- Keep the user's TV switch independent from legacy consent rollout.
-- Retain consent, withdrawal, token, participant and heart-rate checks.
do $tv$
declare
  src text;
  fn regprocedure;
  gate text:=$gate$(coalesce(g.show_on_tv,false) or (not (select enabled from private.ntac_privacy_release where id) and not exists(select 1 from private.ntac_privacy_preferences pref where pref.user_id=p.user_id)))$gate$;
  reset_first text:=$old$if not exists(select 1 from private.ntac_privacy_preferences where user_id=auth.uid()) then
 update public.group_members set show_on_tv=false where user_id=auth.uid();$old$;
begin
  foreach fn in array array['public.group_live_display(text)'::regprocedure,'public.nolto_display(text)'::regprocedure] loop
    src:=pg_get_functiondef(fn);
    if strpos(src,gate)=0 then raise exception 'Unexpected TV gate in %',fn; end if;
    execute replace(src,gate,'g.show_on_tv is true');
  end loop;
  src:=pg_get_functiondef('private.ntac_accept_privacy(text,boolean)'::regprocedure);
  if strpos(src,reset_first)=0 then raise exception 'Unexpected privacy setup';end if;
  execute replace(src,reset_first,split_part(reset_first,chr(10),1));
end $tv$;