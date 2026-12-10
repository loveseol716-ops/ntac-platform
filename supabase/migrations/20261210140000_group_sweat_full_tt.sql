alter table private.group_sweat_paces
  alter column seconds type numeric(7,2),
  drop constraint group_sweat_paces_source_check,
  add constraint group_sweat_paces_source_check check (source in ('tt','steady','estimated'));

create or replace function public.group_save_sweat_paces(records jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  if jsonb_typeof(records) is distinct from 'array' then raise exception '페이스 기록을 확인해 주세요.'; end if;
  if jsonb_array_length(records)>4 then raise exception '장비별 기록을 하나씩 입력해 주세요.'; end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  if not found then raise exception '프로필을 확인해 주세요.'; end if;
  delete from private.group_sweat_paces where user_id=auth.uid();
  insert into private.group_sweat_paces(user_id,machine,seconds,source)
    select auth.uid(),x.machine,x.seconds,x.source
    from jsonb_to_recordset(records) as x(machine text,seconds numeric,source text);
end $$;

create or replace function private.group_sweat_targets(description text, member_id uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'label',r.label,'machine',r.machine,
    'source',coalesce(b.source,case when run.seconds is not null then 'tt' end),
    'seconds',case when coalesce(b.seconds,run.seconds) is not null
      then greatest(30,coalesce(b.seconds,run.seconds)+case when b.source in ('steady','estimated') then greatest(0,r.delta) else r.delta end) end
  ) order by r.rule_order),'[]'::jsonb)
  from private.group_sweat_rules(description) r
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine
  left join lateral (
    select rp.average_pace_seconds::integer as seconds from public.running_profiles rp
    where rp.user_id=member_id and r.machine='트레드밀' and b.user_id is null and rp.average_pace_seconds between 30 and 1200
    limit 1
  ) run on true
$$;

notify pgrst,'reload schema';
