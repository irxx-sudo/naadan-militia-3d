# Google sign-in for staging

**Pending live authorization and verification.** Use [Supabase's Google provider instructions](https://supabase.com/docs/guides/auth/social-login/auth-google). Inspect existing projects before creating a free project. Do not enable billing. Use NAADAN MILITIA 3D, Kappa Interactive branding, an owner-controlled support address and genuine privacy and terms URLs. Choose External and the minimum identity scopes. Confirm required domain ownership. For an open beta confirm the publishing status supports external users and complete required verification before declaring login public. Testing mode only admits eligible testers.

Create a web OAuth client. Add the confirmed Pages HTTPS origin as an authorized JavaScript origin. Copy the exact callback displayed in Supabase Authentication → Google into Google's redirect URI field. The callback returns to Supabase first. Supabase then returns to the exact Pages root. Enter the client ID and secret directly in the provider screen. No Google secret goes to the game, repository or Pages.

Use a new tester, returning tester, cancellation, rejected consent and logout. Check PKCE return in the same browser, refresh, sign-in on a second device and a non-test account before claiming public access. Verify the callback query is cleared and no credentials reach third-party logs.
