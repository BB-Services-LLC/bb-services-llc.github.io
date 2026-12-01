-- Employee Management records: attendance events and performance reviews.
-- Access is restricted to active BB Services administrators; never store medical diagnoses.
create table if not exists public.employee_attendance_events (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id) on delete restrict,
 event_date date not null default current_date,
 event_type text not null check (event_type in ('call_off','late','no_call_no_show','early_departure','other')),
 scheduled_start time,
 notice_received_at timestamptz,
 absence_start_date date,
 absence_end_date date,
 employee_message text,
 management_notes text,
 follow_up_required boolean not null default false,
 created_by uuid references public.admin_profiles(user_id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists employee_attendance_events_employee_date_idx on public.employee_attendance_events(employee_id,event_date desc);
alter table public.employee_attendance_events enable row level security;
grant select,insert,update,delete on public.employee_attendance_events to authenticated;
drop policy if exists employee_attendance_admin_all on public.employee_attendance_events;
create policy employee_attendance_admin_all on public.employee_attendance_events for all to authenticated
 using ((select is_active_admin(array['super_admin'::text,'manager'::text])))
 with check ((select is_active_admin(array['super_admin'::text,'manager'::text])));

create table if not exists public.employee_performance_reviews (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id) on delete restrict,
 review_date date not null default current_date,
 review_period_start date,
 review_period_end date,
 overall_rating smallint check (overall_rating between 1 and 5),
 strengths text,
 improvement_areas text,
 goals text,
 reviewer_notes text,
 next_review_date date,
 created_by uuid references public.admin_profiles(user_id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists employee_performance_reviews_employee_date_idx on public.employee_performance_reviews(employee_id,review_date desc);
alter table public.employee_performance_reviews enable row level security;
grant select,insert,update,delete on public.employee_performance_reviews to authenticated;
drop policy if exists employee_reviews_admin_all on public.employee_performance_reviews;
create policy employee_reviews_admin_all on public.employee_performance_reviews for all to authenticated
 using ((select is_active_admin(array['super_admin'::text,'manager'::text])))
 with check ((select is_active_admin(array['super_admin'::text,'manager'::text])));