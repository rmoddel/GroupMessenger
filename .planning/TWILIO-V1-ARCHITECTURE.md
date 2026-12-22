# Twilio V1 Architecture

## Goal
Add a Twilio-backed send path and reply handling without breaking the current Android direct-SMS experience.

## Product Shape
- Android supports two send modes:
  - `Phone SMS`
  - `Twilio`
- A per-user default send mode is stored locally.
- iOS supports only `Twilio`.
- Groups and contacts remain device-local.
- Server stores only the minimum needed for Twilio messaging workflows.

## Core Principle
Do not replace the current local Android flow. Layer Twilio on top of it.

## Client Responsibilities
- Manage local groups and contact selection.
- Preserve existing AsyncStorage-based group storage.
- Let users configure:
  - Twilio Account SID
  - Twilio API Key SID
  - Twilio API Key Secret
  - Messaging Service SID or Twilio `from` number
  - Supabase workspace identifier
- Send selected numbers and message content to backend only at send time.
- Render delivery status for Twilio sends.
- Render a lightweight reply/activity log for Twilio sends.
- Keep Android phone-SMS send flow available and defaultable.

## Backend Responsibilities
- Accept outbound send requests from mobile clients.
- Use stored or per-request Twilio workspace configuration to send messages.
- Persist outbound message records and recipient status.
- Receive Twilio status callbacks.
- Receive inbound message webhooks.
- Apply simple command handling:
  - `STOP`
  - `START`
  - `JOIN`
  - `REMOVE`
  - `HELP`
- Persist opt-out / membership state for Twilio-managed recipients.

## Supabase Responsibilities
- Postgres storage
- Edge Functions for outbound send + webhook handlers
- Row-level access strategy later if app auth is introduced
- Realtime is optional, not required for v1

## Proposed Data Model
### workspaces
- `id`
- `name`
- `workspace_code`
- `twilio_account_sid`
- `twilio_api_key_sid`
- `twilio_api_key_secret_encrypted`
- `messaging_service_sid`
- `from_number`
- `created_at`
- `updated_at`

### outbound_messages
- `id`
- `workspace_id`
- `client_message_id`
- `group_name`
- `body`
- `send_mode`
- `created_at`
- `created_by_device_id`

### outbound_recipients
- `id`
- `outbound_message_id`
- `phone_number`
- `contact_name`
- `twilio_message_sid`
- `status`
- `error_code`
- `error_message`
- `last_status_at`

### inbound_replies
- `id`
- `workspace_id`
- `from_number`
- `to_number`
- `body`
- `normalized_body`
- `twilio_message_sid`
- `command_type`
- `received_at`

### subscription_states
- `id`
- `workspace_id`
- `phone_number`
- `state`
- `source`
- `updated_at`

## Security Position For V1
- Better than raw Auth Token in app, but still prototype-grade.
- Mobile clients may hold Twilio API key material for now.
- Backend must encrypt stored API secrets.
- Long-term target should be workspace auth plus server-managed credentials.

## Compatibility Rules
- `src/services/storage.ts` stays authoritative for local groups.
- Existing Android native SMS bridge remains intact.
- Twilio additions must be additive, not destructive.
- Reinstall/upgrade should not remove local behavior expectations.

## Delivery Model
- Outbound:
  1. User selects Twilio send mode
  2. Client sends body + selected phone numbers + local group name + workspace reference
  3. Backend sends one Twilio API request per recipient
  4. Backend stores message and recipient records
  5. Twilio callbacks update delivery status
- Inbound:
  1. Twilio webhook hits Supabase function
  2. Backend stores reply
  3. Backend detects commands
  4. Backend updates subscription state

## Scope Cuts
- No full conversation threads in v1
- No multi-workspace user accounts in v1
- No remote contact sync in v1
- No advanced campaign scheduling in v1
