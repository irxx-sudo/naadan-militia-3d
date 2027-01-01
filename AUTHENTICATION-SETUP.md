# Authentication verification

**Live status** — Supabase, Google, email and password recovery are unverified. No real confirmation or reset email has been verified. Guest play remains independent. The local two-browser test substituted identity and HTTP responses and exercised the real social handlers, local PostgreSQL and Colyseus. It cannot establish provider availability.

## Email

Enable email/password with confirmation required. Use the [exact redirects](SUPABASE-SETUP.md). [Supabase default SMTP](https://supabase.com/docs/guides/auth/auth-smtp) is restricted to team addresses and two sends per hour. For external testers use custom SMTP with a verified sender domain and reviewed DNS records. [Resend Free](https://resend.com/pricing) is one option subject to its daily and monthly caps and sender verification. Check the Auth rate limits separately. No provider purchase, domain registration or payment entry is authorized.

## Acceptance record to collect

- Verify a new email registration, duplicate submission, actual inbox arrival, confirmation, incorrect password, sign-in, session renewal, expiry, offline error handling and logout. Follow the recovery link in the requesting browser, change the password, verify the previous password fails and the new password works. Test expired and reused links. Do not record passwords or magic links.
- Complete [Google login checks](GOOGLE-OAUTH-SETUP.md). Test revoked authorization and account switching in a separate browser.
- As two registered testers, verify unique IDs, case-insensitive names, guest migration, outfits, selected hero, missions, achievements and ranked results after sign-out and on another device. Save from two sessions and confirm obsolete revisions are rejected. Verify local graphics and controls stay device-specific.
- Verify find, request, decline, accept, remove, block, mute, report, unread counts, private text, roster, ready, shareable link, invite-only join, team queue and rematch. Include an unrelated account for negative access checks and confirm the private thread stays private.
- Verify a legitimate online result once, a separate offline match with no competitive award, and the rendered leaderboard after cache expiry. Use only disposable accounts with consent.
