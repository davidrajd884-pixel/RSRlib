# Manual Supabase Database Setup Guide for RSRlib

Follow these steps to connect **RSRlib** to your own free **Supabase (PostgreSQL)** database.

---

## Step 1: Create a Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and sign in (or create a free account).
2. Click **New Project**.
3. Choose your organization, enter:
   - **Name**: `rsrlib`
   - **Database Password**: save this securely.
   - **Region**: select the closest region (e.g., Mumbai `ap-south-1`).
4. Wait ~1–2 minutes for the database to finish provisioning.

---

## Step 2: Create Tables, Indexes & Security Policies (RLS)
1. In your Supabase project sidebar, click **SQL Editor**.
2. Click **New query**.
3. Open [schema.sql](schema.sql) from your project folder (`c:\rsrlib\supabase\schema.sql`), copy the entire SQL script, and paste it into the SQL Editor.
4. Click **Run** (bottom right). You should see `Success. No rows returned`.
5. Click **Table Editor** in the left sidebar to verify all 7 tables were created:
   - `books` (already seeded with 4 starter books)
   - `library_settings` (1 configuration row)
   - `profiles`
   - `transactions`
   - `fines`
   - `reservations`
   - `notifications`

---

## Step 3: Create Role Accounts (Admin, Librarian, Student, Faculty)
Because `schema.sql` uses Supabase Auth + Row Level Security (RLS), user accounts are created in **Authentication**:
1. Go to **Authentication -> Users** in the Supabase Dashboard.
2. Click **Add user -> Create new user** and create your starter accounts:
   - `admin@rsr.edu` (password: `password123`)
   - `librarian@rsr.edu` (password: `password123`)
   - `student@rsr.edu` (password: `password123`)
   - `faculty@rsr.edu` (password: `password123`)
3. By default, the `on_auth_user_created` trigger sets every new signup to `student` for security. Promote your Admin, Librarian, and Faculty accounts by running this SQL in **SQL Editor**:

```sql
update public.profiles set role = 'admin', full_name = 'Admin User', department = 'Administration', member_code = 'RSR-ADM-01'
where email = 'admin@rsr.edu';

update public.profiles set role = 'librarian', full_name = 'Librarian Desk', department = 'Central Library', member_code = 'RSR-LIB-02'
where email = 'librarian@rsr.edu';

update public.profiles set role = 'faculty', full_name = 'Dr. Meenakshi Rao', department = 'CSE', member_code = 'RSR-FAC-101', max_books = 8
where email = 'faculty@rsr.edu';
```

---

## Step 4: Get Your Project URL & Publishable Key
1. **Find your Project URL** (any of these 3 ways):
   - Click the **Connect** button at the top of your Supabase Dashboard (under **App Frameworks** / **Data API** you'll see `https://<your-project-id>.supabase.co`).
   - Or open **Integrations -> Data API** (or **Project Settings -> Data API**) to copy the **URL**.
   - Or look at your browser address bar when inside your project (`https://supabase.com/dashboard/project/<project-id>`) — your Project URL is `https://<project-id>.supabase.co`.
2. **Find your Publishable Key**:
   - Open **Project Settings -> API Keys** in the left sidebar and copy the **Publishable key** (`sb_publishable_...`, or legacy `anon` public key).
3. Open `js/supabase-config.js` in `c:\rsrlib\js\supabase-config.js` and paste those values.
   > **Security Reminder:** Never put your `sb_secret_...` or `service_role` key into any HTML or JS file in `c:\rsrlib`.

---

## Step 5: Verify Data API Access
1. Go to **Project Settings -> Data API** and confirm the `public` schema is exposed.
2. Open **Authentication -> URL Configuration** and add your site URL (for local testing: `http://localhost:8091`) to **Redirect URLs**.
3. If you want to test queries immediately in SQL Editor, run:
```sql
select id, title, department, available_copies from public.books;
select full_name, email, role from public.profiles;
```
