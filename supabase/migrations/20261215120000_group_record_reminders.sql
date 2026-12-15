create or replace function private.enforce_group_weight_record()
returns trigger language plpgsql security definer set search_path=''
as $$
declare c public.group_classes; requires_weight boolean; has_weight boolean;
begin
  if new.status is distinct from 'completed' or old.status = 'completed' then return new; end if;
  if auth.uid() is not null and private.group_manage(new.class_id) then return new; end if;
  select * into c from public.group_classes where id = new.class_id;
  if not found or coalesce(c.class_type_id, '') like '%sweat%' then return new; end if;
  select exists (
    select 1 from jsonb_array_elements(coalesce(c.movements, '[]'::jsonb)) movement
    where movement->>'kind' = 'weight'
  ) into requires_weight;
  if not requires_weight then return new; end if;
  select
    exists (
      select 1 from jsonb_each(coalesce(new.results, '{}'::jsonb)) result
      where jsonb_typeof(result.value->'weight') = 'number'
         or exists (
           select 1 from jsonb_array_elements(coalesce(result.value->'sets', '[]'::jsonb)) set_row
           where jsonb_typeof(set_row->'weight') = 'number'
         )
    )
    or exists (select 1 from public.group_last_sets where participant_id = new.id)
  into has_weight;
  if not has_weight then raise exception '중량 기록을 입력해야 수업을 완료할 수 있어요.'; end if;
  return new;
end
$$;
drop trigger if exists group_participant_weight_record_required on public.group_participants;
create trigger group_participant_weight_record_required
before update of status, results on public.group_participants
for each row execute function private.enforce_group_weight_record();

create or replace function public.group_my_pending_records()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare answer jsonb;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'class_id', c.id, 'participant_id', p.id, 'title', c.title,
    'starts_at', c.starts_at, 'duration_minutes', c.duration_minutes
  ) order by coalesce(c.ended_at, c.starts_at + make_interval(mins=>c.duration_minutes)), c.id), '[]'::jsonb)
  into answer
  from public.group_participants p join public.group_classes c on c.id = p.class_id
  where p.user_id = auth.uid() and p.status = 'active' and not p.finalized
    and c.archived_at is null and c.status in ('live', 'ended')
    and coalesce(c.class_type_id, '') not like '%sweat%'
    and exists (select 1 from jsonb_array_elements(coalesce(c.movements, '[]'::jsonb)) movement where movement->>'kind' = 'weight')
    and private.group_class_phase(c.status, c.starts_at, c.duration_minutes) = 'ended'
    and coalesce(c.ended_at, c.starts_at + make_interval(mins=>c.duration_minutes))
        between now() - interval '24 hours' and now();
  return answer;
end
$$;
revoke all on function public.group_my_pending_records() from public, anon;
grant execute on function public.group_my_pending_records() to authenticated;

create or replace function public.group_record_reminder(display_token text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare t private.group_display_tokens; w public.group_walls; c public.group_classes; reminder jsonb;
  pending_count integer := 0; ending_at timestamptz; reminder_class_id uuid;
begin
  if length(coalesce(display_token, '')) <> 72 then raise exception 'TV 연결 링크를 확인해 주세요.'; end if;
  select * into t from private.group_display_tokens
  where token_hash = encode(sha256(convert_to(display_token, 'UTF8')), 'hex')
    and not revoked and expires_at > now();
  if not found then raise exception 'TV 연결이 해제됐거나 만료됐어요. 관리자에게 새 링크를 요청해 주세요.'; end if;
  select * into w from public.group_walls where id = t.wall_id;
  c := private.group_wall_class(w, now());
  if c.id = w.stopped_class_id then c := null; end if;
  if c.id is not null and coalesce(c.class_type_id, '') not like '%sweat%'
     and now() >= c.starts_at + make_interval(mins=>greatest(c.duration_minutes - 5, 0))
     and now() < c.starts_at + make_interval(mins=>c.duration_minutes) then
    select count(*) into pending_count from public.group_participants p
    where p.class_id = c.id and p.status = 'active' and not p.finalized;
    if pending_count > 0 then
      return jsonb_build_object('title', c.title, 'pending_count', pending_count, 'phase', 'closing');
    end if;
  end if;
  select cl.id, coalesce(cl.ended_at, cl.starts_at + make_interval(mins=>cl.duration_minutes))
    into reminder_class_id, ending_at
  from public.group_classes cl join public.group_participants p on p.class_id = cl.id
  where cl.archived_at is null and cl.status in ('live', 'ended')
    and coalesce(cl.class_type_id, '') not like '%sweat%'
    and coalesce(cl.ended_at, cl.starts_at + make_interval(mins=>cl.duration_minutes)) <= now()
    and p.status = 'active' and not p.finalized
    and exists (select 1 from jsonb_array_elements(coalesce(cl.movements, '[]'::jsonb)) movement where movement->>'kind' = 'weight')
    and not exists (
      select 1 from public.group_classes next_class
      where next_class.archived_at is null and next_class.status not in ('draft', 'cancelled')
        and next_class.starts_at > coalesce(cl.ended_at, cl.starts_at + make_interval(mins=>cl.duration_minutes))
        and next_class.starts_at <= now()
    )
  group by cl.id order by cl.starts_at desc, cl.id desc limit 1;
  if ending_at is null then return null; end if;
  select count(*) into pending_count from public.group_participants p
  where p.class_id = reminder_class_id and p.status = 'active' and not p.finalized;
  select jsonb_build_object('title', cl.title, 'pending_count', pending_count, 'phase', 'after_class')
    into reminder from public.group_classes cl where cl.id = reminder_class_id;
  return reminder;
end
$$;
revoke all on function public.group_record_reminder(text) from public, authenticated;
grant execute on function public.group_record_reminder(text) to anon;
notify pgrst, 'reload schema';
