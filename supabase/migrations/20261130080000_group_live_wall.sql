alter table public.group_walls
  add column live_until timestamptz,
  add column live_movement integer not null default 0,
  add column timer_end timestamptz,
  add column timer_remaining integer;

create function public.group_live_wall(wid uuid, cid uuid, action text, seconds integer default 0)
returns void language plpgsql security definer set search_path='' as $$
declare wall public.group_walls; program public.group_classes; current_time_at timestamptz := clock_timestamp();
begin
  if auth.uid() is null or not public.is_ntac_admin() then
    raise exception 'TV 제어는 관리자만 할 수 있어요.';
  end if;
  select * into wall from public.group_walls where id=wid for update;
  if not found then raise exception 'TV 연결을 확인해 주세요.'; end if;
  if action='stop' then
    update public.group_walls set class_id=null, live_until=null, timer_end=null, timer_remaining=null, updated_at=current_time_at where id=wid;
    return;
  end if;
  select * into program from public.group_classes where id=cid and archived_at is null and status in ('published','open','live');
  if not found then raise exception '공개된 수업을 선택해 주세요.'; end if;
  if action='start' then
    if current_time_at < program.starts_at - interval '30 minutes'
       or current_time_at >= program.starts_at + make_interval(mins=>program.duration_minutes) then
      raise exception '수업 시작 30분 전부터 예정 종료 시각까지 송출을 시작할 수 있어요.';
    end if;
    update public.group_walls set class_id=cid, live_movement=0,
      live_until=program.starts_at+make_interval(mins=>program.duration_minutes)+interval '30 minutes',
      timer_end=null, timer_remaining=null, updated_at=current_time_at where id=wid;
    return;
  end if;
  if wall.class_id is distinct from cid or wall.live_until is null or wall.live_until<=current_time_at then
    raise exception '이 수업의 송출을 먼저 시작해 주세요.';
  end if;
  case action
    when 'previous', 'next' then
      wall.live_movement:=greatest(0,least(jsonb_array_length(program.movements)-1,
        wall.live_movement+case when action='next' then 1 else -1 end));
    when 'timer' then
      if seconds is null or seconds not between 1 and 7200 then raise exception '타이머는 1초~120분으로 설정해 주세요.'; end if;
      wall.timer_end:=current_time_at+make_interval(secs=>seconds);
      wall.timer_remaining:=null;
    when 'pause' then
      if wall.timer_end is not null then
        wall.timer_remaining:=greatest(0,ceil(extract(epoch from wall.timer_end-current_time_at))::integer);
        wall.timer_end:=null;
      end if;
    when 'resume' then
      if wall.timer_remaining>0 then
        wall.timer_end:=current_time_at+make_interval(secs=>wall.timer_remaining);
        wall.timer_remaining:=null;
      end if;
    else raise exception '지원하지 않는 TV 조작이에요.';
  end case;
  update public.group_walls set live_movement=wall.live_movement, timer_end=wall.timer_end,
    timer_remaining=wall.timer_remaining, updated_at=current_time_at where id=wid;
end $$;

revoke all on function public.group_live_wall(uuid,uuid,text,integer) from public, anon;
grant execute on function public.group_live_wall(uuid,uuid,text,integer) to authenticated;

CREATE FUNCTION public.group_live_display(display_token text)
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
 select * into c from public.group_classes
 where id=w.class_id and w.live_until>now() and archived_at is null and status in ('published','open','live');
 if c.id is not null then
   mid_index:=w.live_movement;
   mid:=c.movements->mid_index->>'id';
 end if;
 return jsonb_build_object('kind',t.kind,'wall',w.title,'updated_at',now(),'movement_id',mid,'movement_index',mid_index,
 'timer_end',case when c.id is not null then w.timer_end end,
 'timer_remaining',case when c.id is not null then w.timer_remaining end,
 'class',case when c.id is null then null else jsonb_build_object('id',c.id,'title',c.title,'starts_at',c.starts_at,'status','live','duration_minutes',c.duration_minutes,'movements',coalesce((select jsonb_agg(jsonb_build_object('id',m->'id','label',m->'label','exercise_id',m->'exercise_id','kind',m->'kind','unit',m->'unit','load_basis',m->'load_basis','training_type',m->'training_type','prescription_mode',m->'prescription_mode','sets',m->'sets','target_reps',m->'target_reps') order by ord) from jsonb_array_elements(c.movements) with ordinality as elements(m,ord)),'[]'::jsonb),'program_version',c.program_version) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',g.nickname,'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null) order by p.joined_at)
 from public.group_participants p join public.group_members g on g.user_id=p.user_id where t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed') and g.active and g.show_on_tv and length(trim(g.nickname))>0),'[]'));
end $function$
;


revoke all on function public.group_live_display(text) from public, authenticated;
grant execute on function public.group_live_display(text) to anon;
notify pgrst,'reload schema';
