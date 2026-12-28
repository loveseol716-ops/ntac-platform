-- Preserve pre-transition TV behavior only for legacy members without a recorded choice.
-- Explicit TV hiding or health refusal must not leak through either live or legacy endpoint.
CREATE OR REPLACE FUNCTION public.group_display(display_token text)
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
 select * into c from public.group_classes where id=private.group_display_class();
 if c.id is not null and jsonb_array_length(c.movements)>0 then
  mid_index:=mod(floor(greatest(0,extract(epoch from (now()-c.starts_at)))/20)::bigint,jsonb_array_length(c.movements))::integer;
  mid:=c.movements->mid_index->>'id';
 end if;
 return jsonb_build_object('kind',t.kind,'wall',w.title,'updated_at',now(),'movement_id',mid,'movement_index',mid_index,'automatic',true,
 'class',case when c.id is null then null else jsonb_build_object('id',c.id,'title',c.title,'starts_at',c.starts_at,'status',private.group_class_phase(c.status,c.starts_at,c.duration_minutes),'duration_minutes',c.duration_minutes,'movements',c.movements,'program_version',c.program_version) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',g.nickname,'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',case when t.kind='results' then p.results else null end) order by p.joined_at)
 from public.group_participants p join public.group_members g on g.user_id=p.user_id where p.class_id=c.id and p.status in ('active','completed') and (exists(select 1 from private.ntac_privacy_preferences cp where cp.user_id=p.user_id and cp.health_consent and cp.policy_version='2026-12-28.1') or (not (select enabled from private.ntac_privacy_release where id) and not exists(select 1 from private.ntac_privacy_preferences pref where pref.user_id=p.user_id))) and not exists(select 1 from private.ntac_withdrawal_requests wr where wr.user_id=p.user_id) and g.show_on_tv and length(trim(g.nickname))>0),'[]'));
end $function$
;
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
   left join public.group_participants p on p.user_id=h.user_id and p.class_id=c.id and p.status in ('active','completed')
   where (exists(select 1 from private.ntac_privacy_preferences cp where cp.user_id=h.user_id and cp.health_consent and cp.policy_version='2026-12-28.1') or (not (select enabled from private.ntac_privacy_release where id) and not exists(select 1 from private.ntac_privacy_preferences pref where pref.user_id=h.user_id))) and not exists(select 1 from private.ntac_withdrawal_requests wr where wr.user_id=h.user_id) and w.heart_rate_enabled and not (h.user_id=any(w.heart_rate_hidden_members))
     and ((c.id is not null and p.id is not null and h.share_on_tv)
      or (c.id is null and w.heart_rate_outside_class and h.share_outside_class))
 ),'[]'::jsonb) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null,'pace_targets',case when c.class_type_id='gentle_sweat' then private.group_sweat_targets(c.description,p.user_id) end) order by p.joined_at,p.id)
 from public.group_participants p join public.profiles pr on pr.id=p.user_id left join public.group_members g on g.user_id=p.user_id where (coalesce(g.show_on_tv,false) or (not (select enabled from private.ntac_privacy_release where id) and not exists(select 1 from private.ntac_privacy_preferences pref where pref.user_id=p.user_id))) and (exists(select 1 from private.ntac_privacy_preferences cp where cp.user_id=p.user_id and cp.health_consent and cp.policy_version='2026-12-28.1') or (not (select enabled from private.ntac_privacy_release where id) and not exists(select 1 from private.ntac_privacy_preferences pref where pref.user_id=p.user_id))) and not exists(select 1 from private.ntac_withdrawal_requests wr where wr.user_id=p.user_id) and t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed')),'[]'));
end $function$
;
notify pgrst,'reload schema';
