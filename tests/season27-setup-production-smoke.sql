-- Run as a privileged maintenance session. All write-path tests immediately roll
-- back inside a PL/pgSQL subtransaction, leaving member and pending data intact.
do $$
declare u uuid; applicant uuid; owner_id uuid; req jsonb; submitted_at text; result jsonb;
 tt_payload jsonb:='{"freq":3,"days":0,"mins":0,"longest":0,"experienced":false,"rpe_only":false,"tt":6000,"setup_method":"tt","consent":true}';
 survey_payload jsonb:='{"freq":3,"days":0,"mins":0,"longest":0,"experienced":false,"rpe_only":false,"tt":null,"setup_method":"survey","survey_source":"manual","survey_answers":{"days":0,"continuous":35,"time":null},"consent":true}';
begin
 select uid into u from private.incheon27 where setup_review_required limit 1;
 if u is null then raise exception 'No pending recheck fixture (skip this live smoke after all members complete recheck)';end if;
 perform private.check_season27_setup(tt_payload,u);
 perform private.check_season27_setup(survey_payload,u);
 begin
  perform private.check_season27_setup(survey_payload-'setup_method',u);
  raise exception 'Missing method accepted' using errcode='XX000';
 exception when raise_exception then null;end;
 begin
  perform private.check_season27_setup(survey_payload-'survey_answers',u);
  raise exception 'Missing survey accepted' using errcode='XX000';
 exception when raise_exception then null;end;
 begin
  perform private.check_season27_setup(tt_payload||'{"tt":null}'::jsonb,u);
  raise exception 'Missing TT accepted' using errcode='XX000';
 exception when raise_exception then null;end;
 begin
  perform private.check_season27_setup(survey_payload||'{"days":4,"mins":35,"longest":35}'::jsonb,u);
  raise exception 'Inconsistent survey accepted' using errcode='XX000';
 exception when raise_exception then null;end;
 begin
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  req:=tt_payload||jsonb_build_object('action','season27','who',u,'day','2027-01-04');
  begin
   perform public.ntac_runs(req-'setup_method');
   raise exception 'Incomplete recheck accepted' using errcode='XX000';
  exception when raise_exception then null;end;
  result:=public.ntac_runs(req);
  if exists(select 1 from private.incheon27 where uid=u and setup_review_required) or
     not exists(select 1 from private.incheon27 where uid=u and setup_method='tt' and setup_confirmed_at is not null and setup_review_original is not null) or
     not exists(select 1 from public.profiles where id=u and ntac_enabled) then
    raise exception 'Recheck did not clear flag or preserve approval and original';
  end if;
  if not (result->>'seasonEligible')::boolean then raise exception 'Recheck lost season eligibility';end if;
  raise exception 'rollback fixture' using errcode='P0002';
 exception when no_data_found then null;end;
 if not exists(select 1 from private.incheon27 where uid=u and setup_review_required) then raise exception 'Smoke mutation leaked';end if;

 select p.id into applicant from public.profiles p where p.role='member' and private.can_join27(p.id)
  and not exists(select 1 from private.incheon27 i where i.uid=p.id)
  and not exists(select 1 from private.season27_pending s where s.uid=p.id) limit 1;
 select p.id into owner_id from public.profiles p where p.role='owner' and p.deleted_at is null limit 1;
 if applicant is null or owner_id is null then raise exception 'No eligible signup fixture';end if;
 begin
  perform set_config('request.jwt.claim.sub',applicant::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',applicant,'role','authenticated')::text,true);
  req:=survey_payload||'{"action":"apply"}'::jsonb;
  begin
   perform public.season27_gate(req-'survey_answers');
   raise exception 'Incomplete signup accepted' using errcode='XX000';
  exception when raise_exception then null;end;
  result:=public.season27_gate(req);
  if not (result->>'pending')::boolean then raise exception 'Valid zero-history survey rejected';end if;
  select submitted::text into submitted_at from private.season27_pending where uid=applicant and setup_method='survey' and setup_confirmed_at is not null;
  if submitted_at is null then raise exception 'Signup confirmation was not saved';end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  perform public.season27_gate(jsonb_build_object('action','approve','uid',applicant,'submitted',submitted_at));
  if not exists(select 1 from private.incheon27 where uid=applicant and setup_method='survey' and setup_confirmed_at is not null and not setup_review_required) then
   raise exception 'Approval did not preserve survey confirmation';end if;
  raise exception 'rollback fixture' using errcode='P0002';
 exception when no_data_found then null;end;
 if exists(select 1 from private.incheon27 where uid=applicant) or exists(select 1 from private.season27_pending where uid=applicant) then raise exception 'Signup smoke mutation leaked';end if;
end $$;
select 'required TT/survey, recheck, signup and approval passed (all test writes rolled back)' as result;
