# Server prototype (NOT deployed)
The local city works without a server. This folder contains the first server-owned
command model, prepared Neon SQL migration, credential hashing and PostgreSQL
transaction adapter. No connection string, real identifiers, credentials or personal
names belong here. The schema has been applied only on the separately approved Neon development branch; production remains untouched.

Deployment checklist (some items implemented locally):
- Done: inspect the authorized Neon project and apply schema on its isolated development branch.
- Review provisional login code length, rate limiting policy and sign-in UX. Implement the
  login endpoint with atomic per-account and per-network throttling, uniform responses
  and expiration; issue opaque tokens only after safe authentication. Set CORS to the
  exact Pages origin; avoid browser persistent token storage and never log secrets.
- Provision server-only database credentials in Vercel; instantiate a real PostgreSQL
  pool and wrap service.js with authenticated, size-limited HTTP handlers. Keep SQL
  access private. Test concurrent commands and replay handling against the dev database.
- Create restricted invitation flow and admin-only admission operations. No anonymous signup.
- Integrate the browser with read snapshot, command and revision-stream interfaces.
  Keep local mode clearly separate. Never send a full editable city or client balance
  to the server as an authoritative update. The provisional heartbeat now advances the authoritative shared day from DB time; verify active-session behavior in a real browser/network.
- Evaluate realtime transport after checking the existing racing approach. Movement
  snapshots should be separately rate-limited and use interpolation; own vehicle physics
  must be local. Billing, auth and building commands are transactional and not dependent
  on movement datagrams.
- Do not ship live until roles, 4-session limit, login throttling, replay, backups,
  privacy and physical iPad upload/load/reconnect behavior are verified.

Status: SQL-skjemaet er verifisert i den separate utviklingsgrenen ludd-city-dev.
Hovedgrenen er ikke endret. HTTP-handleren og login.js er udistribuert kode;
en vert må sette pepper, nøyaktig tillatt origin og provide en pålitelig
nettverksnøkkel fra sin betrodde ingress (aldri fra selvoppgitte klientheadere).

GitHub CI now uses a disposable local PostgreSQL 17 service to exercise real SQL,
HTTP login, simultaneous purchases, revision conflicts, retries, salary, role
checks and lockout. Never point server/integration.mjs at Neon.
