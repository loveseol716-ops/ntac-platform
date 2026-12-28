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
 from public.group_participants p join public.group_members g on g.user_id=p.user_id where p.class_id=c.id and p.status in ('active','completed') and (not (select enabled from private.ntac_privacy_release where id) or exists(select 1 from private.ntac_privacy_preferences cp where cp.user_id=p.user_id and cp.health_consent and cp.policy_version='2026-12-28.1')) and not exists(select 1 from private.ntac_withdrawal_requests wr where wr.user_id=p.user_id) and g.show_on_tv and length(trim(g.nickname))>0),'[]'));
end $function$
;
alter function public.update_running_profile_timestamp() set search_path='';
notify pgrst,'reload schema';
