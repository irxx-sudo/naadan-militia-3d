# Render staging service

The existing free Singapore web service is naadan-militia-3d-v161-staging. Reuse it. The [health probe](https://naadan-militia-3d-v161-staging.onrender.com/health) and wss://naadan-militia-3d-v161-staging.onrender.com are backend endpoints. The game opens from the frontend.

- Root is the repository root. Runtime is Node, branch staging/v1.6.1, auto-deploy off. The blueprint documents the service. Do not instantiate a duplicate.
- Build with `npm ci --include=dev && npm run build:server`. Start with `npm start`. Only server-dist and runtime dependencies are needed at runtime.
- NODE_VERSION=24.18.0, NODE_ENV=production, HOST=0.0.0.0. Use Render's PORT. Health path /health. Use one instance because rooms and matchmaking live in memory.
- Set ORIGINS to the exact HTTPS Pages origin without a trailing slash. Separate additional approved origins with commas. The service's own origin is also recognized. Originless non-browser clients still require account authorization for protected operations.
- Enter [private account settings](SUPABASE-SETUP.md) in Render only. Leave ADMIN_PASSWORD_HASH unset to disable developer access unless needed. For authorized use generate a fresh hash privately with `node tools/password.mjs` and store only the hash in Render. Never use developer secrets on Pages. Local audit files on free instances are ephemeral.

After a change deploy the verified commit manually, drain active rooms before restarts, and check the version and db separately. A sleeping instance may first return an HTML error. Compare uptime, request and runtime logs, port binding, build exit, memory and database status before attributing a 502. The client retries safe health requests for about 90 seconds with individual timeouts and can cancel. It does not automatically repeat room creation. Room recovery has five attempts. Users can return to offline play. No periodic wake service is configured.
