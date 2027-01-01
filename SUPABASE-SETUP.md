# Supabase Setup Guide — V1.6.1

Recommended region: **South Asia (Mumbai `ap-south-1`)** or **Singapore (`ap-southeast-1`)** to match Render Singapore and Kerala players.

## Step-by-Step

1. Create a free Supabase project at https://supabase.com/dashboard.
2. Open **SQL Editor** and run these migrations **in exact order**:
   - `migrations/001_social.sql`
   - `migrations/002_supabase.sql`
   - `migrations/003_v161_beta.sql`
3. In **Authentication → URL Configuration**:
   - **Site URL:** `https://naadan-militia-3d.pages.dev`
   - **Redirect URLs:** add:
     - `http://localhost:2567/`
     - `http://localhost:5173/`
     - `https://naadan-militia-3d.pages.dev/`
     - `https://naadan-militia-3d.pages.dev/?recover=1`
     - `https://naadan-militia-3d.onrender.com/`
4. In **Project Settings → API / Database**, copy:
   - **Project URL** & **Publishable/Anon key** → put in **Cloudflare Pages** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) AND Render (`SUPABASE_URL`).
   - **Service Role key** & **Transaction Pooler `DATABASE_URL`** → put in **Render ONLY** (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`). **Never** prefix with `VITE_`.
5. Keep in mind: Supabase Free pauses projects after **7 days of inactivity** — restore manually in Dashboard if paused.
