-- ============================================================================
-- RSRlib — Supabase PostgreSQL Schema, Indexes, RLS Policies & Starter Seed
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Private helper schema (never exposed via Data API)
create schema if not exists private;

-- 2. Library Settings (singleton row id = 1)
create table if not exists public.library_settings (
  id bigint primary key default 1 check (id = 1),
  college_name text not null default 'RSR Engineering College',
  library_name text not null default 'RSRlib Central Library',
  fine_per_day integer not null default 5 check (fine_per_day >= 1),
  student_loan_days integer not null default 14 check (student_loan_days >= 1),
  faculty_loan_days integer not null default 30 check (faculty_loan_days >= 1),
  student_max_books integer not null default 4 check (student_max_books >= 1),
  faculty_max_books integer not null default 8 check (faculty_max_books >= 1),
  currency text not null default '₹',
  updated_at timestamptz not null default now()
);

-- 3. User Profiles (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'student' check (role in ('admin', 'librarian', 'student', 'faculty')),
  member_code text unique, -- Roll No (student) or Employee ID (faculty/staff)
  department text not null default 'CSE',
  phone text default '',
  academic_year text default '1st Year',
  max_books integer not null default 4 check (max_books >= 1),
  status text not null default 'Active' check (status in ('Active', 'Suspended')),
  created_at timestamptz not null default now()
);

-- 4. Books Catalog
create table if not exists public.books (
  id bigint generated always as identity primary key,
  isbn text not null unique,
  title text not null,
  author text not null,
  publisher text default 'Academic Press',
  edition_year integer default 2024,
  category text not null default 'Core',
  department text not null default 'CSE',
  shelf text not null,
  total_copies integer not null default 1 check (total_copies >= 1),
  available_copies integer not null default 1 check (available_copies >= 0 and available_copies <= total_copies),
  description text default '',
  created_at timestamptz not null default now()
);

-- 5. Book Issue & Return Transactions
create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books(id) on delete restrict,
  member_id uuid not null references public.profiles(id) on delete restrict,
  issue_date date not null default current_date,
  due_date date not null,
  return_date date,
  status text not null default 'Issued' check (status in ('Issued', 'Returned')),
  notes text default '',
  created_at timestamptz not null default now()
);

-- 6. Overdue Fines & Payments
create table if not exists public.fines (
  id bigint generated always as identity primary key,
  transaction_id bigint not null references public.transactions(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  book_id bigint not null references public.books(id) on delete restrict,
  days_late integer not null default 0 check (days_late >= 0),
  amount integer not null default 0 check (amount >= 0),
  status text not null default 'Unpaid' check (status in ('Unpaid', 'Paid', 'Waived')),
  payment_method text default 'Pending',
  paid_at date,
  created_at timestamptz not null default now()
);

-- 7. Book Reservations
create table if not exists public.reservations (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.books(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  reserved_at date not null default current_date,
  status text not null default 'Pending' check (status in ('Pending', 'Ready', 'Fulfilled', 'Cancelled')),
  notes text default '',
  created_at timestamptz not null default now()
);

-- 8. Notifications & Campus Notices
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  target_role text not null default 'all' check (target_role in ('all', 'admin', 'librarian', 'student', 'faculty')),
  target_user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info' check (type in ('info', 'warning', 'success')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Indexes on Foreign Keys & RLS Filter Columns
-- ============================================================================
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists books_department_idx on public.books (department);
create index if not exists transactions_book_id_idx on public.transactions (book_id);
create index if not exists transactions_member_id_idx on public.transactions (member_id);
create index if not exists transactions_status_idx on public.transactions (status);
create index if not exists fines_txn_id_idx on public.fines (transaction_id);
create index if not exists fines_member_id_idx on public.fines (member_id);
create index if not exists reservations_book_id_idx on public.reservations (book_id);
create index if not exists reservations_member_id_idx on public.reservations (member_id);
create index if not exists notifications_target_user_idx on public.notifications (target_user_id);

-- ============================================================================
-- Private Role Helper Functions (Secure, RLS-safe, search_path locked)
-- ============================================================================
create or replace function private.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'librarian')
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

-- Revoke from public/anon; grant only to authenticated so RLS policies can evaluate them
-- (The `private` schema is NOT exposed via PostgREST Data API)
revoke all on function private.get_my_role() from public, anon;
revoke all on function private.is_staff() from public, anon;
revoke all on function private.is_admin() from public, anon;

grant usage on schema private to authenticated;
grant execute on function private.get_my_role() to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- Ensure Data API roles have table privileges (enforced row-by-row by RLS below)
grant usage on schema public to anon, authenticated;
grant select on public.books to anon;
grant select, insert, update, delete on public.library_settings, public.profiles, public.books, public.transactions, public.fines, public.reservations, public.notifications to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============================================================================
-- Auto-create Profile on Auth Sign Up (forces safe student/faculty default)
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
begin
  -- Never allow self-signup as admin or librarian
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'student');
  if requested_role not in ('student', 'faculty') then
    requested_role := 'student';
  end if;

  insert into public.profiles (id, full_name, email, role, member_code, department, max_books)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    requested_role,
    new.raw_user_meta_data ->> 'member_code',
    coalesce(new.raw_user_meta_data ->> 'department', 'CSE'),
    case when requested_role = 'faculty' then 8 else 4 end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Enable Row Level Security (RLS) on ALL Public Tables
