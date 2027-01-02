-- Run on an isolated Season 01 fixture, before approval, as a seeded owner and active member.
begin;
do $$
declare u uuid; w record; wid uuid; cid uuid; pid uuid; ids uuid[]:='{}'; n int:=0; i int; rec jsonb; m jsonb; beforemax jsonb; got numeric; result jsonb:='[]'; v int; plan jsonb;
begin
 select id into strict u from public.profiles where id=auth.uid() and role='owner' and deleted_at is null;
 perform set_config('request.jwt.claim.sub',u::text,true);
 beforemax:=public.nolto_my_benchmarks()#>'{best,clean_jerk}';
 select rev,items into v,plan from private.nolto_s1 where ws='2027-01-11';
 perform public.nolto_season('edit','2027-01-11',v,(select jsonb_agg(case when x->>'class_type_id'='bomb_strength' then x||'{"complex_pct":104,"reviewed":true}'::jsonb else jsonb_build_object('description',x->>'description','ops',x->>'ops') end order by i1) from jsonb_array_elements(plan) with ordinality tt(x,i1)));
 if not exists(select from private.nolto_s1 w1 cross join jsonb_array_elements(w1.items)x where w1.ws='2027-01-11' and x#>>'{complex_load,pct}'='104') then raise exception 'editor';end if;
 update private.nolto_s1 set items=plan where ws='2027-01-11';
 for w in select ws,x,rev,items from private.nolto_s1 cross join jsonb_array_elements(items)x where x->>'class_type_id'='bomb_strength' and ws<='2027-02-08' order by ws loop
 n:=n+1;
 insert into public.group_weeks(week_start,title,created_by) values(w.ws,'QA',u) returning id into wid;
 update private.nolto_s1 set approved=now(),week_id=wid where ws=w.ws;
 insert into public.group_classes(week_id,title,starts_at,coach_id,created_by,class_type_id,description,movements,status) values(wid,'QA',w.ws+time '10:00',u,u,'bomb_strength',w.x->>'description',w.x->'movements','published') returning id into cid;
 ids:=array_append(ids,cid);
 end loop;
 if n<>6 then raise exception 'week count';end if;
 for i in 1..6 loop
  m:=(select movements->0 from group_classes where id=ids[i]);
  rec:=private.group_recommend(ids[i],u,'standard')->(m->>'id');
  if rec->>'weight' is not null or rec->'sets'->0->>'estimated_1rm' is not null then raise exception 'first %',rec;end if;
 end loop;
 -- Each week can be the first one. A test must never get a prescribed maximum.
 perform public.nolto_save_my_max('clean_jerk',100,(now() at time zone 'Asia/Seoul')::date);
 for i in 1..6 loop
  rec:=private.group_recommend(ids[i],u,'standard')->('s1-bomb_strength-'||i);
  if (rec->>'weight')::numeric is distinct from (array[60,63,54,36,66,null])[i]
   or (i<6 and rec->>'source' is distinct from 'one_rm')
   or exists(select from jsonb_array_elements(rec->'sets') s where s->>'weight' is distinct from rec->>'weight')
  then raise exception 'first with 1RM W% %',i,rec;end if;
 end loop;
 update public.group_strength_maxes set measured_on=(now() at time zone 'Asia/Seoul')::date-181 where user_id=u and exercise_id='clean_jerk';
 if private.group_recommend(ids[1],u,'standard')#>>'{s1-bomb_strength-1,weight}' is not null then raise exception 'expired';end if;
 perform public.nolto_save_my_max('clean_jerk',100,(now() at time zone 'Asia/Seoul')::date);
 insert into group_participants(user_id,class_id,status,recommendations) values(u,ids[5],'planned',private.group_recommend(ids[5],u,'standard'));
 perform public.nolto_save_my_max('clean_jerk',80,(now() at time zone 'Asia/Seoul')::date);
 if (select (recommendations#>>'{s1-bomb_strength-5,weight}')::numeric from group_participants where class_id=ids[5] and user_id=u) is distinct from 52 then raise exception 'refresh max';end if;
 for i in 1..5 loop
  if i=5 then
   if (select recommendations#>>'{s1-bomb_strength-5,source}' from group_participants where class_id=ids[5] and user_id=u) is distinct from 'complex_training' then raise exception 'cached training priority';end if;
   delete from group_participants where class_id=ids[5] and user_id=u;
  end if;
  select movements->0 into m from group_classes where id=ids[i];
  insert into group_participants(user_id,class_id,status) values(u,ids[i],'active') returning id,revision into pid,v;
  perform private.group_save_last_sets(pid,v,jsonb_build_array(jsonb_build_object('movement_id',m->>'id','set_index',jsonb_array_length(m->'sets'),'weight',(array[60,60,50,30,65])[i],'reps',(m->>'target_reps')::int,'rpe',case when i=1 then 8 else 7 end)));
  if (public.nolto_my_benchmarks()#>'{best,clean_jerk}') is distinct from beforemax then raise exception 'profile %',i;end if;
  rec:=private.group_recommend(ids[i+1],u,'standard')->('s1-bomb_strength-'||(i+1));
  got:=(rec->>'weight')::numeric;
  result:=result||jsonb_build_array(got);
  if i<=2 then update group_participants set status='active' where id=pid;end if;
 end loop;
 if result is distinct from '[60,52,32,52,null]'::jsonb then raise exception 'review %',result;end if;
select movements->0 into m from group_classes where id=ids[6];
 insert into group_participants(user_id,class_id,status) values(u,ids[6],'active') returning id,revision into pid,v;
 perform private.group_save_last_sets(pid,v,jsonb_build_array(jsonb_build_object('movement_id',m->>'id','set_index',1,'weight',77,'reps',1,'rpe',8)));
 if (public.nolto_my_benchmarks()#>>'{best,clean_jerk,estimate}')::numeric is distinct from 77 then raise exception 'test';end if;
end $$;select true passed;rollback;