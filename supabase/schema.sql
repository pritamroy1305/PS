-- Crystal People (Lite) — Supabase schema & seed data
-- Paste and run this once in the Supabase SQL Editor.

create table if not exists public.employees (
  id text primary key,
  name text not null,
  email text not null unique,
  role text not null,
  department text not null,
  joined_on date not null
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null references public.employees(id) on delete cascade,
  review_month text not null check (review_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  output_quality smallint not null check (output_quality between 1 and 5),
  attendance smallint not null check (attendance between 1 and 5),
  teamwork smallint not null check (teamwork between 1 and 5),
  comment text not null check (length(btrim(comment)) > 0),
  reviewed_by text not null default 'Rajeshwari Sen',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, review_month)
);

create index if not exists idx_reviews_employee_month
  on public.reviews (employee_id, review_month desc);

create index if not exists idx_reviews_month
  on public.reviews (review_month);

-- Prototype RLS: hardcoded login has no Supabase Auth session yet, so anon can read/write
-- (no anonymous DELETE). In production, gate writes to manager role claims and scope reads to auth.uid().
alter table public.employees enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "prototype_read_employees" on public.employees;
create policy "prototype_read_employees"
  on public.employees for select
  using (true);

drop policy if exists "prototype_all_reviews" on public.reviews;
drop policy if exists "prototype_read_reviews" on public.reviews;
drop policy if exists "prototype_insert_reviews" on public.reviews;
drop policy if exists "prototype_update_reviews" on public.reviews;

create policy "prototype_read_reviews"
  on public.reviews for select
  using (true);

create policy "prototype_insert_reviews"
  on public.reviews for insert
  with check (true);

create policy "prototype_update_reviews"
  on public.reviews for update
  using (true)
  with check (true);

-- Seed 20 employees
insert into public.employees (id, name, email, role, department, joined_on) values
  ('emp-01', 'Rohan Kulkarni',      'rohan@crystalgroup.in',      'Backend Engineer',            'Engineering',     '2023-06-12'),
  ('emp-02', 'Meera Nair',          'meera@crystalgroup.in',      'Frontend Engineer',           'Engineering',     '2023-09-04'),
  ('emp-03', 'Vikram Deshmukh',     'vikram@crystalgroup.in',     'Full-Stack Engineer',         'Engineering',     '2024-01-15'),
  ('emp-04', 'Ananya Iyer',         'ananya@crystalgroup.in',     'QA Engineer',                 'Engineering',     '2024-03-18'),
  ('emp-05', 'Karthik Subramanian', 'karthik@crystalgroup.in',    'DevOps Engineer',             'Engineering',     '2023-11-06'),
  ('emp-06', 'Aakash Gupta',        'aakash@crystalgroup.in',     'Data Analyst',                'Engineering',     '2024-07-08'),
  ('emp-07', 'Sneha Joshi',         'sneha@crystalgroup.in',      'Product Designer',            'Design',          '2023-08-21'),
  ('emp-08', 'Devansh Malhotra',    'devansh@crystalgroup.in',    'UI Designer',                 'Design',          '2024-05-13'),
  ('emp-09', 'Tanvi Gokhale',       'tanvi@crystalgroup.in',      'Brand & Visual Designer',     'Design',          '2024-02-19'),
  ('emp-10', 'Shruti Bhatia',       'shruti@crystalgroup.in',     'Technical Writer',            'Design',          (current_date - interval '3 months')::date),
  ('emp-11', 'Arjun Verma',         'arjun@crystalgroup.in',      'Operations Coordinator',      'Operations',      '2023-10-09'),
  ('emp-12', 'Pooja Sharma',        'pooja@crystalgroup.in',      'Supply Chain Analyst',        'Operations',      '2024-04-01'),
  ('emp-13', 'Nikhil Bansal',       'nikhil@crystalgroup.in',     'Finance & Payroll Associate', 'Operations',      '2023-05-22'),
  ('emp-14', 'Ritika Kapoor',       'ritika@crystalgroup.in',     'Office & People Ops',         'Operations',      '2023-07-17'),
  ('emp-15', 'Siddharth Menon',     'siddharth@crystalgroup.in',  'Logistics Lead',              'Operations',      '2022-11-14'),
  ('emp-16', 'Komal Agarwal',       'komal@crystalgroup.in',      'Account Executive',           'Sales & Support', '2024-06-03'),
  ('emp-17', 'Harshvardhan Rao',    'harsh@crystalgroup.in',      'Customer Success Specialist', 'Sales & Support', '2024-01-29'),
  ('emp-18', 'Neha Chatterjee',     'neha@crystalgroup.in',       'Support Engineer',            'Sales & Support', '2024-08-12'),
  ('emp-19', 'Pranav Tiwari',       'pranav@crystalgroup.in',     'Partnerships Associate',      'Sales & Support', '2024-09-02'),
  ('emp-20', 'Divya Krishnan',      'divya@crystalgroup.in',      'Onboarding Specialist',       'Sales & Support', '2023-12-04')
