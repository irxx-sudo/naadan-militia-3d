# Public beta on Render (one free web service)

One Node process serves the game, matchmaking and WebSockets. HTTPS pages connect over wss:// on the same address, so no VITE_SERVER_URL or ORIGINS is needed. `render.yaml` holds the settings.

## 1. Push to GitHub
Create an empty repository on github.com (no README), then in this folder:

```sh
git init
git add .
git commit -m "Naadan Militia 3D public beta"
git branch -M main
git remote add origin https://github.com/YOUR-USER/naadan-militia-3d.git
git push -u origin main
```

Check `ASSET_LICENSES.md` before making the repository public. A private repository also works.

## 2. Create the service
Render dashboard → New → Blueprint → select the repository → Apply. Confirm the instance type is **Free**. Do not add a paid plan, disk or database.

Manual alternative: New → Web Service; build `npm ci --include=dev && npm run build`; start `npm run play`; health check `/health`; set `NODE_VERSION=24`, `NODE_ENV=production`.

PORT is supplied by Render. Do not set it.

## 3. Verify
Open `https://<service>.onrender.com/health` (expect `"ok":true`). Then create a room on one device and join with the code from another. From a computer with Chrome:

```sh
npm ci
URL=https://<service>.onrender.com node tests/two-clients.mjs
```

## Free plan limits (render.com/docs/free, checked 28 Dec 2026)
- Sleeps after 15 minutes without traffic; waking takes about a minute.
- 750 instance hours per month. Restarts and redeploys end all rooms.
- Outbound bandwidth has a monthly allowance. A first visit downloads tens of MB (models, music, offline cache). Without a payment method, exceeding it suspends free services for the month; with one, you are billed. Watch Billing → usage.

## Security
Leave `ADMIN_PASSWORD_HASH` unset: `/developer` then returns 404. It is meant for your own computer only. Never commit `.env`.

## Other hosts
The `Dockerfile` builds a server-only image (no web pages). For a separately hosted frontend, build with `VITE_SERVER_URL=wss://your-server` and set `ORIGINS=https://your-frontend` on the server. Run a single instance: rooms live in memory.
