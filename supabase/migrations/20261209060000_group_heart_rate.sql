create table private.group_heart_rate_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  widget_url text not null check (widget_url ~ '^https://pulsoid[.]net/widget/view/[a-zA-Z0-9_-]{1,128}$'),
  share_on_tv boolean not null default false
);
alter table private.group_heart_rate_settings enable row level security;
revoke all on private.group_heart_rate_settings from public, anon, authenticated;

create function public.group_my_heart_rate()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((
    select jsonb_build_object('widget_url',widget_url,'share_on_tv',share_on_tv)
    from private.group_heart_rate_settings where user_id=auth.uid()
  ),jsonb_build_object('widget_url','','share_on_tv',false))
$$;

create function public.group_set_heart_rate(widget_url text, share_on_tv boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
  member_id uuid := auth.uid();
  clean_url text := split_part(split_part(trim(coalesce(widget_url,'')),'?',1),'#',1);
begin
  if member_id is null then raise exception '로그인이 필요해요.'; end if;
  clean_url:=regexp_replace(clean_url,'/$','');
  if clean_url='' then
    if share_on_tv then raise exception 'Pulsoid 위젯 링크를 입력해 주세요.'; end if;
    delete from private.group_heart_rate_settings where user_id=member_id;
    return;
  end if;
  if clean_url !~ '^https://pulsoid[.]net/widget/view/[a-zA-Z0-9_-]{1,128}$' then
    raise exception 'Pulsoid에서 복사한 심박 위젯 링크를 입력해 주세요.';
  end if;
  insert into private.group_heart_rate_settings(user_id,widget_url,share_on_tv)
  values(member_id,clean_url,coalesce(share_on_tv,false))
  on conflict(user_id) do update set widget_url=excluded.widget_url,share_on_tv=excluded.share_on_tv;
end $$;

revoke all on function public.group_my_heart_rate(),public.group_set_heart_rate(text,boolean) from public,anon;
grant execute on function public.group_my_heart_rate(),public.group_set_heart_rate(text,boolean) to authenticated;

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
 'heart_rates',case when t.kind='results' then coalesce((
   select jsonb_agg(jsonb_build_object(
     'id',p.id,
     'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),''),'멤버'),
     'widget_url',h.widget_url
   ) order by p.joined_at,p.id)
   from public.group_participants p
   join private.group_heart_rate_settings h on h.user_id=p.user_id and h.share_on_tv
   join public.profiles pr on pr.id=p.user_id
   left join public.group_members g on g.user_id=p.user_id
   where p.class_id=c.id and p.status='active'
 ),'[]'::jsonb) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null) order by p.joined_at,p.id)
 from public.group_participants p join public.profiles pr on pr.id=p.user_id left join public.group_members g on g.user_id=p.user_id where t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed')),'[]'));
end $function$
;


revoke all on function public.group_live_display(text) from public, authenticated;
grant execute on function public.group_live_display(text) to anon;
notify pgrst,'reload schema';
