create or replace function public.nolto_my_benchmarks()
returns jsonb language sql stable security definer set search_path='' as $$
with me as (select auth.uid() as id), completed as (
 select m->>'exercise_id' lift,(c.starts_at at time zone 'Asia/Seoul')::date lift_date,
        p.results->(m->>'id') result, l.weight,l.reps
 from me join public.group_participants p on p.user_id=me.id
 join public.group_classes c on c.id=p.class_id
 cross join lateral jsonb_array_elements(c.movements)m
 left join public.group_last_sets l on l.participant_id=p.id and l.movement_id=m->>'id'
 where p.status='completed' and c.status<>'cancelled' and m->>'unit'='kg' and m->>'load_basis'='total'
 and coalesce(p.results->(m->>'id')->>'dnf','false')<>'true'
), sets as (
 select lift,lift_date,weight,reps from completed where weight>0 and reps>0
 union all
 select lift,lift_date,(s->>'weight')::numeric,(s->>'reps')::numeric from completed
 cross join lateral jsonb_array_elements(case when jsonb_typeof(result->'sets')='array' then result->'sets' else '[]'::jsonb end)s
 where coalesce(s->>'dnf','false')<>'true' and s->>'weight' ~ '^[0-9]+([.][0-9]+)?$' and s->>'reps' ~ '^[0-9]+([.][0-9]+)?$'
), best as (
 select distinct on(lift) * from sets where weight>0 and reps>0 order by lift,weight desc,reps desc,lift_date desc
), maxes as (
 select distinct on(exercise_id) exercise_id lift,weight,measured_on lift_date,basis from public.group_strength_maxes,me
 where user_id=me.id and unit='kg' and load_basis='total' order by exercise_id,measured_on desc
), run as (
 select tt,rpe_only from private.incheon27,me where uid=me.id order by effective desc limit 1
)
select jsonb_build_object(
 'best',coalesce((select jsonb_object_agg(lift,to_jsonb(best)-'lift') from best where lift is not null),'{}'),
 'maxes',coalesce((select jsonb_object_agg(lift,to_jsonb(maxes)-'lift') from maxes),'{}'),
 'paces',public.group_my_sweat_paces(),
 'running',coalesce((select tt from run where not rpe_only and tt>0),
 (select average_pace_seconds from public.running_profiles where user_id=me.id and test_type='30_min_tt' and average_pace_seconds>0))
) from me where me.id is not null;
$$;
revoke all on function public.nolto_my_benchmarks() from public,anon;
grant execute on function public.nolto_my_benchmarks() to authenticated;