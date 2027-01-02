-- Separate write-free receiver credential. No pulse samples or BLE addresses on server.
create table private.ntac_receivers(
 wall uuid primary key references public.group_walls(id) on delete cascade,
 digest text not null unique, issued timestamptz not null default now()
);
create table private.ntac_watch_pairs(
 member uuid primary key references auth.users(id) on delete cascade,
 code_hash text unique, expires timestamptz, binding uuid unique,
 wall uuid references public.group_walls(id) on delete cascade
);
revoke all on private.ntac_receivers, private.ntac_watch_pairs from public, anon, authenticated;

create function public.ntac_station_key(wid uuid, enable_receiver boolean) returns text
language plpgsql security definer set search_path='' as $$
declare k text;
begin
 if auth.uid() is null or public.is_ntac_admin() is not true then raise exception '관리자 전용'; end if;
 delete from private.ntac_receivers where wall=wid;
 if enable_receiver then
  k:=encode(extensions.gen_random_bytes(32),'hex');
  insert into private.ntac_receivers(wall,digest) values(wid,encode(sha256(convert_to(k,'UTF8')),'hex'));
 end if;
 return k;
end $$;

create function public.ntac_my_watch(op text) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); pin text;
begin
 if u is null then raise exception '로그인 필요'; end if;
 if op='remove' then delete from private.ntac_watch_pairs where member=u; return 'off'; end if;
 if op='status' then
  return coalesce((select case when binding is not null then 'paired' when expires>now() then 'pending' else 'off' end from private.ntac_watch_pairs where member=u),'off');
 end if;
 if op<>'issue' or op is null or exists(select from private.ntac_withdrawal_requests where user_id=u)
 or not (exists(select from private.ntac_privacy_preferences where user_id=u and health_consent and policy_version='2026-12-28.1') or (not (select enabled from private.ntac_privacy_release where id) and not exists(select from private.ntac_privacy_preferences pref where pref.user_id=u)))
 then raise exception '개인정보 설정에서 건강정보 이용에 동의해 주세요.'; end if;
 pin:=encode(extensions.gen_random_bytes(6),'hex');
 insert into private.ntac_watch_pairs(member,code_hash,expires) values(u,encode(sha256(convert_to(pin,'UTF8')),'hex'),now()+interval '10 minutes')
 on conflict(member) do update set code_hash=excluded.code_hash,expires=excluded.expires,binding=null,wall=null;
 return pin;
end $$;

create function public.ntac_station(station_key text, pin text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w public.group_walls; c public.group_classes; paired uuid;
begin
 select g.* into w from public.group_walls g join private.ntac_receivers r on r.wall=g.id
 where r.digest=encode(sha256(convert_to(station_key,'UTF8')),'hex');
 if not found then raise exception '수신기 키 오류'; end if;
 if pin is not null then
  update private.ntac_watch_pairs a set binding=gen_random_uuid(),code_hash=null,expires=null,wall=w.id
  where a.code_hash=encode(sha256(convert_to(lower(trim(pin)),'UTF8')),'hex') and a.expires>now()
   and (exists(select from private.ntac_privacy_preferences h where h.user_id=a.member and h.health_consent and h.policy_version='2026-12-28.1') or (not (select enabled from private.ntac_privacy_release where id) and not exists(select from private.ntac_privacy_preferences pref where pref.user_id=a.member)))
   and not exists(select from private.ntac_withdrawal_requests d where d.user_id=a.member)
  returning binding into paired;
  if paired is null then raise exception '코드 만료 또는 사용됨'; end if;
  return jsonb_build_object('binding',paired);
 end if;
 c:=private.group_wall_class(w,now());
 if w.heart_rate_enabled is not true or c.id is null or c.id=w.stopped_class_id or c.starts_at>now() then return '{}'::jsonb; end if;
 return jsonb_build_object('session',c.id,'members',coalesce((
  select jsonb_object_agg(a.binding::text,coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),''),'회원'))
  from private.ntac_watch_pairs a
  join public.group_participants p on p.user_id=a.member and p.class_id=c.id and p.status='active'
  join public.group_members g on g.user_id=a.member and g.show_on_tv is true
  join public.profiles pr on pr.id=a.member
  where a.wall=w.id and a.binding is not null and not(a.member=any(w.heart_rate_hidden_members))
  and (exists(select from private.ntac_privacy_preferences h where h.user_id=a.member and h.health_consent and h.policy_version='2026-12-28.1') or (not (select enabled from private.ntac_privacy_release where id) and not exists(select from private.ntac_privacy_preferences pref where pref.user_id=a.member)))
  and not exists(select from private.ntac_withdrawal_requests d where d.user_id=a.member)
 ),'{}'::jsonb));
end $$;
revoke execute on function public.ntac_station_key(uuid,boolean),public.ntac_my_watch(text),public.ntac_station(text,text) from public,anon,authenticated;
grant execute on function public.ntac_station_key(uuid,boolean),public.ntac_my_watch(text) to authenticated;
grant execute on function public.ntac_station(text,text) to anon;
do $$
declare test_key text:=encode(extensions.gen_random_bytes(32),'hex'); v uuid;
begin
 select id into v from public.group_walls limit 1;
 if v is not null then
  insert into private.ntac_receivers(wall,digest) values(v,encode(sha256(convert_to(test_key,'UTF8')),'hex'));
  perform public.ntac_station(test_key);
  delete from private.ntac_receivers where wall=v;
 end if;
 if has_function_privilege('anon','public.ntac_my_watch(text)','EXECUTE') or has_function_privilege('authenticated','public.ntac_station(text,text)','EXECUTE') then raise exception 'invalid grants'; end if;
end $$;