-- ============================================================================
alter table public.library_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.transactions enable row level security;
alter table public.fines enable row level security;
alter table public.reservations enable row level security;
alter table public.notifications enable row level security;

-- Library Settings Policies
create policy "settings_read_authenticated" on public.library_settings
  for select to authenticated using (true);

create policy "settings_admin_update" on public.library_settings
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Profiles Policies
create policy "profiles_select_own_or_staff" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or (select private.is_staff()));

create policy "profiles_update_own_non_role" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id and role = (select private.get_my_role()));

create policy "profiles_staff_manage" on public.profiles
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- Books Policies (Landing catalog readable by anon + authenticated; staff manages)
create policy "books_public_read" on public.books
  for select to anon, authenticated using (true);

create policy "books_staff_insert" on public.books
  for insert to authenticated
  with check ((select private.is_staff()));

create policy "books_staff_update" on public.books
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "books_staff_delete" on public.books
  for delete to authenticated
  using ((select private.is_staff()));

-- Transactions Policies (Members see own; Staff manages all)
create policy "transactions_select_own_or_staff" on public.transactions
  for select to authenticated
  using ((select auth.uid()) = member_id or (select private.is_staff()));

create policy "transactions_staff_insert" on public.transactions
  for insert to authenticated
  with check ((select private.is_staff()));

create policy "transactions_staff_update" on public.transactions
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- Fines Policies (Members see own; Staff manages all)
create policy "fines_select_own_or_staff" on public.fines
  for select to authenticated
  using ((select auth.uid()) = member_id or (select private.is_staff()));

create policy "fines_staff_all" on public.fines
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- Reservations Policies
create policy "reservations_select_own_or_staff" on public.reservations
  for select to authenticated
  using ((select auth.uid()) = member_id or (select private.is_staff()));

create policy "reservations_insert_own_or_staff" on public.reservations
  for insert to authenticated
  with check ((select auth.uid()) = member_id or (select private.is_staff()));

create policy "reservations_update_own_or_staff" on public.reservations
  for update to authenticated
  using ((select auth.uid()) = member_id or (select private.is_staff()))
  with check ((select auth.uid()) = member_id or (select private.is_staff()));

-- Notifications Policies
create policy "notifications_select_targeted" on public.notifications
  for select to authenticated
  using (
    target_user_id = (select auth.uid())
    or target_role = 'all'
    or target_role = (select private.get_my_role())
    or (select private.is_staff())
  );

create policy "notifications_staff_manage" on public.notifications
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- ============================================================================
-- Starter Seed Data (Minimal)
-- ============================================================================
insert into public.library_settings (id)
values (1)
on conflict (id) do nothing;

insert into public.books (isbn, title, author, publisher, edition_year, category, department, shelf, total_copies, available_copies, description)
values
  ('978-0262046305', 'Introduction to Algorithms (CLRS)', 'Thomas H. Cormen', 'MIT Press', 2022, 'Algorithms', 'CSE', 'A-101', 5, 5, 'Core textbook on data structures, graph algorithms, and dynamic programming.'),
  ('978-1119456339', 'Operating System Concepts', 'Abraham Silberschatz', 'Wiley', 2021, 'Systems', 'CSE', 'A-104', 4, 4, 'Processes, CPU scheduling, memory management, and file systems.'),
  ('978-0133594140', 'Computer Networking: A Top-Down Approach', 'James F. Kurose, Keith W. Ross', 'Pearson', 2021, 'Networking', 'IT', 'B-202', 2, 0, 'Protocol layers, TCP/IP, routing, and wireless networking.'),
  ('978-0262035613', 'Deep Learning', 'Ian Goodfellow', 'MIT Press', 2020, 'AI & ML', 'AI&ML', 'C-301', 3, 3, 'Foundations of neural networks, CNNs, and sequence modeling.')
on conflict (isbn) do nothing;
