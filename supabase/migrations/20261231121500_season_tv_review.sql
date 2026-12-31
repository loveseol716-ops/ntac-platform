-- Keep the existing approval, ownership and optimistic locking checks.
do $migration$
declare src text:=pg_get_functiondef('public.nolto_season(text,date,integer,jsonb)'::regprocedure);
begin
if strpos(src,'entry:=edits->idx;')=0 or strpos(src,'nolto_tv_review')>0 then raise exception 'Unexpected season function'; end if;
src:=replace(src,'entry:=edits->idx;', $patch$
 entry:=edits->idx;
 -- nolto_tv_review
 if entry->>'description' is distinct from (w.items->idx->>'description') or entry ?| array['scales','at','movements'] then
   declare old_item jsonb:=w.items->idx; sc jsonb:=entry->'scales'; a jsonb:=entry->'at'; m jsonb:=entry#>'{movements,0}'; old_m jsonb:=old_item#>'{movements,0}';
   begin
    if entry->'reviewed' is distinct from 'true'::jsonb then raise exception '새로고침 후 TV 기준을 확인해 주세요.';end if;
    if jsonb_typeof(sc) is distinct from 'array' or jsonb_array_length(sc)>24 or exists(
      select from jsonb_array_elements(sc)s where coalesce(s->>'block','') not in ('A','B','C') or coalesce(s->>'kind','') not in ('s','g')
      or jsonb_typeof(s->'label') is distinct from 'string' or length(trim(s->>'label')) not between 1 and 24
      or jsonb_typeof(s->'v') is distinct from 'array' or jsonb_array_length(s->'v')<>3
      or exists(select from jsonb_array_elements(s->'v')v where jsonb_typeof(v)<>'string' or length(trim(v#>>'{}')) not between 1 and 32)
    ) then raise exception 'TV 항목과 L1~L3 값을 확인해 주세요.';end if;
    if jsonb_typeof(a) is distinct from 'array' or jsonb_array_length(a)<>3 or exists(select from jsonb_array_elements(a)t where jsonb_typeof(t)<>'number' or (t::text)::numeric not between 0 and 60)
    or (a->>0)::numeric>(a->>1)::numeric or (a->>1)::numeric>(a->>2)::numeric then raise exception 'A, B, C 시작 분을 확인해 주세요.';end if;
    if entry->'movements' is distinct from old_item->'movements' then
      if old_m->>'training_type' is distinct from 'strength' or jsonb_array_length(entry->'movements') is distinct from 1
      or (m-array['label','exercise_id','sets','target_reps','load_basis','record_use']) is distinct from (old_m-array['label','exercise_id','sets','target_reps','load_basis','record_use'])
      or m->>'load_basis' is distinct from (case when m->>'exercise_id' in ('double_db_bp','double_kb_dl') then 'each' else 'total' end)
      or m->>'target_reps' is distinct from m#>>'{sets,0,reps}' or length(trim(coalesce(m->>'label',''))) not between 1 and 48 then raise exception '메인 종목과 세트를 확인해 주세요.';end if;
      perform private.group_validate_movements(entry->'movements');
    end if;
    updated:=jsonb_set(updated,array[idx::text],old_item||jsonb_build_object('scales',sc,'at',a,'movements',entry->'movements'));
   end;
 end if;
$patch$);
src:=replace(src,'array[idx::text],w.items->idx||','array[idx::text],updated->idx||');
if strpos(src,'array[idx::text],updated->idx||')=0 then raise exception 'Unexpected update';end if;
execute src;
end $migration$;