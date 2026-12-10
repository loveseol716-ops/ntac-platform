create or replace function private.group_sweat_interval_rules(description text)
returns table(label text,machine text,delta integer,delta_high integer,"interval" text,rule_order bigint)
language sql immutable set search_path='' as $$
  with lines as (
    select line, ordinal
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
$$;

notify pgrst,'reload schema';
