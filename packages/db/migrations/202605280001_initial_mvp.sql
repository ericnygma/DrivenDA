create extension if not exists "pgcrypto";
create extension if not exists "postgis";

create schema if not exists app_private;

create type public.user_role as enum ('dispatcher', 'driver', 'admin');
create type public.trip_status as enum (
  'draft', 'pending_assign', 'sent', 'accepted',
  'on_way', 'arrived', 'picked_up', 'complete',
  'declined', 'cancelled', 'no_show'
);
create type public.service_type as enum ('transfer', 'hourly', 'wait_return');
create type public.notification_severity as enum ('quiet', 'loud', 'system');

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  display_name text not null,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  plate text unique not null,
  model text,
  capacity int not null default 4,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.drivers (
  id uuid primary key references public.users(id) on delete cascade,
  display_name text not null,
  phone text not null,
  langs text[] not null default '{}',
  rating_avg numeric(2,1),
  on_duty boolean not null default false,
  shift_start time,
  shift_end time,
  preferred_vehicle_id uuid references public.vehicles(id),
  notes text,
  created_at timestamptz not null default now()
);

create table public.driver_documents (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers(id) on delete cascade,
  kind text not null check (kind in ('license', 'pco', 'dbs', 'insurance')),
  expires_at date not null,
  file_path text,
  created_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  phone text,
  email text,
  type text not null default 'individual' check (type in ('individual', 'corporate')),
  vip boolean not null default false,
  preferred_driver_id uuid references public.drivers(id),
  preferred_vehicle_id uuid references public.vehicles(id),
  billing_mode text not null default 'card' check (billing_mode in ('account', 'card')),
  billing_terms text,
  notes text,
  accessibility text,
  created_at timestamptz not null default now()
);

create table public.client_addresses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  label text not null,
  address text not null,
  geo geography(point),
  is_default boolean not null default false
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  short_id text unique not null,
  status public.trip_status not null default 'draft',
  client_id uuid not null references public.clients(id),
  driver_id uuid references public.drivers(id),
  vehicle_id uuid references public.vehicles(id),
  created_by uuid not null references public.users(id),
  scheduled_at timestamptz not null,
  pickup_addr text not null,
  pickup_geo geography(point),
  drop_addr text not null,
  drop_geo geography(point),
  service public.service_type not null default 'transfer',
  wait_minutes int,
  pax int not null default 1 check (pax > 0),
  flight text,
  notes text,
  special text[] not null default '{}',
  sent_at timestamptz,
  accepted_at timestamptz,
  on_way_at timestamptz,
  arrived_at timestamptz,
  picked_up_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  decline_count int not null default 0,
  fare_quoted numeric(10,2),
  fare_final numeric(10,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trip_events (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  actor_id uuid not null references public.users(id),
  actor_role text not null,
  event text not null,
  from_state public.trip_status,
  to_state public.trip_status,
  reason text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  sender_id uuid not null references public.users(id),
  body text not null check (length(trim(body)) > 0),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  severity public.notification_severity not null default 'quiet',
  title text not null,
  body text not null,
  action text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android', 'web')),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index trips_status_idx on public.trips(status) where status not in ('complete', 'cancelled');
create index trips_scheduled_idx on public.trips(scheduled_at);
create index trips_driver_idx on public.trips(driver_id) where status in ('sent','accepted','on_way','arrived','picked_up');
create index trip_events_trip_idx on public.trip_events(trip_id, created_at desc);
create index messages_trip_idx on public.messages(trip_id, created_at desc);
create index notifications_user_idx on public.notifications(user_id, read_at, created_at desc);
create index driver_documents_expiry_idx on public.driver_documents(expires_at);

create or replace function app_private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid()
$$;

create or replace function app_private.is_dispatcher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(app_private.current_user_role() in ('dispatcher', 'admin'), false)
$$;

create or replace function app_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trips_touch_updated_at
before update on public.trips
for each row execute function app_private.touch_updated_at();

alter table public.users enable row level security;
alter table public.vehicles enable row level security;
alter table public.drivers enable row level security;
alter table public.driver_documents enable row level security;
alter table public.clients enable row level security;
alter table public.client_addresses enable row level security;
alter table public.trips enable row level security;
alter table public.trip_events enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;

create policy "users can read self" on public.users
for select to authenticated
using (id = auth.uid());

create policy "dispatchers read vehicles" on public.vehicles
for select to authenticated
using (app_private.is_dispatcher());

create policy "dispatchers manage vehicles" on public.vehicles
for all to authenticated
using (app_private.is_dispatcher())
with check (app_private.is_dispatcher());

create policy "drivers read self and dispatchers read all" on public.drivers
for select to authenticated
using (id = auth.uid() or app_private.is_dispatcher());

create policy "drivers update duty state" on public.drivers
for update to authenticated
using (id = auth.uid() or app_private.is_dispatcher())
with check (id = auth.uid() or app_private.is_dispatcher());

create policy "dispatchers manage drivers" on public.drivers
for insert to authenticated
with check (app_private.is_dispatcher());

create policy "driver docs visible to owner and dispatch" on public.driver_documents
for select to authenticated
using (driver_id = auth.uid() or app_private.is_dispatcher());

create policy "dispatchers manage driver docs" on public.driver_documents
for all to authenticated
using (app_private.is_dispatcher())
with check (app_private.is_dispatcher());

create policy "dispatchers manage clients" on public.clients
for all to authenticated
using (app_private.is_dispatcher())
with check (app_private.is_dispatcher());

create policy "dispatchers manage client addresses" on public.client_addresses
for all to authenticated
using (app_private.is_dispatcher())
with check (app_private.is_dispatcher());

create policy "dispatchers read all trips drivers read assigned" on public.trips
for select to authenticated
using (app_private.is_dispatcher() or driver_id = auth.uid());

create policy "dispatchers insert trips" on public.trips
for insert to authenticated
with check (app_private.is_dispatcher() and created_by = auth.uid());

create policy "dispatchers update trips drivers update assigned" on public.trips
for update to authenticated
using (app_private.is_dispatcher() or driver_id = auth.uid())
with check (app_private.is_dispatcher() or driver_id = auth.uid());

create policy "trip events visible by trip access" on public.trip_events
for select to authenticated
using (
  app_private.is_dispatcher()
  or exists (
    select 1 from public.trips
    where trips.id = trip_events.trip_id
      and trips.driver_id = auth.uid()
  )
);

create policy "service writes trip events" on public.trip_events
for insert to authenticated
with check (
  app_private.is_dispatcher()
  or exists (
    select 1 from public.trips
    where trips.id = trip_events.trip_id
      and trips.driver_id = auth.uid()
  )
);

create policy "messages visible by trip access" on public.messages
for select to authenticated
using (
  app_private.is_dispatcher()
  or exists (
    select 1 from public.trips
    where trips.id = messages.trip_id
      and trips.driver_id = auth.uid()
  )
);

create policy "messages inserted by trip actors" on public.messages
for insert to authenticated
with check (
  sender_id = auth.uid()
  and (
    app_private.is_dispatcher()
    or exists (
      select 1 from public.trips
      where trips.id = messages.trip_id
        and trips.driver_id = auth.uid()
    )
  )
);

create policy "notifications visible to owner" on public.notifications
for select to authenticated
using (user_id = auth.uid());

create policy "notifications owner can mark read" on public.notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "push tokens visible to owner" on public.push_tokens
for select to authenticated
using (user_id = auth.uid());

create policy "push tokens managed by owner" on public.push_tokens
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select, insert, update on all tables in schema public to authenticated;
