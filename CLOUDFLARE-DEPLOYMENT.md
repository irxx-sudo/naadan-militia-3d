# Cloudflare Pages Deployment Guide — V1.6.1

Frontend is **100% static** (`44 MB` total, `99` files, largest file `11 MB` — well inside Cloudflare Pages' **25 MiB per-file** and **20,000-file** free limits). **No Cloudflare R2 required.**

## Dashboard Setup (Free Tier)

1. Push this repository to GitHub (verify `.env`, `node_modules/`, `dist/`, `server-dist/`, and `*.zip` are ignored).
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select the repo.
3. Configure build settings:
   - **Production branch:** `main` (or staging branch first!)
   - **Build command:** `npm run build:client`
   - **Build output directory:** `dist`
4. Add **PUBLIC** build-time Environment Variables (Settings → Environment Variables):
   ```env
   VITE_SERVER_URL=wss://naadan-militia-3d.onrender.com
   VITE_API_URL=https://naadan-militia-3d.onrender.com
   VITE_SUPABASE_URL=https://<your-project>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-anon-key>
   ```
   *(Never add `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `ADMIN_PASSWORD_HASH` to Cloudflare Pages!)*
5. Deploy and test on the generated `*.pages.dev` **staging URL** before pointing your custom domain or replacing the live site.
6. Update `ORIGINS` on Render to include your exact `https://<project>.pages.dev` origin.

## Caching & Headers
Automatically applied via `public/_headers`:
- `/assets/*`: `public, max-age=31536000, immutable`
- `/models/*`, `/art/*`, `/sfx/*`, `/audio/*`: `public, max-age=604800`
- `/index.html`: `no-cache, must-revalidate`
- `/sw.js`: `no-cache, no-store, must-revalidate`

## Rollback
In Cloudflare Pages → Deployments, select the previous healthy deployment and click **Rollback to this deployment** (instant, zero downtime).
