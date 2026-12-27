-- OPTIONAL PEER SIGNALING MIGRATION. NOT APPLIED TO NEON.
-- Requires explicit owner approval before any real database change.
-- Disposable integration test may apply this after the base schema.
-- SDP and ICE are short-lived; never store avatar positions here.
begin;
create table if not exists ludd_city.peer_presence (
 player_id uuid primary key references ludd_city.player(id) on delete cascade,
 city_id uuid not null references ludd_city.city(id) on delete cascade,
 session_digest char(64) not null references ludd_city.session(token_digest) on delete cascade,
 epoch uuid not null,
 touched_at timestamptz not null default now()
);
create index if not exists ludd_peer_presence_city on ludd_city.peer_presence(city_id,touched_at);
create table if not exists ludd_city.peer_signal (
 id bigint generated always as identity primary key,
 city_id uuid not null references ludd_city.city(id) on delete cascade,
 sender_id uuid not null references ludd_city.player(id) on delete cascade,
 sender_epoch uuid not null,
 recipient_id uuid not null references ludd_city.player(id) on delete cascade,
 recipient_epoch uuid not null,
 type varchar(8) not null check(type in ('offer','answer','ice')),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 created_at timestamptz not null default now(),
 check(sender_id<>recipient_id)
);
create index if not exists ludd_peer_inbox on ludd_city.peer_signal(city_id,recipient_id,recipient_epoch,id);
create index if not exists ludd_peer_rate on ludd_city.peer_signal(sender_id,created_at);
create index if not exists ludd_peer_expiry on ludd_city.peer_signal(city_id,created_at);
commit;
