# Authentication verification

**Hosted status** — Email/password is enabled with confirmation required. [Generated signup and recovery links](https://supabase.com/docs/reference/javascript/auth-admin-generatelink) were verified through the public SDK using a temporary address. Unconfirmed login failed. Confirmation, login, token refresh, logout and password change passed. Reused links and the old password failed. This bypassed mail delivery. A local browser fixture separately exercised the recovery callback. The Google provider is enabled. A Google login returned the owner to their existing staging account in Chrome. See [the verification record](GOOGLE-OAUTH-SETUP.md).

## Finish the inbox test

1. Use a project team member's inbox that has no game account yet. Open [staging](https://naadan-militia-3d.pages.dev/) in a normal browser tab. Choose Create account, use that address and a unique password, then submit.
2. Open the verification link in that same browser profile. Create a player, copy the player ID under Account, then sign out and sign in again. Confirm the ID is unchanged.
3. Sign out. Choose Sign in with Email, enter the address and select Forgot password. Open the latest mail in the same browser. Set a new password, sign out, and check that only the new password works.
4. If mail is missing, check spam and Auth logs. Avoid rapid resends. For public registration, configure an approved free SMTP sender in Supabase using a domain you already control. Keep external testers on guest play until delivery is verified. Never share passwords, links, or tokens in chat.

## Email

Enable email/password with confirmation required. Use the [exact redirects](SUPABASE-SETUP.md). [Supabase default SMTP](https://supabase.com/docs/guides/auth/auth-smtp) is restricted to team addresses and two sends per hour. For external testers use custom SMTP with a verified sender domain and reviewed DNS records. [Resend Free](https://resend.com/pricing) is one option subject to its daily and monthly caps and sender verification. Check the Auth rate limits separately. No provider purchase, domain registration or payment entry is authorized.

## Acceptance record to collect

- Verify a new email registration, duplicate submission, actual inbox arrival, confirmation, incorrect password, sign-in, session renewal, expiry, offline error handling and logout. Follow the recovery link in the requesting browser, change the password, verify the previous password fails and the new password works. Test expired and reused links. Do not record passwords or magic links.
- Complete [Google login checks](GOOGLE-OAUTH-SETUP.md). Test revoked authorization and account switching in a separate browser.
- As two registered testers, verify unique IDs, case-insensitive names, guest migration, outfits, selected hero, missions, achievements and ranked results after sign-out and on another device. Save from two sessions and confirm obsolete revisions are rejected. Verify local graphics and controls stay device-specific.
- Verify find, request, decline, accept, remove, block, mute, report, unread counts, private text, roster, ready, shareable link, invite-only join, team queue and rematch. Include an unrelated account for negative access checks and confirm the private thread stays private.
- Verify a legitimate online result once, a separate offline match with no competitive award, and the rendered leaderboard after cache expiry. Use only disposable accounts with consent.
