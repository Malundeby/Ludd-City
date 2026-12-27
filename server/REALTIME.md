# Realtime decision – 27 December 2026
The existing Ludd City Neon project currently uses Postgres 17. Neon Realtime is
beta and the current official overview specifies Postgres 18 or 19. Enabling the
service also changes project replication settings and restarts computes. Do not
upgrade or turn it on without an explicit decision.
Sources:
- https://neon.com/realtime
- https://neon.com/docs/realtime/how-it-works
- https://supabase.com/docs/guides/realtime/broadcast
- https://supabase.com/docs/guides/realtime/authorization
- https://supabase.com/docs/guides/realtime/limits

Existing Racing 911 repo's version 58 onward uses an HTTP API for signaling,
RTCPeerConnection, a relay fallback and adaptive polling. Keep the architectural
idea, not the game assets or race-specific implementation.

Recommended first version: authenticated HTTPS API for durable shared-city
snapshots and revision-guarded commands; city revisions can be polled when changes
are infrequent (or move to a sealed live query if the project is upgraded later).
Keep high-frequency player pose data separate from persistent city state, with
WebRTC data channels or an authenticated WebSocket relay. Start at 5 Hz/player,
interpolate remote visuals at render rate, remove ghosts after 3 seconds, do not
integrate remote updates into local physics. No per-frame Postgres writes.
If Supabase Broadcast becomes necessary, use private channels backed by membership
RLS, separate provider and JWT validation; check the current free message budget.
Never ship public channels or anonymous city data. Test same-LAN and separate
networks, reconnect, backgrounding, host absent, four participants, packet loss.

src/shared-client.js implements initial HTTP client, idempotent retry and remote
pose interpolation with tests. No transport or deployed API wired into city UI yet.
