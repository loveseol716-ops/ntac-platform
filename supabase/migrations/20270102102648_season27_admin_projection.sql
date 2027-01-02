-- Read-only inputs for the owner-only Edge Function. Do not grant to app clients:
-- raw activity data is used only inside the trusted prescription engine.
create or replace function public.season27_admin_projection(actor_id uuid, target_id uuid default null, selected_monday date default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  roster jsonb;
  person jsonb;
  rules jsonb;
  selected_rule jsonb;
  today date := (now() at time zone 'Asia/Seoul')::date;
  wk date := coalesce(selected_monday, greatest(date '2027-01-04', date_trunc('week',today::timestamp)::date));
begin
  if not exists(select 1 from public.profiles where id=actor_id and role='owner' and deleted_at is null)
    or exists(select 1 from private.ntac_withdrawal_requests where user_id=actor_id)
  then raise exception '대표 계정에서만 확인할 수 있습니다.' using errcode='42501'; end if;

  with approved as (
    select p.id as uid, p.full_name as name, p.role, 'approved'::text as status,
      (select to_jsonb(i)-'uid' from private.incheon27 i where i.uid=p.id order by effective asc limit 1) as initial,
      (select to_jsonb(i)-'uid' from private.incheon27 i where i.uid=p.id order by effective desc limit 1) as latest,
      (select average_pace_seconds from public.running_profiles where user_id=p.id and test_type='30_min_tt') as tt27,
      coalesce(s.share,false) as shared
    from public.profiles p join private.run_settings s on s.uid=p.id
    where p.ntac_enabled and private.can_join27(p.id) and exists(select 1 from private.incheon27 where uid=p.id)
      and not exists(select 1 from private.season27_pending where uid=p.id)
  ), pending as (
    select p.id as uid,p.full_name as name,p.role,'pending'::text as status,
      to_jsonb(s)-'uid' as initial,to_jsonb(s)-'uid' as latest,null::integer as tt27,false as shared
    from private.season27_pending s join public.profiles p on p.id=s.uid
    where private.can_join27(p.id)
  )
  select coalesce(jsonb_agg(to_jsonb(r) order by r.status,r.name,r.uid),'[]'::jsonb) into roster
  from (select * from approved union all select * from pending) r;

  select coalesce(jsonb_agg(jsonb_build_object('monday',w.monday,'active',w.active) order by w.monday),'[]'::jsonb)
  into rules from private.incheon27_weeks w;
  if target_id is null then return jsonb_build_object('today',today,'roster',roster,'weeks',rules); end if;
  select item into person from jsonb_array_elements(roster) item where item->>'uid'=target_id::text;
  if person is null then raise exception '조회할 수 없는 참여자입니다.' using errcode='42501'; end if;
  if person->>'status'='pending' then return jsonb_build_object('today',today,'person',person,'weeks',rules); end if;
  select to_jsonb(w) into selected_rule from private.incheon27_weeks w where monday=wk and active;
  return jsonb_build_object('today',today,'person',person,'weeks',rules,'rule',selected_rule,
     'season27',(select jsonb_agg(to_jsonb(i)-'uid' order by effective) from private.incheon27 i where uid=target_id),
     'race27',(select race_day from public.ntac_personal_race where uid=target_id and race_day between '2027-05-13' and '2027-05-16'),
     'entries',(select coalesce(jsonb_agg(jsonb_build_object('scheduled27',e.day,'day',coalesce(e.actual27,e.day),'seconds',e.seconds,'meters',e.meters,
       'rpe',e.rpe,'trainer',e.trainer,'session27',e.session27,'work_pace27',e.work_pace27,'source27',e.source27,'low27',e.low27,'high27',e.high27)
       order by coalesce(e.actual27,e.day) desc,e.id),'[]'::jsonb) from private.run_entries e where e.uid=target_id and
       (e.day between wk and wk+6 or coalesce(e.actual27,e.day) between least(wk,date_trunc('year',wk::timestamp)::date-366)
         and greatest(wk+6,(date_trunc('year',wk::timestamp)+interval '1 year')::date-1))),
     'results27',(select coalesce(jsonb_agg(t),'[]'::jsonb) from (select id,program_id,program_name,target_rpe_min,target_rpe_max,actual_rpe,completed_at
       from public.run_trainer_records where user_id=target_id and program_id like 'ic27-%' order by completed_at desc limit 90)t)
  );
end $$;
revoke all on function public.season27_admin_projection(uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.season27_admin_projection(uuid,uuid,date) to service_role;
