do $patch$
declare body text:=pg_get_functiondef('public.ntac_runs(jsonb)'::regprocedure);
begin
 if strpos(body,$a$ 'seasonEligible',$a$)=0 then raise exception 'unexpected ntac_runs definition';end if;
 body:=replace(body,$a$ 'seasonEligible',$a$,$b$ 'early27',(who=me and opt.uid is not null and exists(select from private.run_people p where p.id=me and p.role='owner' and p.ntac_enabled) and wk=date '2027-01-04' and today>=date '2026-12-31'),
 'seasonEligible',$b$);
 if strpos(body,$a$coalesce((payload->>'actual27')::date,d)<date '2027-01-04'$a$)=0 then raise exception 'unexpected ntac_runs definition';end if;
 body:=replace(body,$a$coalesce((payload->>'actual27')::date,d)<date '2027-01-04'$a$,$b$coalesce((payload->>'actual27')::date,d)<(case when (who=me and opt.uid is not null and exists(select from private.run_people p where p.id=me and p.role='owner' and p.ntac_enabled) and wk=date '2027-01-04' and today>=date '2026-12-31') then date '2026-12-31' else date '2027-01-04' end)$b$);
 if strpos(body,$a$   or not exists(select from private.incheon27 where uid=me and effective<=wk)$a$)=0 then raise exception 'unexpected ntac_runs definition';end if;
 body:=replace(body,$a$   or not exists(select from private.incheon27 where uid=me and effective<=wk)$a$,$b$   or (not ((who=me and opt.uid is not null and exists(select from private.run_people p where p.id=me and p.role='owner' and p.ntac_enabled) and wk=date '2027-01-04' and today>=date '2026-12-31') and today<date '2027-01-04') and not exists(select from private.incheon27 where uid=me and effective<=wk))$b$);
 execute body;
end $patch$;