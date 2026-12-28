-- Additive deployment: enforcement stays off until the new frontend is verified.
create table private.ntac_privacy_release (id boolean primary key default true check(id), enabled boolean not null default false);
insert into private.ntac_privacy_release(id) values(true);
create table private.ntac_privacy_preferences (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 policy_version text not null, health_consent boolean not null,
 accepted_at timestamptz not null default now(), health_decided_at timestamptz not null default now()
);
create table private.ntac_withdrawal_requests (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 requested_at timestamptz not null default now()
);
-- A shared Auth identity can remain for a separate event service, not for NTAC.
create table private.ntac_withdrawn_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 withdrawn_at timestamptz not null default now()
);
alter table private.ntac_privacy_release enable row level security;
alter table private.ntac_privacy_preferences enable row level security;
alter table private.ntac_withdrawal_requests enable row level security;
alter table private.ntac_withdrawn_accounts enable row level security;
revoke all on private.ntac_privacy_release,private.ntac_privacy_preferences,private.ntac_withdrawal_requests,private.ntac_withdrawn_accounts from public,anon,authenticated;

create function private.ntac_privacy_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare pref private.ntac_privacy_preferences; staff boolean;
begin
 if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
 select role in ('owner','admin','coach') into staff from public.profiles where id=auth.uid() and deleted_at is null;
 select * into pref from private.ntac_privacy_preferences where user_id=auth.uid();
 return jsonb_build_object('enabled',(select enabled from private.ntac_privacy_release where id), 'staff',coalesce(staff,false),
 'policy_version',pref.policy_version,'health_consent',coalesce(pref.health_consent,false),'accepted_at',pref.accepted_at,
 'withdrawal_requested',exists(select 1 from private.ntac_withdrawal_requests where user_id=auth.uid()));
end $$;
create function public.ntac_privacy_status() returns jsonb language sql security invoker set search_path='' as $$select private.ntac_privacy_status();$$;

create function private.ntac_accept_privacy(policy_version text, health_consent boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and deleted_at is null) then raise exception '이용 가능한 계정이 없어요.';end if;
 if policy_version is distinct from '2026-12-28.1' or health_consent is null then raise exception '최신 안내와 건강정보 선택을 확인해 주세요.';end if;
 if exists(select 1 from private.ntac_withdrawal_requests where user_id=auth.uid()) then raise exception '탈퇴 요청 처리 중입니다. 문의처로 연락해 주세요.';end if;
 if not exists(select 1 from private.ntac_privacy_preferences where user_id=auth.uid()) then
 update public.group_members set show_on_tv=false where user_id=auth.uid();
 delete from private.group_heart_rate_settings where user_id=auth.uid();
 end if;
 insert into private.ntac_privacy_preferences(user_id,policy_version,health_consent) values(auth.uid(),policy_version,health_consent)
 on conflict(user_id) do update set policy_version=excluded.policy_version,health_consent=excluded.health_consent,accepted_at=now(),health_decided_at=now();
 if not health_consent then
 update public.group_members set show_on_tv=false where user_id=auth.uid();
 delete from private.group_heart_rate_settings where user_id=auth.uid();
 end if;
end $$;
create function public.ntac_accept_privacy(policy_version text, health_consent boolean) returns void language sql security invoker set search_path='' as $$select private.ntac_accept_privacy(policy_version,health_consent);$$;

create function private.ntac_request_withdrawal(confirm_email text) returns void language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
 select * into p from public.profiles where id=auth.uid() for update;
 if auth.uid() is null or p.id is null or p.deleted_at is not null or p.role<>'member' then raise exception '일반 회원 계정에서 요청해 주세요.';end if;
 if nullif(trim(confirm_email),'') is null or lower(trim(confirm_email)) is distinct from lower(trim(p.email)) then raise exception '본인 이메일을 정확히 입력해 주세요.';end if;
 insert into private.ntac_withdrawal_requests(user_id) values(p.id) on conflict do nothing;
 update private.ntac_privacy_preferences set health_consent=false,health_decided_at=now() where user_id=p.id;
 -- Stop public TV sharing immediately; the request screen remains accessible.
 update public.group_members set show_on_tv=false where user_id=p.id;
 delete from private.group_heart_rate_settings where user_id=p.id;
end $$;
create function public.ntac_request_withdrawal(confirm_email text) returns void language sql security invoker set search_path='' as $$select private.ntac_request_withdrawal(confirm_email);$$;

