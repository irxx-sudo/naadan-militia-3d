# Google OAuth Setup Guide — V1.6.1

*Never paste OAuth Client Secrets, passwords, or service-role keys into chat or commit them to Git.*

## Step-by-Step

1. Open **Google Cloud Console → APIs & Services → Credentials**.
2. Configure the **OAuth Consent Screen** (External → App name: `Naadan Militia 3D`, developer contact email, authorized domain `supabase.co`).
3. Click **Create Credentials → OAuth client ID → Web application**.
4. Under **Authorized JavaScript origins**, add:
   - `https://naadan-militia-3d.pages.dev`
   - `http://localhost:5173`
   - `http://localhost:2567`
5. Under **Authorized redirect URIs**, add your **Supabase callback URL** (shown in Supabase Dashboard → Authentication → Providers → Google):
   - `https://<your-project-ref>.supabase.co/auth/v1/callback`
6. Copy the generated **Client ID** and **Client Secret** directly into **Supabase Dashboard → Authentication → Providers → Google** and click **Save**.
7. Test on staging (`https://<project>.pages.dev`) across iPhone Safari, Android Chrome, and Desktop Chrome before claiming live Google Sign-In is verified.

## Current Status
Live Google OAuth credentials are **not** configured in this local build. The login screen honestly shows that account sign-in is unconfigured while keeping full Guest, Offline Battle, and Private Room play enabled.
