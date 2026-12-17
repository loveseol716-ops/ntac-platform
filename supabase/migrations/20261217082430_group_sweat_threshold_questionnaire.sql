alter table private.group_sweat_paces
  drop constraint group_sweat_paces_source_check,
  add constraint group_sweat_paces_source_check
    check (source in ('tt','steady','estimated','questionnaire')
      and (source <> 'questionnaire' or machine <> '트레드밀'));

CREATE OR REPLACE FUNCTION private.group_sweat_interval_rules(description text)
 RETURNS TABLE(label text, machine text, delta integer, delta_high integer, "interval" text, rule_order bigint)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  with lines as (
    select regexp_replace(line, '@[[:blank:]]*threshold(?:[[:blank:]]+pace)?[[:blank:]]*$', '@+0 threshold', 'i') as line, ordinal
    from regexp_split_to_table(coalesce(description,''), E'\\r?\\n') with ordinality as l(line,ordinal)
  ),
  legacy as (
    select fields[1] as label, fields[2] as machine,
      fields[3]::integer as lo, coalesce(fields[5],fields[3])::integer as hi,
      fields[7] as timing, ordinal, 1::bigint as machine_order
    from lines
    cross join lateral regexp_match(line,
      '^페이스 · ([^·]{1,44}) · (RowErg|SkiErg|BikeErg|트레드밀) · TT ([+-][0-9]{1,2})(~([+-][0-9]{1,2}))?초( · ([0-9]{1,2}:[0-5][0-9] ON / [0-9]{1,2}:[0-5][0-9] OFF × ([1-9]|1[0-2])))?$') as fields
    where fields[1] is not null
  ),
  inline as (
    select trim(fields[1] || coalesce(fields[4],'')) as label,
      case lower(device[1])
        when 'row' then 'RowErg' when 'rowerg' then 'RowErg' when '로잉' then 'RowErg'
        when 'ski' then 'SkiErg' when 'skierg' then 'SkiErg' when '스키' then 'SkiErg'
        when 'bike' then 'BikeErg' when 'bikeerg' then 'BikeErg' when '바이크' then 'BikeErg'
        else '트레드밀'
      end as machine,
      fields[2]::integer as lo, coalesce(fields[3],fields[2])::integer as hi,
      null::text as timing, ordinal, machine_order
    from lines
    cross join lateral regexp_match(replace(line,'−','-'),
      '^([^@]+?)[[:blank:]]*@[[:blank:]]*([+-][0-9]{1,2})[[:blank:]]*(?:s|초)?(?:[[:blank:]]*[~–][[:blank:]]*([+-][0-9]{1,2})[[:blank:]]*(?:s|초)?)?([[:blank:]].*)?$', 'i') as fields
    cross join lateral regexp_matches(fields[1], '\m(rowerg|row|skierg|ski|bikeerg|bike|treadmill|트레드밀|로잉|스키|바이크)\M','gi')
      with ordinality as devices(device,machine_order)
  ),
  combined as (
    select * from legacy union all
    select * from inline
  )
  select label,machine,least(lo,hi),greatest(lo,hi),timing,row_number() over (order by ordinal,machine_order)
  from combined
  order by ordinal,machine_order
  limit 8
$function$;

CREATE OR REPLACE FUNCTION private.group_sweat_targets(description text, member_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'label',regexp_replace(r.label,'[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$','','i'),'machine',r.machine,'interval',r.interval,
    'source',coalesce(b.source,case when run.seconds is not null then 'tt' end),
    'seconds',case when base.seconds is not null
      then greatest(30,base.seconds+case when base.clamp_faster then greatest(0,r.delta) else r.delta end) end,
    'seconds_high',case when base.seconds is not null
      then greatest(30,base.seconds+case when base.clamp_faster then greatest(0,r.delta_high) else r.delta_high end) end
  ) order by r.rule_order),'[]'::jsonb)
  from private.group_sweat_interval_rules(description) r
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine
  left join lateral (
    select rp.average_pace_seconds::integer as seconds from public.running_profiles rp
    where rp.user_id=member_id and r.machine='트레드밀' and b.user_id is null and rp.average_pace_seconds between 30 and 1200
    limit 1
  ) run on true
  cross join lateral (
    select case when r.machine <> '트레드밀' and r.label ~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$'
      and b.source in ('tt','estimated') then round(b.seconds * 1.07)
      else coalesce(b.seconds,run.seconds) end as seconds,
      coalesce(b.source = 'steady' or (b.source = 'estimated'
        and (r.machine = '트레드밀' or r.label !~* '[[:blank:]]+threshold([[:blank:]]+pace)?[[:blank:]]*$')),false) as clamp_faster
  ) base
$function$;