create function private.ntac_privacy_admin_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role in ('owner','admin') and deleted_at is null) then raise exception '관리자 권한이 필요해요.';end if;
 return jsonb_build_object('requests',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'full_name',p.full_name,'requested_at',r.requested_at) order by r.requested_at) from private.ntac_withdrawal_requests r join public.profiles p on p.id=r.user_id),'[]'::jsonb),
 'retries','[]'::jsonb);
end $$;
create function public.ntac_privacy_admin_queue() returns jsonb language sql security invoker set search_path='' as $$select private.ntac_privacy_admin_queue();$$;

-- All deletions below run in one transaction. Unexpected FKs fail the entire
-- operation, preserving the profile and its records rather than half-erasing it.
create function private.ntac_erase_member_data(target_id uuid, confirm_email text, review_confirmed boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.profiles; rel record; has_shared boolean:=false; hit boolean; staff_id uuid:=auth.uid();
begin
 if not exists(select 1 from public.profiles where id=staff_id and role in ('owner','admin') and deleted_at is null) then raise exception '관리자 권한이 필요해요.';end if;
 if target_id is null or target_id=staff_id or review_confirmed is distinct from true then raise exception '본인 확인·보존자료 검토를 완료해 주세요.';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_id::text,0));
 -- Lock Auth while checking external references so a new external FK cannot
 -- race with Auth deletion after NTAC erasure.
 perform 1 from auth.users where id=target_id for update;
 select * into p from public.profiles where id=target_id for update;
 if p.id is null or p.role<>'member' then raise exception '일반 회원 계정만 삭제할 수 있어요.';end if;
 if nullif(trim(confirm_email),'') is null or lower(trim(confirm_email)) is distinct from lower(trim(p.email)) then raise exception '회원 이메일을 정확히 입력해 주세요.';end if;
 -- Do not delete a former coach's classes or other members' assignments.
 if exists(select 1 from public.group_classes where coach_id=target_id or created_by=target_id)
 or exists(select 1 from public.pt_slots where coach_id=target_id)
 or exists(select 1 from public.pt_availability_defaults where coach_id=target_id)
 or exists(select 1 from public.pt_members where coach_id=target_id)
 or exists(select 1 from public.pt_sessions where coach_id=target_id)
 or exists(select 1 from public.profiles where assigned_coach_id=target_id) then raise exception '이 회원의 운영자·코치 배정을 먼저 변경해 주세요.';end if;
 delete from public.pt_pass_events where package_id in(select k.id from public.pt_packages k join public.pt_members m on m.id=k.member_id where m.profile_id=target_id);
 update public.pt_pass_events set actor_id=null,details='{}' where actor_id=target_id;
 delete from public.pt_session_audit where actor_id=target_id or session_id in(select s.id from public.pt_sessions s join public.pt_members m on m.id=s.member_id where m.profile_id=target_id);
 delete from public.pt_session_private where member_id in(select id from public.pt_members where profile_id=target_id);
 delete from public.pt_assessments where member_id in(select id from public.pt_members where profile_id=target_id);
 delete from public.pt_sessions where member_id in(select id from public.pt_members where profile_id=target_id);
 delete from public.pt_packages where member_id in(select id from public.pt_members where profile_id=target_id);
 delete from public.pt_members where profile_id=target_id;
 delete from public.group_audit where actor_id=target_id or participant_id in(select id from public.group_participants where user_id=target_id);
 delete from public.group_last_sets where user_id=target_id;
 delete from public.group_participants where user_id=target_id;
 delete from public.group_baselines where user_id=target_id;
 delete from public.group_strength_maxes where user_id=target_id;
 delete from public.group_members where user_id=target_id;
 -- Nullable authorship fields on unrelated retained records carry no subject data.
 update public.member_program_overrides set created_by=null where created_by=target_id;
 update public.body_composition_records set created_by=null where created_by=target_id;
 update public.weekly_athlete_reports set reviewed_by=null where reviewed_by=target_id;
 update public.weekly_programs set created_by=null where created_by=target_id;
 update public.community_events set created_by=null where created_by=target_id;
 update public.reviewer_enrollments set created_by=null where created_by=target_id;
 update public.profiles set deleted_by=null where deleted_by=target_id;
 -- Remaining owned records (including health, run trainer, reviewer and private
 -- heart-rate settings) use the verified ON DELETE CASCADE profile relationships.
 delete from public.profiles where id=target_id;
 -- Retain Auth ONLY if a separate app still references this identity. Do not
 -- examine or delete that app's records. An unknown external FK also preserves it.
 for rel in select n.nspname,c.relname,a.attname from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum=k.conkey[1]
 where k.contype='f' and k.confrelid='auth.users'::regclass and array_length(k.conkey,1)=1 and n.nspname in ('public','private') and c.relname<>'ntac_withdrawn_accounts' loop
 execute format('select exists(select 1 from %I.%I where %I=$1)',rel.nspname,rel.relname,rel.attname) into hit using target_id;
 has_shared:=has_shared or hit;
 end loop;
 if exists(select 1 from storage.objects where owner_id=target_id::text) then has_shared:=true;end if;
 if has_shared then
 insert into private.ntac_withdrawn_accounts(user_id) values(target_id) on conflict do nothing;
 else
 delete from auth.users where id=target_id;
 end if;
 return jsonb_build_object('shared_auth',has_shared,'data_erased',true);