on conflict (id) do nothing;

-- Seed 4 months of reviews relative to the current calendar month so demo data never goes stale.
-- 13 of 20 employees are reviewed in the current month (m0), leaving 7 pending for testing.
do $$
declare
  m0_date timestamptz := date_trunc('month', current_date);
  m1_date timestamptz := date_trunc('month', current_date) - interval '1 month';
  m2_date timestamptz := date_trunc('month', current_date) - interval '2 months';
  m3_date timestamptz := date_trunc('month', current_date) - interval '3 months';
  m0 text := to_char(m0_date, 'YYYY-MM');
  m1 text := to_char(m1_date, 'YYYY-MM');
  m2 text := to_char(m2_date, 'YYYY-MM');
  m3 text := to_char(m3_date, 'YYYY-MM');
begin
  insert into public.reviews
    (employee_id, review_month, output_quality, attendance, teamwork, comment, reviewed_by, created_at, updated_at)
  values
    -- emp-01: Rohan Kulkarni (consistently strong backend lead)
    ('emp-01', m3, 4, 4, 4, 'Shipped the billing webhook rewrite cleanly with zero regression tickets. Reliable in code reviews.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-01', m2, 5, 4, 4, 'Cut slow invoice queries by more than half and documented the index changes for the rest of the team.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-01', m1, 5, 4, 5, 'Stepped in to pair with Vikram on the auth migration and kept the release on track despite two late spec edits.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-01', m0, 5, 5, 4, 'Very solid month. API uptime stayed clean through peak order week and his PR feedback saved QA a full cycle.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-02: Meera Nair (high performer, steady upward climb)
    ('emp-02', m3, 4, 5, 4, 'Cleaned up the checkout validation bugs ahead of schedule. Easy to work with across design handoffs.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-02', m2, 4, 5, 5, 'Took ownership of the component library audit and helped Sneha align spacing across four core screens.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-02', m1, 5, 5, 5, 'Delivered the reporting dashboard with barely any rework. Consistently raises edge cases early in sprint planning.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-02', m0, 5, 5, 5, 'Best month yet — shipped mobile responsive fixes fast and mentored Devansh on how components map to CSS tokens.', 'Rajeshwari Sen', least(m0_date + interval '3 days', now()),  least(m0_date + interval '3 days', now())),

    -- emp-03: Vikram Deshmukh (pending in m0)
    ('emp-03', m3, 4, 4, 4, 'Handled both API and UI tickets for vendor onboarding smoothly. Good pace overall.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-03', m2, 3, 4, 4, 'A couple of PRs needed extra back-and-forth on error states, though he fixed everything quickly once flagged.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-03', m1, 4, 4, 4, 'Much cleaner testing discipline this month. Auth edge cases were well covered before QA pickup.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-04: Ananya Iyer (dependable QA)
    ('emp-04', m3, 4, 5, 4, 'Caught a subtle tax rounding bug before staging went out. Clear reproduction steps every time.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-04', m2, 4, 5, 5, 'Set up smoke checks for the nightly build and worked closely with support to reproduce customer issues.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-04', m1, 4, 4, 5, 'Solid release sign-offs across three consecutive Friday deployments without rushing checks.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-04', m0, 5, 5, 5, 'Expanded automated regression coverage on invoicing flows and cut manual release checks by roughly half.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-05: Karthik Subramanian (pending in m0, minor communication note)
    ('emp-05', m3, 4, 4, 3, 'CI build times dropped from 11 minutes to 5. Would help to post maintenance windows earlier in Slack.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-05', m2, 5, 4, 3, 'Handled the database backup drill smoothly. Still tends to fix infra alerts solo without looping in backend.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-05', m1, 5, 4, 4, 'Good improvement on communication — wrote up a clear postmortem after the DNS hiccup and shared runbooks.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-06: Aakash Gupta (pending in m0)
    ('emp-06', m3, 3, 4, 4, 'Monthly ops decks were accurate, though two SQL pulls ran late and delayed the Monday review.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-06', m2, 4, 4, 4, 'Automated the weekly churn export so sales no longer waits on manual CSVs. Good initiative.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-06', m1, 4, 5, 4, 'Clean cohort breakdown for Q3 renewals and answered follow-up questions from leadership clearly.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-07: Sneha Joshi
    ('emp-07', m3, 4, 4, 5, 'Strong user interview synthesis for the self-serve portal. Kept engineers involved early in wireframes.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-07', m2, 5, 4, 5, 'Redesign of the order tracking view reduced support tickets noticeably within two weeks of launch.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-07', m1, 4, 4, 4, 'Steady output across two concurrent feature tracks. Let us watch scope creep on minor polish tasks.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-07', m0, 5, 4, 5, 'Delivered crisp specs for the new review module with empty and error states already thought through.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-08: Devansh Malhotra (clear upward trajectory)
    ('emp-08', m3, 3, 3, 3, 'Designs look clean, though handoff files missed responsive breakpoints and he joined two standups late.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-08', m2, 3, 4, 4, 'Attendance was much better this month and Figma handoffs included hover/focus states cleanly.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-08', m1, 4, 4, 4, 'Solid jump in craft — turned around feedback on the onboarding cards in a single afternoon.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-08', m0, 4, 5, 5, 'Very responsive during front-end QA and proactive about spotting visual glitches before release.', 'Rajeshwari Sen', least(m0_date + interval '3 days', now()),  least(m0_date + interval '3 days', now())),

    -- emp-09: Tanvi Gokhale (pending in m0)
    ('emp-09', m3, 4, 4, 4, 'Refreshed the client proposal deck templates cleanly. Sales adopted them immediately.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-09', m2, 4, 3, 4, 'Great illustration set for the help center, though two unscheduled half-days slowed campaign approvals.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-09', m1, 4, 4, 4, 'Back on track with notice on time off and delivered the trade-show booth assets ahead of print cutoff.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-10: Shruti Bhatia (newer joiner — only 2 prior months + current month)
    ('emp-10', m2, 3, 5, 4, 'Ramped quickly in her first full month. Rewrote the getting-started guide with clear screenshots.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-10', m1, 4, 5, 4, 'Published API changelog notes cleanly and coordinated well with support to close top doc gaps.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-10', m0, 4, 5, 5, 'Strong ownership — audited 14 outdated help articles without being asked and trimmed onboarding questions.', 'Rajeshwari Sen', least(m0_date + interval '5 days', now()),  least(m0_date + interval '5 days', now())),

    -- emp-11: Arjun Verma (attendance & output declining — needs coaching!)
    ('emp-11', m3, 4, 4, 4, 'Kept warehouse dispatch schedules tight and resolved two carrier delays calmly.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-11', m2, 4, 3, 4, 'Dispatch accuracy stayed solid, but three late starts meant Siddharth had to cover morning handoffs.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-11', m1, 3, 2, 3, 'Missed two morning syncs without prior heads-up and a vendor invoice batch sat pending for four days.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-11', m0, 3, 2, 3, 'Still struggling with morning punctuality and follow-through on open escalations. Need a direct 1:1 check-in on workload or schedule fit.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-12: Pooja Sharma
    ('emp-12', m3, 4, 4, 4, 'Tightened reorder thresholds on top 30 SKUs and caught a supplier overbilling discrepancy.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-12', m2, 4, 5, 4, 'Consistent tracking sheets and smooth coordination with finance on monthly stock reconciliation.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-12', m1, 5, 5, 4, 'Negotiated faster lead times with two regional vendors ahead of peak season.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-12', m0, 4, 5, 5, 'Very steady execution during peak inventory crunch and jumped in to help cover Arjun''s morning reports.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-13: Nikhil Bansal (pending in m0)
    ('emp-13', m3, 4, 5, 4, 'Payroll and vendor payouts went out on time with zero corrections needed.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-13', m2, 4, 5, 4, 'Cleaned up reimbursement categorization and made GST filing prep much smoother.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-13', m1, 5, 5, 4, 'Closed month-end books two days early and answered audit queries cleanly.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-14: Ritika Kapoor
    ('emp-14', m3, 4, 5, 5, 'Smooth onboarding for Shruti and kept vendor renewals organized without reminders.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-14', m2, 4, 4, 5, 'Ran the quarterly team off-site logistics cleanly within budget.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-14', m1, 4, 5, 5, 'Reliable point of contact for new hire paperwork, equipment setup, and leave tracking.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-14', m0, 4, 5, 5, 'Great month — streamlined IT laptop provisioning so new starters are set up on day one.', 'Rajeshwari Sen', least(m0_date + interval '3 days', now()),  least(m0_date + interval '3 days', now())),

    -- emp-15: Siddharth Menon
    ('emp-15', m3, 5, 5, 4, 'Kept on-time delivery above 97% despite monsoon transit disruptions.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-15', m2, 4, 5, 5, 'Stepped up to cover extra dispatch shifts and trained two warehouse coordinators.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-15', m1, 5, 4, 5, 'Cut damaged-in-transit claims meaningfully after switching packaging specs.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-15', m0, 5, 5, 4, 'Consistently dependable under peak load. Delegated routine route checks well this month.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-16: Komal Agarwal (pending in m0)
    ('emp-16', m3, 4, 4, 4, 'Closed three mid-market renewals cleanly and kept CRM deal stages up to date.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-16', m2, 3, 4, 4, 'Pipeline volume dipped a bit mid-month, though follow-up discipline on warm leads was solid.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-16', m1, 5, 4, 5, 'Strong rebound — exceeded monthly quota and handed off two complex accounts smoothly to Divya.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-17: Harshvardhan Rao (output dropping despite great teamwork — nuanced coaching case)
    ('emp-17', m3, 4, 4, 5, 'Clients speak well of him and QBR notes were thorough. Good partner to the support queue.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-17', m2, 3, 4, 4, 'Very helpful in team threads, but three renewal follow-ups slipped past target dates.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-17', m1, 2, 4, 4, 'Missed QBR prep for two key accounts and CRM notes were incomplete. Attitude is still great, but execution needs structure.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-17', m0, 2, 4, 5, 'Always ready to back up teammates, yet weekly account health checks fell behind again. Needs a tighter weekly checklist and prioritization review.', 'Rajeshwari Sen', least(m0_date + interval '5 days', now()),  least(m0_date + interval '5 days', now())),

    -- emp-18: Neha Chatterjee
    ('emp-18', m3, 4, 4, 4, 'Kept first-response time under two hours and wrote crisp bug escalations for engineering.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-18', m2, 4, 4, 5, 'Helped triage the billing incident calmly and drafted the customer status updates.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-18', m1, 5, 4, 5, 'Resolved 30% more Tier-2 tickets than average while keeping CSAT above 4.8.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-18', m0, 4, 5, 5, 'Strong month across queue coverage and partnered with Shruti to turn common tickets into FAQ entries.', 'Rajeshwari Sen', least(m0_date + interval '4 days', now()),  least(m0_date + interval '4 days', now())),

    -- emp-19: Pranav Tiwari (pending in m0, improving steadily)
    ('emp-19', m3, 3, 3, 3, 'Still finding rhythm on partner outreach; follow-up cadence was uneven across the month.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-19', m2, 3, 4, 4, 'More structured outreach list this month and better prep before partner intro calls.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-19', m1, 4, 4, 4, 'Brought in two active referral partners and shared crisp call summaries with sales.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),

    -- emp-20: Divya Krishnan
    ('emp-20', m3, 4, 5, 4, 'Guided five new accounts live without escalations. Clear training decks.', 'Rajeshwari Sen', m3_date + interval '26 days', m3_date + interval '26 days'),
    ('emp-20', m2, 4, 5, 5, 'Cut average customer go-live from 18 days to 13 by introducing a kickoff checklist.', 'Rajeshwari Sen', m2_date + interval '25 days', m2_date + interval '25 days'),
    ('emp-20', m1, 4, 4, 5, 'Handled two complex data-import onboardings patiently and looped engineering in early.', 'Rajeshwari Sen', m1_date + interval '26 days', m1_date + interval '26 days'),
    ('emp-20', m0, 5, 5, 5, 'Standout onboarding month — zero delayed kickoffs and great client feedback from all four launches.', 'Rajeshwari Sen', least(m0_date + interval '3 days', now()),  least(m0_date + interval '3 days', now()))
  on conflict (employee_id, review_month) do nothing;
end $$;
