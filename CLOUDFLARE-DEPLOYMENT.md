# Cloudflare Pages for staging

Use [Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) with [repository-specific access](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/). Select only irxx-sudo/naadan-militia-3d. Check for an existing project first. Preferred name is naadan-militia-3d. Configure this staging project's primary branch as staging/v1.6.1. Disable other branch previews, especially main. Keep secrets off Pages.

| Setting | Value |
| --- | --- |
| Root | Repository root, leave blank |
| Framework | None |
| Build | `npm run build:client` |
| Output | `dist` |
| NODE_VERSION | 24.18.0 |
| VITE_SERVER_URL | wss://naadan-militia-3d-v161-staging.onrender.com |
| VITE_API_URL | Omit. Derived as HTTPS on the same host. |

Install dev dependencies. Keep NODE_ENV unset during dependency installation. For deterministic installs use `npm ci --include=dev && npm run build:client` if disabling the platform install. The current staging site uses both public auth variables and VITE_AUTH_MODE=team-google-email. Google is enabled in Supabase. Email is limited to project team members. For a new guest-only installation omit both auth variables. Once verified, set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY together using the project's public HTTPS origin and sb_publishable_ key. Rebuild for every change. Never set a service key, database URL or OAuth secret here.

Copy the resulting HTTPS origin without a slash into Render ORIGINS. Register exact root and recovery URLs in Supabase. Do not allow wildcard preview domains. Invitation links originate on the active site. Check them from a second browser.

The build generates dist/_headers with an explicit connect policy. Revalidate HTML, service worker and mutable assets. Only hashed assets are immutable. [Pages SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/) handles navigation without a top-level 404.html. Verify a fresh visit and reload for both root and recovery, service worker activation, application manifest, icon, rigged hero and audio downloads, then an offline match after cache completion. Check live headers, particularly CSP and cache policy. See [what has run](STAGING-VERIFICATION.md).
