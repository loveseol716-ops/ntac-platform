create function private.group_sweat_interval_rules(description text)
returns table(label text,machine text,delta integer,delta_high integer,"interval" text,rule_order bigint)
language sql immutable set search_path='' as $$
  select fields[1], fields[2],
    least(fields[3]::integer,coalesce(fields[5]::integer,fields[3]::integer)),
    greatest(fields[3]::integer,coalesce(fields[5]::integer,fields[3]::integer)),
    fields[7], idx
  from regexp_matches(coalesce(description,''),
    '^페이스 · ([^·\r\n]{1,44}) · (RowErg|SkiErg|BikeErg|트레드밀) · TT ([+-][0-9]{1,2})(~([+-][0-9]{1,2}))?초( · ([0-9]{1,2}:[0-5][0-9] ON / [0-9]{1,2}:[0-5][0-9] OFF × ([1-9]|1[0-2])))?\r?$',
    'gn') with ordinality as parsed(fields,idx)
  order by idx
  limit 8
$$;
revoke all on function private.group_sweat_interval_rules(text) from public,anon,authenticated;

create or replace function private.group_sweat_rules(description text)
returns table(label text,machine text,delta int,rule_order bigint)
language sql immutable set search_path='' as $$
  select r.label,r.machine,r.delta,r.rule_order from private.group_sweat_interval_rules(description) r
$$;

create or replace function private.group_sweat_targets(description text, member_id uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'label',r.label,'machine',r.machine,'interval',r.interval,
    'source',coalesce(b.source,case when run.seconds is not null then 'tt' end),
    'seconds',case when coalesce(b.seconds,run.seconds) is not null
      then greatest(30,coalesce(b.seconds,run.seconds)+case when b.source in ('steady','estimated') then greatest(0,r.delta) else r.delta end) end,
    'seconds_high',case when coalesce(b.seconds,run.seconds) is not null
      then greatest(30,coalesce(b.seconds,run.seconds)+case when b.source in ('steady','estimated') then greatest(0,r.delta_high) else r.delta_high end) end
  ) order by r.rule_order),'[]'::jsonb)
  from private.group_sweat_interval_rules(description) r
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine
  left join lateral (
    select rp.average_pace_seconds::integer as seconds from public.running_profiles rp
    where rp.user_id=member_id and r.machine='트레드밀' and b.user_id is null and rp.average_pace_seconds between 30 and 1200
    limit 1
  ) run on true
$$;

notify pgrst,'reload schema';