end $$;
create function public.ntac_erase_member_data(target_id uuid, confirm_email text, review_confirmed boolean) returns jsonb language sql security invoker set search_path='' as $$select private.ntac_erase_member_data(target_id,confirm_email,review_confirmed);$$;

-- Database-level consent guard: stops writes from old clients and coach RPCs,
-- not just from the consent screen. Leave deletion available for rights requests.
create function private.ntac_require_health_consent() returns trigger language plpgsql security definer set search_path='' as $$
declare subject uuid; doc jsonb:=to_jsonb(new);
begin
 if not (select enabled from private.ntac_privacy_release where id) then return new;end if;
 if tg_op='UPDATE' and doc - array['created_by','reviewed_by','updated_at'] = to_jsonb(old) - array['created_by','reviewed_by','updated_at'] then return new;end if;
 if tg_argv[0] in ('profile_health','pt_member_health') then
 if tg_argv[0]='profile_health' then
 subject:=(doc->>'id')::uuid;
 if tg_op='UPDATE' and (doc->'training_goal',doc->'training_experience') is not distinct from (to_jsonb(old)->'training_goal',to_jsonb(old)->'training_experience') then return new;end if;
 if coalesce(doc->>'training_goal','')='' and coalesce(doc->>'training_experience','')='' then return new;end if;
 else
 subject:=(doc->>'profile_id')::uuid;
 if tg_op='UPDATE' and (doc->'goal',doc->'experience',doc->'profile_id') is not distinct from (to_jsonb(old)->'goal',to_jsonb(old)->'experience',to_jsonb(old)->'profile_id') then return new;end if;
 if coalesce(doc->>'goal','')='' and coalesce(doc->>'experience','')='' then return new;end if;
 end if;
 elsif tg_argv[0]='pt' then select profile_id into subject from public.pt_members where id=(doc->>'member_id')::uuid;
 else subject:=(doc->>tg_argv[0])::uuid;end if;
 if subject is not null and (exists(select 1 from private.ntac_withdrawal_requests where user_id=subject) or not exists(select 1 from private.ntac_privacy_preferences where user_id=subject and health_consent and policy_version='2026-12-28.1')) then
 raise sqlstate 'PT428' using message='회원 본인의 건강정보 동의가 필요해요. 회원 앱에서 먼저 확인해 주세요.';
 end if;
 return new;
end $$;
do $$ declare t text;begin
 foreach t in array array['body_composition_records','daily_checkins','running_profiles','run_trainer_records','workout_records','weekly_athlete_reports','member_program_overrides','group_participants','group_baselines','group_strength_maxes','group_last_sets'] loop
 execute format('create trigger ntac_health_consent before insert or update on public.%I for each row execute function private.ntac_require_health_consent(''user_id'')',t);
 end loop;
 foreach t in array array['pt_sessions','pt_session_private','pt_assessments'] loop
 execute format('create trigger ntac_health_consent before insert or update on public.%I for each row execute function private.ntac_require_health_consent(''pt'')',t);
 end loop;
 create trigger ntac_health_consent before insert or update on public.profiles for each row execute function private.ntac_require_health_consent('profile_health');
 create trigger ntac_health_consent before insert or update on public.pt_members for each row execute function private.ntac_require_health_consent('pt_member_health');
 create trigger ntac_health_consent before insert or update on private.group_sweat_paces for each row execute function private.ntac_require_health_consent('user_id');
 create trigger ntac_health_consent before insert or update on private.group_sweat_threshold_overrides for each row execute function private.ntac_require_health_consent('user_id');
 create trigger ntac_health_consent before insert or update on private.group_heart_rate_settings for each row execute function private.ntac_require_health_consent('user_id');
end $$;

