# V1.6.1 networking

[Play staging](https://naadan-militia-3d.pages.dev/) as a guest. Create a room and share the code with a second browser. [Check Render](https://naadan-militia-3d-v161-staging.onrender.com/health) if connection is slow.

## Latest hosted account test

[Staging verification](STAGING-VERIFICATION.md) records three authenticated clients completing a private squad round, reconnecting and checking the resulting leaderboard and player history. Isolated follow-up latency was 147–203 ms with a 160 ms median. Latency was much worse during large downloads. The following results are from an earlier guest run.

## Earlier live evidence

- Singapore Render Free, single Node process. Direct Colyseus WSS clients exercised one private lobby, remote movement, ammo and thrust, invalid input, team chat cooldown, reconnect and host transfer, public matchmaking, 4v4 with eight clients and ninth-seat refusal. Health after cleanup showed zero rooms and players. This measured a single room, with automated clients.
- In an isolated room setup took 1,296 ms. Eight application ping round trips were 221, 423, 398, 357, 349, 520, 391 and 462 ms. Median was 394.5 ms. This route performed poorly for a shooter. Recheck from Kerala on Wi-Fi and cellular before release. The Node client reported undefined socket errors around teardown. Normal disconnection versus transport failure remains unresolved.
- Cloudflare → Render was tested separately. The guest home opened over HTTPS. Two independent Chrome processes at 1100 × 650 opened secure sockets, joined one private room, readied and started. The second saw the first move and fuel drop from 100 to 88.33. An earlier 700 × 400 run timed out finding the guest's room button. At 700 × 400 the retest waited for the visible home screen and passed, with remote fuel falling to 89.17.
- After inactivity an actual staging health GET returned 502 in 1.25 s. The following allowed preflight timed out after 12 s. A later GET returned 200 in 0.35 s at 20 seconds uptime. Origin checks then returned 204 and 403 for allowed and unrelated origins. The deployed Pages origin was echoed exactly. Two startup messages and no explicit crash or memory exhaustion were seen in the sampled staging logs. This is consistent with a wake delay but insufficient to establish the cause of every gateway failure.
- The older V1.4 health request initially timed out and later returned 200. A targeted historical log query failed. No definitive diagnosis of V1.4 gateway errors is possible from that sample.

## Local and repeatable checks

Two local browsers passed the same room flow on split origins. The backend accepted the configured origin, rejected another, and shut down on SIGTERM. With the backend stopped a fresh browser still reached the static game, then started bots offline from cache. Run `TEST_WAKE=1 node tests/two-clients.mjs` against a local combined game to simulate a first HTTP 502. The test observed two probes and one room creation. Use `URL` for the browser origin and `SERVER` for the Node client WSS endpoint. Use only staging for synthetic rooms. Do not run these as scheduled probes.

No human match, carrier switch, sustained load, production account, browser-to-browser cross-platform squad or physical phone was tested. Review disconnect codes, latency, CPU, memory and egress before promotion.
