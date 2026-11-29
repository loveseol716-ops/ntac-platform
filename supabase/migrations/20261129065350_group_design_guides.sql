create table public.group_design_guides (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 8000),
  is_foundation boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.group_design_guides enable row level security;
revoke all on public.group_design_guides from public, anon, authenticated;
grant select on public.group_design_guides to authenticated;
grant insert (title, body) on public.group_design_guides to authenticated;
create policy group_guides_admin_read on public.group_design_guides
  for select to authenticated using ((select public.is_ntac_admin()));
create policy group_guides_admin_add on public.group_design_guides
  for insert to authenticated with check ((select public.is_ntac_admin()) and not is_foundation);

insert into public.group_design_guides (title, body, is_foundation)
values ('놀토짐 프로그램 구성 원칙', $guide$놀토짐의 모든 수업은 세 가지를 기준으로 설계한다. 충분히 운동할 시간, 오늘의 동작을 배울 기회, 다시 오고 싶어지는 마무리다.

1. 운동 시간은 36~40분으로 맞춘다.
어떤 수업을 선택해도 충분한 운동량을 확보할 수 있도록, 프로그램을 짤 때 각 세션에 배정한 시간을 합산해 36~40분으로 구성한다. 운동 강도와 일하는 시간, 쉬는 시간의 비율은 수업 목적에 맞게 조절한다.

2. 스킬과 에듀케이션은 수업 초반에 배치한다.
수업은 웜업 → 에듀케이션 → 메인 세션 순서로 진행한다. 웜업은 오늘의 핵심 동작과 연결하고, 에듀케이션에서는 멤버가 메인 세션에서 바로 적용할 기술이나 페이스 조절 방법을 연습한다.

3. 마지막 세션은 기록이나 경쟁으로 마무리한다.
마지막까지 충분히 움직이면서도 도전하는 재미를 느낄 수 있도록 구성한다. 개인 기록에 도전하거나 파트너·팀과 경쟁하는 등, 수업 목적에 맞는 목표를 정한다. 시작 전에 멤버가 무엇에 도전하는지 알고, 끝났을 때 무엇을 해냈는지 확인할 수 있어야 한다.

우리가 만들고 싶은 건 멤버가 수업을 마치고 “오늘 이걸 해냈다”고 기억하고, 다음 수업에 오면서 “오늘은 뭘 하게 될까?” 하고 기대하는 경험이다.$guide$, true);
