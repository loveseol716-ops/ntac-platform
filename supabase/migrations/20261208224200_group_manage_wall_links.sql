-- Legacy links are hashed and cannot be recovered. Keep them valid when
-- issuing a retrievable pair for an existing wall.
alter table private.group_display_tokens add column managed_token text;

create function public.group_wall_links(wid uuid, issue_missing boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  mode text;
  link_token text;
  link_expiry timestamptz;
  links jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not public.is_ntac_admin() then
    raise exception '관리자만 TV 링크를 확인할 수 있어요.';
  end if;
  perform 1 from public.group_walls where id=wid for update;
  if not found then raise exception 'TV 연결을 확인해 주세요.'; end if;

  foreach mode in array array['recommendations','results'] loop
    select managed_token, expires_at into link_token, link_expiry
    from private.group_display_tokens
    where wall_id=wid and kind=mode and not revoked
      and expires_at>now() and managed_token is not null
    order by expires_at desc limit 1;

    if link_token is null and issue_missing then
      link_token:=gen_random_uuid()::text||gen_random_uuid()::text;
      link_expiry:=now()+interval '90 days';
      insert into private.group_display_tokens(token_hash,wall_id,kind,expires_at,managed_token)
      values(encode(sha256(convert_to(link_token,'UTF8')),'hex'),wid,mode,link_expiry,link_token);
    end if;
    links:=links||jsonb_build_object(mode,link_token,mode||'_expires_at',link_expiry);
  end loop;
  return links||jsonb_build_object('id',wid);
end $$;

create or replace function public.group_create_wall(wall_title text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare wid uuid;
begin
  if auth.uid() is null or not public.is_ntac_admin() then
    raise exception 'TV 연결은 관리자만 설정할 수 있어요.';
  end if;
  if length(trim(coalesce(wall_title,''))) not between 1 and 60 then
    raise exception 'TV 이름을 입력해 주세요.';
  end if;
  insert into public.group_walls(title,created_by)
    values(trim(wall_title),auth.uid()) returning id into wid;
  return public.group_wall_links(wid,true);
end $$;

create function public.group_delete_wall(wid uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.is_ntac_admin() then
    raise exception '관리자만 TV 묶음을 삭제할 수 있어요.';
  end if;
  perform 1 from public.group_walls where id=wid for update;
  if not found then return; end if;
  delete from private.group_display_tokens where wall_id=wid;
  delete from public.group_walls where id=wid;
end $$;

revoke all on function public.group_wall_links(uuid,boolean),public.group_delete_wall(uuid) from public,anon;
grant execute on function public.group_wall_links(uuid,boolean),public.group_delete_wall(uuid) to authenticated;
notify pgrst,'reload schema';
