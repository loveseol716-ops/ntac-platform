alter table private.garmin_pilot add column self_linked boolean not null default false;
alter table private.garmin_runs add column original_plan jsonb;
create table private.garmin_pending (
 uid uuid primary key references private.garmin_pilot(uid) on delete cascade,
 pending_id uuid unique not null default gen_random_uuid(), ref uuid not null, expires timestamptz not null default now()+interval '15 minutes'
);
alter table private.garmin_pending enable row level security;
revoke all on private.garmin_pending from public,anon,authenticated;
create function private.garmin_clear_pending() returns trigger language plpgsql security definer set search_path='' as $$
begin delete from vault.secrets where id=old.ref;return old;end$$;
create trigger clear_pending after delete on private.garmin_pending for each row execute function private.garmin_clear_pending();
select cron.schedule('ntac-garmin-expiry','*/5 * * * *','delete from private.garmin_pending where expires<now()');
create function private.garmin_clear_entry() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.original_plan is not null then
 update private.run_entries set meters=(old.original_plan->>'meters')::int,seconds=(old.original_plan->>'seconds')::int,kind=old.original_plan->>'kind',source27='plan' where id=old.entry_id and uid=old.uid and source27='watch';
 else
 delete from private.run_entries where id=old.entry_id and uid=old.uid and source27='watch';
 end if;
 return old;
end$$;
create trigger clear_import after delete on private.garmin_runs for each row execute function private.garmin_clear_entry();

create or replace function private.garmin_inserted() returns trigger language plpgsql security definer set search_path='' as $$
declare d date:=(new.start_at at time zone 'Asia/Seoul')::date; e private.run_entries; n int; linked uuid; prior jsonb;
begin
perform pg_advisory_xact_lock(hashtextextended(new.uid::text||d::text,0));
select count(*) into n from private.run_entries where uid=new.uid and coalesce(actual27,day)=d;
if n=1 then
select * into e from private.run_entries where uid=new.uid and coalesce(actual27,day)=d for update;
if e.source27='plan' then prior:=jsonb_build_object('meters',e.meters,'seconds',e.seconds,'kind',e.kind);
update private.run_entries set source27='watch',meters=new.meters,seconds=new.seconds,kind=new.kind where id=e.id returning id into linked;
end if;
elsif n=0 and not exists(select from private.run_entries where uid=new.uid and day=d and source27 is not null) then
insert into private.run_entries(uid,day,actual27,meters,seconds,kind,source27) values(new.uid,d,d,new.meters,new.seconds,new.kind,'watch') on conflict do nothing returning id into linked;
end if;
if linked is not null then update private.garmin_runs set entry_id=linked,original_plan=prior where uid=new.uid and activity=new.activity;end if;
return new;
end$$;

create or replace function public.ntac_garmin_pilot(op text,code_id uuid,info jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare x private.garmin_pilot; pending uuid;begin
if op='start' then
 update private.garmin_pilot set ticket=null,nonce=gen_random_uuid(),expires=now()+interval '20 minutes' where ticket=code_id and expires>now() returning * into strict x;
 return jsonb_build_object('state',x.nonce);
elsif op='finish' then
 update private.garmin_pilot set nonce=null,expires=null where nonce=code_id and expires>now() returning * into strict x;
 if coalesce(length(info->>'userId'),0)<1 or coalesce(length(info->'tokens'->>'access_token'),0)<10 or (info->'permissions'->'permissions' ? 'ACTIVITY_EXPORT') is not true then raise exception 'permission';end if;
 delete from private.garmin_pending where uid=x.uid;
 insert into private.garmin_pending(uid,ref) values(x.uid,vault.create_secret(info::text)) returning pending_id into pending;
 return jsonb_build_object('pending',pending);
end if;raise exception 'invalid';
end$$;
create function public.ntac_my_garmin(op text default 'status', pending uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); x private.garmin_pilot; info jsonb; last_run jsonb;
begin
if u is null or not exists(select from private.run_people where id=u and (ntac_enabled or role in ('owner','admin'))) then raise exception 'unauthorized';end if;
if op='disconnect' then delete from private.garmin_pilot where uid=u;return '{"connected":false}';end if;
if not exists(select from private.run_settings where uid=u) then return '{"consent":false}';end if;
if op='start' then
 insert into private.garmin_pilot(uid,ticket,expires) values(u,gen_random_uuid(),now()+interval '10 minutes')
 on conflict(uid) do update set ticket=excluded.ticket,nonce=null,expires=excluded.expires returning * into x;
 delete from private.garmin_pending where uid=u;
 return jsonb_build_object('ticket',x.ticket);
end if;
select * into x from private.garmin_pilot where uid=u for update;
if op='confirm' then
 select v.decrypted_secret::jsonb into info from private.garmin_pending a join vault.decrypted_secrets v on v.id=a.ref where a.uid=u and a.pending_id=pending and a.expires>now();
 if info is null then return '{"error":"expired"}';end if;
 if exists(select from private.garmin_pilot where provider_id=info->>'userId' and uid<>u) then delete from private.garmin_pending where uid=u;return '{"error":"linked"}';end if;
 if x.provider_id is distinct from info->>'userId' then
 delete from private.garmin_jobs where uid=u;
 delete from private.garmin_runs where uid=u;
 end if;
 delete from vault.secrets where id=x.token_ref;
 update private.garmin_pilot set provider_id=info->>'userId',permissions=info->'permissions',token_ref=vault.create_secret((info->'tokens')::text),connected_at=now(),self_linked=true where uid=u returning * into strict x;
 delete from private.garmin_pending where uid=u;
elsif op<>'status' then raise exception 'invalid';end if;
select jsonb_build_object('time',start_at,'meters',meters,'seconds',seconds,'visible',entry_id is not null) into last_run from private.garmin_runs where uid=u order by start_at desc limit 1;
return jsonb_build_object('connected',x.token_ref is not null,'self',x.self_linked,'latest',last_run,'since',x.connected_at);
end$$;
revoke all on function public.ntac_my_garmin(text,uuid) from public,anon;
grant execute on function public.ntac_my_garmin(text,uuid) to authenticated;