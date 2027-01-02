-- Keep movement substitutions, remove box heights from pending Season 01 drafts.
do $$
declare w record; item jsonb; updated jsonb; rows_new jsonb; body text; fn text;
begin
 for w in select * from private.nolto_s1 where ws between date '2027-01-04' and date '2027-03-28' and approved is null for update loop
  updated := '[]';
  for item in select value from jsonb_array_elements(w.items) loop
   select coalesce(jsonb_agg(case when s->>'label'='박스' and s->'v'='["스텝 20cm","스텝 40cm","점프 50cm"]' then
     s || '{"label":"이동 방식","v":["스텝","스텝","점프"]}'::jsonb else s end order by ord)
    filter(where not (s->>'label' in ('박스','스텝') and s->'v' in ('["코치 확인","코치 확인","코치 확인"]'::jsonb,'["20cm","30cm","40cm"]'::jsonb))), '[]')
   into rows_new from jsonb_array_elements(item->'scales') with ordinality r(s,ord);
   select string_agg(case when line like 'Load • %' then
      'Load • ' || (select string_agg(part,'   ·   ' order by n) from unnest(string_to_array(substr(line,8),'   ·   ')) with ordinality e(part,n)
        where part not in ('Box (ask coach)','Step 40cm','Box Jump 50 cm'))
      else line end,E'\n' order by i)
   into body from unnest(string_to_array(item->>'description',E'\n')) with ordinality a(line,i);
   updated := updated || jsonb_build_array(item || jsonb_build_object('scales',rows_new,'description',body));
  end loop;
  if updated <> w.items then
   update private.nolto_s1 set items=updated,rev=rev+1 where ws=w.ws;
  end if;
 end loop;
 fn:=pg_get_functiondef('private.nolto_pick(jsonb,uuid,text)'::regprocedure);
 execute replace(fn,$branch$    when (x->>'label') in ('박스','Box') and val ~ '^[1-9][0-9]{0,2}/[1-9][0-9]{0,2}cm$'
    then case rf when 'male' then split_part(val,'/',1)||'cm'
                 when 'female' then split_part(val,'/',2)
                 else val||' (남/여)' end
$branch$,'');
end $$;