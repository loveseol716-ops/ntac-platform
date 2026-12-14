create table public.reviewer_enrollments (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  program_id text not null check (program_id in ('gentle_strength','gentle_sweat','bomb_sweat','bomb_strength')),
  starts_on date not null,
  ends_on date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  constraint reviewer_enrollment_dates_valid check (ends_on >= starts_on)
);

create table public.reviewer_weekly_attendance (
  user_id uuid not null references public.reviewer_enrollments(user_id) on delete cascade,
  week_number smallint not null check (week_number between 1 and 12),
  completed boolean not null default true,
  marked_at timestamptz,
  primary key (user_id, week_number),
  constraint reviewer_attendance_mark_consistent check (
    (completed and marked_at is not null) or (not completed and marked_at is null)
  )
);

create table public.reviewer_post_completions (
  user_id uuid not null references public.reviewer_enrollments(user_id) on delete cascade,
  post_number smallint not null check (post_number between 1 and 3),
  completed boolean not null default true,
  marked_at timestamptz,
  primary key (user_id, post_number),
  constraint reviewer_post_mark_consistent check (
    (completed and marked_at is not null) or (not completed and marked_at is null)
  )
);

alter table public.reviewer_enrollments enable row level security;
alter table public.reviewer_weekly_attendance enable row level security;
alter table public.reviewer_post_completions enable row level security;

grant select, insert, update, delete on public.reviewer_enrollments to authenticated;
grant select, insert, update on public.reviewer_weekly_attendance to authenticated;
grant select, insert, update on public.reviewer_post_completions to authenticated;

create policy reviewer_enrollments_read
on public.reviewer_enrollments for select to authenticated
using (auth.uid() = user_id or public.is_ntac_admin());

create policy reviewer_enrollments_admin_manage
on public.reviewer_enrollments for all to authenticated
using (public.is_ntac_admin())
with check (public.is_ntac_admin());

create policy reviewer_attendance_read
on public.reviewer_weekly_attendance for select to authenticated
using (auth.uid() = user_id or public.is_ntac_admin());

create policy reviewer_attendance_insert_self
on public.reviewer_weekly_attendance for insert to authenticated
with check (
  auth.uid() = user_id
  and completed
  and marked_at is not null
  and exists (
    select 1 from public.reviewer_enrollments e
    where e.user_id = reviewer_weekly_attendance.user_id
      and e.active
      and current_date between e.starts_on and e.ends_on
      and current_date >= e.starts_on + ((reviewer_weekly_attendance.week_number - 1) * 7)
  )
);

create policy reviewer_attendance_update_self
on public.reviewer_weekly_attendance for update to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1 from public.reviewer_enrollments e
    where e.user_id = reviewer_weekly_attendance.user_id
      and e.active
      and current_date between e.starts_on and e.ends_on
  )
)
with check (
  auth.uid() = user_id
  and ((completed and marked_at is not null) or (not completed and marked_at is null))
  and exists (
    select 1 from public.reviewer_enrollments e
    where e.user_id = reviewer_weekly_attendance.user_id
      and e.active
      and current_date between e.starts_on and e.ends_on
  )
);

create policy reviewer_posts_read
on public.reviewer_post_completions for select to authenticated
using (auth.uid() = user_id or public.is_ntac_admin());

create policy reviewer_posts_insert_self
on public.reviewer_post_completions for insert to authenticated
with check (
  auth.uid() = user_id
  and completed
  and marked_at is not null
  and exists (
    select 1 from public.reviewer_enrollments e
    where e.user_id = reviewer_post_completions.user_id
      and e.active
      and current_date between e.starts_on and e.ends_on
  )
);

create policy reviewer_posts_update_self
on public.reviewer_post_completions for update to authenticated
using (
  auth.uid() = user_id
  and exists (
    select 1 from public.reviewer_enrollments e
    where e.user_id = reviewer_post_completions.user_id
      and e.active
      and current_date between e.starts_on and e.ends_on
  )
)
with check (
  auth.uid() = user_id
  and ((completed and marked_at is not null) or (not completed and marked_at is null))
  and exists (
    select 1 from public.reviewer_enrollments e
    where e.user_id = reviewer_post_completions.user_id
      and e.active
      and current_date between e.starts_on and e.ends_on
  )
);

create or replace function public.reviewer_touch_updated_at()
returns trigger language plpgsql set search_path='' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.reviewer_touch_updated_at() from public, anon, authenticated;
create trigger reviewer_enrollments_touch_updated_at
before update on public.reviewer_enrollments
for each row execute function public.reviewer_touch_updated_at();

notify pgrst, 'reload schema';
