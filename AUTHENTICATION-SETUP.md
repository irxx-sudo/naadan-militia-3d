# Authentication Setup — V1.6

Naadan Militia 3D V1.6 **never fakes authentication**. Guest play works completely offline and in private code rooms without any external provider.

## Optional Supabase + PostgreSQL Setup

To enable real **Continue with Google**, **Sign in with Email**, **Create Account**, **Forgot Password**, cloud-saved custom heroes, friends list, private messages, and online leaderboards:

1. Create a Supabase project and enable **Email** and (optionally) **Google OAuth** under *Authentication → Providers*.
2. Add your deployed origin (and `http://localhost:2567/` for local dev) to *Redirect URLs*.
3. Run the database migrations against your PostgreSQL database in order:
   - `migrations/001_social.sql`
   - `migrations/002_supabase.sql`
4. Configure **client** (public/publishable only!) environment variables before running `npm run build`:
   ```env
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-anon-key>
   ```
5. Configure **server-only** environment variables (never prefix with `VITE_`, never commit secrets):
   ```env
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   DATABASE_URL=postgres://...
   DATABASE_CA=<optional-pem>
   ```
6. Rebuild (`npm run build`) and launch (`npm run play`).

## What Remains Pending When Unconfigured

Without those credentials, the V1.6 login screen honestly informs the user that account sign-in is not configured on this server, disables fake logins, and provides full Guest, Offline Battle, Training Ground, and Private Code Room play.
