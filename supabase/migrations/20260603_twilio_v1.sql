create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  workspace_code text not null unique,
  name text not null default '',
  twilio_account_sid text not null,
  twilio_api_key_sid text not null,
  twilio_api_key_secret text not null,
  messaging_service_sid text not null default '',
  from_number text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.outbound_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_message_id text not null default '',
  group_name text not null default '',
  body text not null,
  send_mode text not null default 'twilio',
  created_by_device_id text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.outbound_recipients (
  id uuid primary key default gen_random_uuid(),
  outbound_message_id uuid not null references public.outbound_messages(id) on delete cascade,
  phone_number text not null,
  contact_name text not null default '',
  twilio_message_sid text,
  status text not null default 'queued',
  error_code text,
  error_message text,
  last_status_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists outbound_recipients_message_idx
  on public.outbound_recipients(outbound_message_id);

create index if not exists outbound_recipients_phone_idx
  on public.outbound_recipients(phone_number);

create table if not exists public.inbound_replies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  from_number text not null,
  to_number text not null default '',
  body text not null,
  normalized_body text not null default '',
  twilio_message_sid text,
  command_type text,
  received_at timestamptz not null default timezone('utc', now())
);

create index if not exists inbound_replies_workspace_idx
  on public.inbound_replies(workspace_id, received_at desc);

create table if not exists public.subscription_states (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  phone_number text not null,
  state text not null default 'active',
  source text not null default 'manual',
  updated_at timestamptz not null default timezone('utc', now()),
  unique(workspace_id, phone_number)
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists workspaces_touch_updated_at on public.workspaces;
create trigger workspaces_touch_updated_at
before update on public.workspaces
for each row execute function public.touch_updated_at();
