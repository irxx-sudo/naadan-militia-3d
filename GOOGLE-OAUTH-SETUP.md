# Google sign-in for V1.6.1 staging

**Verified for the owner in Chrome.** Google returned the browser to [staging](https://naadan-militia-3d.pages.dev/). Supabase recorded one recent Google sign-in linked to the same email identity. The existing name, level and match history were present. The lobby retained 50 XP after reload. The callback parameters were cleared. The session was left signed in to avoid signing the owner out on other devices.

## Current configuration

- The [Google project](https://console.cloud.google.com/auth/clients?project=naadan-militia-3d-staging) is naadan-militia-3d-staging. Billing was not enabled. The web client is Naadan Militia 3D Staging Web. The audience is External in Testing with one listed tester. Only basic identity is requested.
- The origin is `https://naadan-militia-3d.pages.dev`. Google's redirect URI is `https://gebffjmpyyzccdzfuxzj.supabase.co/auth/v1/callback`. Supabase returns the player to the Pages root.
- The [Supabase provider](https://supabase.com/dashboard/project/gebffjmpyyzccdzfuxzj/auth/providers) is enabled. Keep the Google client secret only there. Keep nonce and email checks enabled. Review the [redirect allowlist](https://supabase.com/dashboard/project/gebffjmpyyzccdzfuxzj/auth/url-configuration) after URL changes.
- Pages uses `VITE_AUTH_MODE=team-google-email`. This controls the visible login choices. It does not enforce a signup allowlist. Treat the website as publicly reachable. Email confirmation and recovery delivery are limited to Supabase project team addresses.

## Remaining checks

1. For another approved tester, open [Audience](https://console.cloud.google.com/auth/audience?project=naadan-militia-3d-staging), choose **Add users**, enter the tester's Google address and save. Keep the project in Testing.
2. In a separate browser profile, choose **Continue with Google**. Confirm the displayed address and complete Google's verification. Create a player if prompted. In **Friends → Account**, copy the player ID. Reload and compare it on a second device. Test sign-out only with a test account because it affects other sessions.
3. Check live cancellation, revocation and account switching. Automated tests cover simulated access denial using query and fragment errors. Verify any required domain ownership, public policies and Google review before expanding access. See [Supabase's Google guide](https://supabase.com/docs/guides/auth/social-login/auth-google).
