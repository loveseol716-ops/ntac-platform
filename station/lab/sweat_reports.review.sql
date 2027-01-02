-- Staging only. Explicit member consent, one reading per five-second slot.
create table private.sweat_consent (
 uid uuid primary key references auth.users(id) on delete cascade,
 maximum integer check(maximum between 1 and 255),
 since_ts timestamptz not null default now()
);
create table private.sweat_samples (
 uid uuid references private.sweat_consent(uid) on delete cascade,
 cid uuid references public.group_classes(id) on delete cascade,
 slot integer not null check(slot>=0), bpm integer check(bpm between 1 and 255) not null,
 maximum integer, primary key(uid,cid,slot)
);
revoke all on private.sweat_consent,private.sweat_samples from public,anon,authenticated;

create function public.sweat_preferences(opt boolean default null, max_hr integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception '로그인 필요'; end if;
 if opt is false then delete from private.sweat_consent where uid=u;
 elsif opt then
  if exists(select from private.ntac_withdrawal_requests where user_id=u) then raise exception '탈퇴 신청 중'; end if;
  insert into private.sweat_consent(uid,maximum) values(u,max_hr)
  on conflict(uid) do update set maximum=excluded.maximum;
 end if;
 return coalesce((select jsonb_build_object('enabled',true,'maximum',maximum) from private.sweat_consent where uid=u),'{"enabled":false}'::jsonb);
end $$;

-- Keep the existing roster function and its checks intact. Only return opaque
-- binding IDs for opt-ins. Verify the roster again before allowing each write.
create function public.sweat_station(station_key text, previous_session uuid default null, readings jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare roster jsonb; c public.group_classes; ids jsonb;
begin
 roster:=public.ntac_station(station_key,null);
 if roster->>'session' is null then return roster; end if;
 select * into c from public.group_classes where id=(roster->>'session')::uuid;
 if c.class_type_id not in ('bomb_sweat','gentle_sweat') or c.class_type_id is null then return roster; end if;
 select coalesce(jsonb_object_agg(a.binding::text,s.maximum),'{}') into ids
 from private.ntac_watch_pairs a join private.sweat_consent s on s.uid=a.member
 where (roster->'members') ? (a.binding::text) and s.since_ts<=now()-interval '5 seconds';
 if previous_session=c.id and now()>=c.starts_at and now()<c.starts_at+make_interval(mins=>c.duration_minutes) then
  insert into private.sweat_samples(uid,cid,slot,bpm,maximum)
  select a.member,c.id,floor(extract(epoch from (now()-c.starts_at))/5)::int,
    (readings->>a.binding::text)::integer,s.maximum
  from private.ntac_watch_pairs a join private.sweat_consent s on s.uid=a.member
  where ids ? a.binding::text and (readings->>a.binding::text) ~ '^[1-9][0-9]{0,2}$'
  on conflict do nothing;
 end if;
 return roster||jsonb_build_object('record',ids);
end $$;
create function public.sweat_reports(member_id uuid default null, class_id_filter uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=coalesce(member_id,auth.uid());
begin
 if auth.uid() is null or (u<>auth.uid() and public.is_ntac_admin() is not true) then raise exception '접근 권한 없음'; end if;
 if exists(select from private.ntac_privacy_preferences where user_id=u and health_consent is not true)
 or exists(select from private.ntac_withdrawal_requests where user_id=u) then return '[]'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc),'[]') from (
 select c.id,c.starts_at,c.title,c.class_type_id,c.duration_minutes,
 case when count(x.maximum)=count(*) and min(x.maximum)=max(x.maximum) then min(x.maximum) end as maximum,
 jsonb_object_agg(x.slot::text,x.bpm) as readings
 from private.sweat_samples x join public.group_classes c on c.id=x.cid
 where x.uid=u and (class_id_filter is null or c.id=class_id_filter)
 and c.status<>'cancelled' and now()>=c.starts_at+make_interval(mins=>c.duration_minutes)
 group by c.id order by c.starts_at desc limit 100) r);
end $$;
revoke execute on function public.sweat_preferences(boolean,integer),public.sweat_reports(uuid,uuid),public.sweat_station(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sweat_preferences(boolean,integer),public.sweat_reports(uuid,uuid) to authenticated;
grant execute on function public.sweat_station(text,uuid,jsonb) to anon;