create or replace function private.ntac_check_account_request() returns void language plpgsql stable security definer set search_path='' as $$
declare p public.profiles; path text:=coalesce(current_setting('request.path',true),''); is_ntac boolean;
begin
 if auth.uid() is null then return;end if;
 is_ntac:=path ~ '(^|/)(profiles|body_composition_records|daily_checkins|running_profiles|run_trainer_records|workout_records|weekly_athlete_reports|member_program_overrides|coach_session_requests|purchase_inquiries|community_[^/]*|group_[^/]*|pt_[^/]*|reviewer_[^/]*|weekly_programs)$' or path ~ '(^|/)rpc/(ntac_|group_|pt_|reviewer_)';
 if not is_ntac then return;end if;
 if not exists(select 1 from auth.users where id=auth.uid()) then raise sqlstate 'PT403' using message='삭제된 로그인 계정입니다.';end if;
 if exists(select 1 from private.ntac_withdrawn_accounts where user_id=auth.uid()) then raise sqlstate 'PT403' using message='NTAC 탈퇴가 처리된 계정입니다.';end if;
 select * into p from public.profiles where id=auth.uid();
 if p.deleted_at is not null then raise sqlstate 'PT403' using message='삭제된 NTAC 계정입니다.';end if;
 if path ~ '(^|/)rpc/ntac_(privacy_status|accept_privacy|request_withdrawal)$' then return;end if;
 if p.id is not null and not private.ntac_valid_member_name(p.full_name) and path !~ '(^|/)profiles$|(^|/)rpc/(ntac_set_my_name|ntac_save_profile)$' then raise sqlstate 'PT428' using message='이름을 먼저 입력해 주세요.';end if;
 if (select enabled from private.ntac_privacy_release where id) and p.role='member' and path !~ '(^|/)profiles$|(^|/)rpc/(ntac_set_my_name|ntac_save_profile)$' and
 (exists(select 1 from private.ntac_withdrawal_requests where user_id=p.id) or not exists(select 1 from private.ntac_privacy_preferences where user_id=p.id and health_consent and policy_version='2026-12-28.1')) then raise sqlstate 'PT428' using message='개인정보 안내와 건강정보 동의를 먼저 확인해 주세요.';end if;
end $$;

-- No new private helper inherits PUBLIC EXECUTE; expose only checked wrappers.
do $$ declare f record;begin
 for f in select p.oid::regprocedure as sig,n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname in ('ntac_privacy_status','ntac_accept_privacy','ntac_request_withdrawal','ntac_privacy_admin_queue','ntac_erase_member_data','ntac_require_health_consent') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.sig);
 if f.proname<>'ntac_require_health_consent' then execute format('grant execute on function %s to authenticated',f.sig);end if;
 end loop;
end $$;
notify pgrst,'reload schema';

-- TV payload respects the member choice and current consent, including old clients.
alter table public.group_members alter column show_on_tv set default false;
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
   where (not (select enabled from private.ntac_privacy_release where id) or exists(select 1 from private.ntac_privacy_preferences cp where cp.user_id=h.user_id and cp.health_consent and cp.policy_version='2026-12-28.1')) and not exists(select 1 from private.ntac_withdrawal_requests wr where wr.user_id=h.user_id) and w.heart_rate_enabled and not (h.user_id=any(w.heart_rate_hidden_members))
     and ((c.id is not null and p.id is not null and h.share_on_tv)
      or (c.id is null and w.heart_rate_outside_class and h.share_outside_class))
 ),'[]'::jsonb) end,
 'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(nullif(trim(g.nickname),''),nullif(trim(pr.full_name),'')),'status',p.status,'difficulty',p.difficulty,'finalized',p.finalized,
 'recommendations',case when t.kind='recommendations' then (select jsonb_object_agg(k,jsonb_build_object('weight',v->'weight','source',v->'source','sets',(select jsonb_agg(jsonb_build_object('weight',ss->'weight','reps',ss->'reps','rir',ss->'rir','source',ss->'source')) from jsonb_array_elements(coalesce(v->'sets','[]')) ss))) from jsonb_each(p.recommendations) x(k,v)) else null end,
 'results',null,'pace_targets',case when c.class_type_id='gentle_sweat' then private.group_sweat_targets(c.description,p.user_id) end) order by p.joined_at,p.id)
 from public.group_participants p join public.profiles pr on pr.id=p.user_id left join public.group_members g on g.user_id=p.user_id where coalesce(g.show_on_tv,false) and (not (select enabled from private.ntac_privacy_release where id) or exists(select 1 from private.ntac_privacy_preferences cp where cp.user_id=p.user_id and cp.health_consent and cp.policy_version='2026-12-28.1')) and not exists(select 1 from private.ntac_withdrawal_requests wr where wr.user_id=p.user_id) and t.kind='recommendations' and p.class_id=c.id and p.status in ('active','completed')),'[]'));
end $function$
;
