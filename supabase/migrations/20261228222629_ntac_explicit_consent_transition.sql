-- Enforce an explicit refusal/withdrawal immediately during staged rollout.
-- Legacy members with no recorded choice retain existing access until global cutover.
CREATE OR REPLACE FUNCTION private.ntac_check_account_request()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 if p.role='member' and path !~ '(^|/)profiles$|(^|/)rpc/(ntac_set_my_name|ntac_save_profile)$' and
 (exists(select 1 from private.ntac_withdrawal_requests where user_id=p.id) or ((select enabled from private.ntac_privacy_release where id) or exists(select 1 from private.ntac_privacy_preferences prior where prior.user_id=p.id)) and not exists(select 1 from private.ntac_privacy_preferences where user_id=p.id and health_consent and policy_version='2026-12-28.1')) then raise sqlstate 'PT428' using message='개인정보 안내와 건강정보 동의를 먼저 확인해 주세요.';end if;
end $function$
;
CREATE OR REPLACE FUNCTION private.ntac_require_health_consent()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare subject uuid; doc jsonb:=to_jsonb(new);
begin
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
 if subject is not null and (exists(select 1 from private.ntac_withdrawal_requests where user_id=subject) or ((select enabled from private.ntac_privacy_release where id) or exists(select 1 from private.ntac_privacy_preferences prior where prior.user_id=subject)) and not exists(select 1 from private.ntac_privacy_preferences where user_id=subject and health_consent and policy_version='2026-12-28.1')) then
 raise sqlstate 'PT428' using message='회원 본인의 건강정보 동의가 필요해요. 회원 앱에서 먼저 확인해 주세요.';
 end if;
 return new;
end $function$
;
notify pgrst,'reload schema';
