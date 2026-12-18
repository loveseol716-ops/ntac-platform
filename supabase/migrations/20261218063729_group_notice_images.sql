alter table public.group_notices
 add column image_data text,
 add column has_image boolean generated always as (image_data is not null) stored;

CREATE OR REPLACE FUNCTION private.group_save_notice(payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nid uuid:=coalesce(nullif(payload->>'id','')::uuid,gen_random_uuid()); old public.group_notices; new_title text; new_body text; new_link text; new_pinned boolean; published boolean; new_image text; image_bytes bytea;
begin
 if auth.uid() is null or not public.is_ntac_admin() then raise exception '공지는 관리자만 작성할 수 있어요.';end if;
 if jsonb_typeof(payload) is distinct from 'object' or jsonb_typeof(payload->'title') is distinct from 'string' or jsonb_typeof(payload->'body') is distinct from 'string' then raise exception '제목과 내용을 입력해 주세요.';end if;
 new_title:=trim(payload->>'title');new_body:=trim(payload->>'body');new_link:=nullif(trim(coalesce(payload->>'link_url','')),'');
 if length(new_title) not between 1 and 120 or length(new_body) not between 1 and 10000 then raise exception '제목은 120자, 내용은 10,000자 이내로 입력해 주세요.';end if;
 if payload ? 'link_url' and jsonb_typeof(payload->'link_url') not in ('string','null') then raise exception '연결 링크를 확인해 주세요.';end if;
 if new_link is not null and (length(new_link)>2000 or new_link !~* '^https?://[^[:space:]]+$') then raise exception '연결 링크는 http:// 또는 https://로 입력해 주세요.';end if;
 if (payload ? 'pinned' and jsonb_typeof(payload->'pinned') is distinct from 'boolean') or (payload ? 'is_published' and jsonb_typeof(payload->'is_published') is distinct from 'boolean') then raise exception '공개·상단 고정 설정을 확인해 주세요.';end if;
 select * into old from public.group_notices where id=nid for update;
 if found then
  if old.deleted_at is not null then raise exception '삭제된 공지예요.';end if;
  if old.revision is distinct from (payload->>'revision')::integer then raise exception '공지가 변경됐어요. 새로고침 후 다시 수정해 주세요.';end if;
 end if;
 new_image:=old.image_data;
 if payload ? 'image_data' then
  if jsonb_typeof(payload->'image_data') not in ('string','null') then raise exception '이미지 파일을 확인해 주세요.'; end if;
  new_image:=payload->>'image_data';
  if new_image is not null then
   if length(new_image)>4194330 or new_image !~ '^data:image/(jpeg|png|webp);base64,' then
    raise exception '3MB 이하의 JPG, PNG, WebP 이미지를 올려 주세요.';
   end if;
   image_bytes:=decode(split_part(new_image,',',2),'base64');
   if octet_length(image_bytes)>3145728 or not (
    (new_image like 'data:image/jpeg;%' and substring(image_bytes from 1 for 3)=decode('ffd8ff','hex'))
    or (new_image like 'data:image/png;%' and substring(image_bytes from 1 for 8)=decode('89504e470d0a1a0a','hex'))
    or (new_image like 'data:image/webp;%' and substring(image_bytes from 1 for 4)=decode('52494646','hex') and substring(image_bytes from 9 for 4)=decode('57454250','hex'))
   ) then raise exception 'JPG, PNG, WebP 이미지 파일을 확인해 주세요.'; end if;
  end if;
 end if;
 new_pinned:=coalesce((payload->>'pinned')::boolean,old.pinned,false);published:=coalesce((payload->>'is_published')::boolean,old.is_published,true);
 if old.id is null then
  insert into public.group_notices(id,title,body,link_url,image_data,pinned,is_published,created_by,updated_by) values(nid,new_title,new_body,new_link,new_image,new_pinned,published,auth.uid(),auth.uid());
 else
  update public.group_notices set title=new_title,body=new_body,link_url=new_link,image_data=new_image,pinned=new_pinned,is_published=published,revision=revision+1,updated_by=auth.uid(),updated_at=now() where id=nid;
 end if;
 return nid;
end $function$;
notify pgrst,'reload schema';
