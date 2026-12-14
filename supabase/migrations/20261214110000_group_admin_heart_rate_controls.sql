alter table public.group_walls
 add column heart_rate_enabled boolean not null default true,
 add column heart_rate_outside_class boolean not null default false,
 add column heart_rate_hidden_members uuid[] not null default '{}';

create function public.group_admin_heart_rates(wid uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_ntac_admin() then raise exception '관리자만 사용할 수 있어요.'; end if;
 if not exists(select 1 from public.group_walls where id=wid) then raise exception 'TV 연결을 확인해 주세요.'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',h.user_id,'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(p.full_name),''),'멤버')) order by p.full_name,h.user_id)
 from private.group_heart_rate_settings h join public.profiles p on p.id=h.user_id
 left join public.group_members g on g.user_id=h.user_id where h.share_on_tv or h.share_outside_class),'[]'::jsonb);
end $$;
create function public.group_control_heart_rates(wid uuid, mode text default null, member_id uuid default null, hidden boolean default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_ntac_admin() then raise exception '관리자만 사용할 수 있어요.'; end if;
 perform 1 from public.group_walls where id=wid for update;
 if not found then raise exception 'TV 연결을 확인해 주세요.'; end if;
 if mode is not null then
   if mode not in ('off','class_only','outside_class') then raise exception '표시 설정을 확인해 주세요.'; end if;
   update public.group_walls set heart_rate_enabled=mode<>'off',heart_rate_outside_class=mode='outside_class',updated_at=now() where id=wid;
 elsif member_id is not null and hidden is not null then
   update public.group_walls set heart_rate_hidden_members=case when hidden then array_append(array_remove(heart_rate_hidden_members,member_id),member_id) else array_remove(heart_rate_hidden_members,member_id) end,updated_at=now() where id=wid;
 else raise exception '표시 설정을 확인해 주세요.';
 end if;
end $$;
revoke all on function public.group_admin_heart_rates(uuid),public.group_control_heart_rates(uuid,text,uuid,boolean) from public,anon;
grant execute on function public.group_admin_heart_rates(uuid),public.group_control_heart_rates(uuid,text,uuid,boolean) to authenticated;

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
   where w.heart_rate_enabled and not (h.user_id=any(w.heart_rate_hidden_members))
     and ((c.id is not null and p.id is not null and h.share_on_tv)
      or (c.id is null and w.heart_rate_outside_class and h.share_outside_class))
 ),'[]'::jsonb) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null,'pace_targets',case when c.class_type_id='gentle_sweat' then private.group_sweat_targets(c.description,p.user_id) end) order by p.joined_at,p.id)
 from public.group_participants p join public.profiles pr on pr.id=p.user_id left join public.group_members g on g.user_id=p.user_id where t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed')),'[]'));
end $function$
;
notify pgrst,'reload schema';
