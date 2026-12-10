create table private.group_sweat_paces (
  user_id uuid not null references public.profiles(id) on delete cascade,
  machine text not null check (machine in ('RowErg','SkiErg','BikeErg','트레드밀')),
  seconds integer not null check (seconds between 30 and 1200),
  source text not null check (source in ('tt','steady')),
  primary key (user_id,machine)
);
alter table private.group_sweat_paces enable row level security;
revoke all on private.group_sweat_paces from public,anon,authenticated;

create function public.group_my_sweat_paces()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('machine',machine,'seconds',seconds,'source',source)), '[]'::jsonb)
  from private.group_sweat_paces where user_id=auth.uid()
$$;

create function public.group_save_sweat_paces(records jsonb)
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
    from jsonb_to_recordset(records) as x(machine text,seconds int,source text);
end $$;

-- These lines are written as readable program text so weekly publication,
-- templates and individual class edits all carry the same prescription.
create function private.group_sweat_rules(description text)
returns table(label text,machine text,delta int,rule_order bigint)
language sql immutable set search_path='' as $$
  select match[1],match[2],match[3]::integer,rule_order
  from regexp_matches(coalesce(description,''), '^페이스 · ([^·\r\n]{1,44}) · (RowErg|SkiErg|BikeErg|트레드밀) · TT ([+-][0-9]{1,2})초\r?$', 'gn')
    with ordinality as parsed(match,rule_order)
  order by rule_order
  limit 8
$$;

create function private.group_sweat_targets(description text, member_id uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'label',r.label,'machine',r.machine,
    'source',coalesce(b.source,case when run.seconds is not null then 'tt' end),
    'seconds',case when coalesce(b.seconds,run.seconds) is not null
      then greatest(30,coalesce(b.seconds,run.seconds)+case when b.source='steady' then greatest(0,r.delta) else r.delta end) end
  ) order by r.rule_order),'[]'::jsonb)
  from private.group_sweat_rules(description) r
  left join private.group_sweat_paces b on b.user_id=member_id and b.machine=r.machine
  left join lateral (
    select rp.average_pace_seconds::integer as seconds from public.running_profiles rp
    where rp.user_id=member_id and r.machine='트레드밀' and b.user_id is null and rp.average_pace_seconds between 30 and 1200
    limit 1
  ) run on true
$$;

create function public.group_my_sweat_targets(cid uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((select private.group_sweat_targets(c.description,auth.uid())
    from public.group_classes c
    where c.id=cid and c.class_type_id='gentle_sweat' and c.archived_at is null
      and c.status in ('published','open','live','ended') and private.group_access(c.id)), '[]'::jsonb)
$$;

revoke all on function private.group_sweat_rules(text),private.group_sweat_targets(text,uuid),
  public.group_my_sweat_paces(),public.group_save_sweat_paces(jsonb),public.group_my_sweat_targets(uuid) from public,anon,authenticated;
grant execute on function public.group_my_sweat_paces(),public.group_save_sweat_paces(jsonb),public.group_my_sweat_targets(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.group_live_display(display_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t private.group_display_tokens; w public.group_walls; c public.group_classes; mid text; mid_index integer;
begin
 if length(coalesce(display_token,''))<>72 then raise exception 'TV 연결 링크를 확인해 주세요.'; end if;
 select * into t from private.group_display_tokens where token_hash=encode(sha256(convert_to(display_token,'UTF8')),'hex') and not revoked and expires_at>now();
 if not found then raise exception 'TV 연결이 해제됐거나 만료됐어요. 관리자에게 새 링크를 요청해 주세요.'; end if;
 select * into w from public.group_walls where id=t.wall_id;
 c:=private.group_wall_class(w,now());
 if c.id=w.stopped_class_id then c:=null; end if;
 if c.id is not null then
   mid_index:=case when c.id=w.class_id then w.live_movement else 0 end;
   mid:=c.movements->mid_index->>'id';
 end if;
 return jsonb_build_object('kind',t.kind,'wall',w.title,'updated_at',now(),'movement_id',mid,'movement_index',mid_index,
 'timer_end',case when c.id=w.class_id then w.timer_end end,
 'timer_remaining',case when c.id=w.class_id then w.timer_remaining end,
 'class',case when c.id is null then null else jsonb_build_object('id',c.id,'title',c.title,'starts_at',c.starts_at,'status','live','duration_minutes',greatest(c.duration_minutes,60),'movements',coalesce((select jsonb_agg(jsonb_build_object('id',m->'id','label',m->'label','exercise_id',m->'exercise_id','kind',m->'kind','unit',m->'unit','load_basis',m->'load_basis','training_type',m->'training_type','prescription_mode',m->'prescription_mode','sets',m->'sets','target_reps',m->'target_reps') order by ord) from jsonb_array_elements(c.movements) with ordinality as elements(m,ord)),'[]'::jsonb),'program_version',c.program_version,'has_pace_targets',t.kind='recommendations' and c.class_type_id='gentle_sweat' and exists(select 1 from private.group_sweat_rules(c.description))) end,
 'heart_rates',case when t.kind='results' then coalesce((
   select jsonb_agg(jsonb_build_object(
     'id',encode(sha256(convert_to(w.id::text||h.user_id::text,'UTF8')),'hex'),
     'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),''),'멤버'),
     'widget_url',h.widget_url
   ) order by p.joined_at,h.user_id)
   from private.group_heart_rate_settings h
   join public.profiles pr on pr.id=h.user_id
   left join public.group_members g on g.user_id=h.user_id
   left join public.group_participants p on p.user_id=h.user_id and p.class_id=c.id and p.status='active'
   where (c.id is not null and p.id is not null and h.share_on_tv)
      or (c.id is null and h.share_outside_class)
 ),'[]'::jsonb) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null,'pace_targets',case when c.class_type_id='gentle_sweat' then private.group_sweat_targets(c.description,p.user_id) end) order by p.joined_at,p.id)
 from public.group_participants p join public.profiles pr on pr.id=p.user_id left join public.group_members g on g.user_id=p.user_id where t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed')),'[]'));
end $function$
;


revoke all on function public.group_live_display(text) from public, authenticated;
grant execute on function public.group_live_display(text) to anon;
notify pgrst,'reload schema';
