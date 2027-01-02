-- Preserve existing equipment and level logic except for explicitly paired box heights.
do $migration$
declare
  src text:=pg_get_functiondef('private.nolto_pick(jsonb,uuid,text)'::regprocedure);
  needle text:=$old$'value',case when val ~$old$;
  w record; item jsonb; a jsonb; rows_new jsonb; body text;
  changed int:=0; drills int:=0;
begin
  if strpos(src,needle)=0 then raise exception 'Unexpected picker definition';end if;
  execute replace(src,needle,$new$'value',case
    when (x->>'label') in ('박스','Box') and val ~ '^[1-9][0-9]{0,2}/[1-9][0-9]{0,2}cm$'
    then case rf when 'male' then split_part(val,'/',1)||'cm'
                 when 'female' then split_part(val,'/',2)
                 else val||' (남/여)' end
    when val ~$new$);

  for w in select ws,items from private.nolto_s1
    where ws between '2027-01-04' and '2027-03-28' and approved is null for update loop
    a:='[]'::jsonb;
    for item in select value from jsonb_array_elements(w.items) loop
      body:=item->>'description';
      if body like '%Box Step-Over%' and body ~ 'Box (40|50)cm' then
        select jsonb_agg(case when s->>'label'='박스' and
          substring(body from ('(?s)'||(s->>'block')||'  /  (.*?)(?:\n\n|$)')) like '%Box Step-Over%'
          then s||jsonb_build_object('v',jsonb_build_array('코치 확인','코치 확인','코치 확인'))
          else s end order by ord) into rows_new
        from jsonb_array_elements(item->'scales') with ordinality r(s,ord);
        if rows_new is distinct from item->'scales' then
          item:=item||jsonb_build_object('scales',rows_new,'description',regexp_replace(body,'Box (40|50)cm','Box (ask coach)','g'));
          changed:=changed+1;
        end if;
      end if;
      if w.ws='2027-01-04' and item->>'class_type_id'='bomb_sweat'
         and body like '%8 Beat Swings + 6 Hanging Knee Raises%4 Strict Pull-Ups + 15s Hollow Hold%'
         and item#>>'{scales,0,label}'='스윙·당기기' and item#>>'{scales,1,label}'='코어' then
        item:=jsonb_set(item,'{scales}','[{"block":"B","kind":"g","label":"스윙","v":["8회 Scapular Pull-Up","8회 Small Beat Swing","8회 Beat Swing"]},{"block":"B","kind":"g","label":"무릎 올리기","v":["6회 Lying Knee Tuck","6회 Hanging Knee Raise","6회 Hanging Knee Raise"]},{"block":"B","kind":"g","label":"당기기","v":["4회 Ring Row","4회 Banded Pull-Up","4회 Strict Pull-Up"]},{"block":"B","kind":"g","label":"버티기","v":["15초 Dead Bug Hold","15초 Tuck Hollow Hold","15초 Hollow Hold"]}]'::jsonb || ((item->'scales')-1-0));
        drills:=drills+1;
      end if;
      a:=a||jsonb_build_array(item);
    end loop;
    if a is distinct from w.items then
      update private.nolto_s1 set items=a,rev=rev+1 where ws=w.ws and approved is null;
    end if;
  end loop;
  if drills<>1 or changed<>11 then raise exception 'Unexpected drafts: % / %',drills,changed; end if;
end $migration$;