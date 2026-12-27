-- Applied only to the approved ludd-city-dev branch. Never run against production without review.
-- V1: one city snapshot per household, revision guard, hashed credentials and sessions.
begin;
create schema if not exists ludd_city;
create table if not exists ludd_city.city (
 id uuid primary key,
 revision bigint not null default 0 check(revision >= 0),
 snapshot jsonb not null check(jsonb_typeof(snapshot) = 'object'),
 updated_at timestamptz not null default now()
);
create table if not exists ludd_city.player (
 id uuid primary key,
 city_id uuid not null references ludd_city.city(id) on delete restrict,
 nickname varchar(24) not null,
 code_hash text not null,
 disabled boolean not null default false,
 created_at timestamptz not null default now(),
 unique(city_id,nickname)
);
create table if not exists ludd_city.session (
 token_digest char(64) primary key,
 player_id uuid not null references ludd_city.player(id) on delete cascade,
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index if not exists ludd_session_expiry on ludd_city.session(expires_at);
create index if not exists ludd_session_player on ludd_city.session(player_id);
create table if not exists ludd_city.login_limit (
 bucket_digest char(64) primary key,
 failures integer not null default 0 check(failures >= 0),
 window_started timestamptz not null default now(),
 blocked_until timestamptz
);
create table if not exists ludd_city.command_receipt (
 city_id uuid not null references ludd_city.city(id) on delete cascade,
 player_id uuid not null references ludd_city.player(id) on delete restrict,
 request_id uuid not null,
 revision bigint not null,
 created_at timestamptz not null default now(),
 primary key(city_id,player_id,request_id)
);
commit;
