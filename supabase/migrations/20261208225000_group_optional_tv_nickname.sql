create or replace function public.group_set_privacy(display_name text, visible boolean)
returns void language plpgsql security definer set search_path='' as $$
declare nickname_value text := trim(coalesce(display_name,''));
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  if length(nickname_value)>30 then raise exception 'TV에 표시할 별명은 30자까지 입력할 수 있어요.'; end if;
  update public.group_members set nickname=nickname_value, show_on_tv=coalesce(visible,false),
    updated_at=now() where user_id=auth.uid();
  if not found then raise exception '그룹 참가 정보를 먼저 등록해 주세요.'; end if;
end $$;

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
 'class',case when c.id is null then null else jsonb_build_object('id',c.id,'title',c.title,'starts_at',c.starts_at,'status','live','duration_minutes',c.duration_minutes,'movements',coalesce((select jsonb_agg(jsonb_build_object('id',m->'id','label',m->'label','exercise_id',m->'exercise_id','kind',m->'kind','unit',m->'unit','load_basis',m->'load_basis','training_type',m->'training_type','prescription_mode',m->'prescription_mode','sets',m->'sets','target_reps',m->'target_reps') order by ord) from jsonb_array_elements(c.movements) with ordinality as elements(m,ord)),'[]'::jsonb),'program_version',c.program_version) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',g.nickname,'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null) order by p.joined_at,p.id)
 from public.group_participants p join public.group_members g on g.user_id=p.user_id where t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed') and g.active and g.show_on_tv),'[]'));
end $function$
;


revoke all on function public.group_live_display(text) from public, authenticated;
grant execute on function public.group_live_display(text) to anon;
notify pgrst,'reload schema';
