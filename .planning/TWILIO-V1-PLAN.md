# Twilio V1 Plan

## Objective
Ship a backward-compatible Twilio send path with lean reply handling and Supabase backend support.

## Phase 1: Non-Destructive Client Foundations
- Add a local settings model for send mode preference.
- Add a Twilio workspace configuration screen.
- Add typed config models for Twilio + backend settings.
- Keep existing Android direct-SMS behavior unchanged.
- Gate new Twilio UI behind additive navigation/settings entry points.

## Phase 2: Supabase Backend Scaffold
- Add Supabase project structure to repo.
- Define database schema for workspaces, outbound messages, recipients, replies, and subscription states.
- Implement Edge Function for outbound send.
- Implement Edge Function for Twilio status callbacks.
- Implement Edge Function for Twilio inbound webhooks.

## Phase 3: Twilio Send Path In App
- Add a Twilio service client in React Native.
- Update compose/send UX to choose effective send mode.
- Send message batches through backend when mode is `Twilio`.
- Show per-recipient progress and final result summary.
- Preserve existing summary flow for `Phone SMS`.

## Phase 4: Lean Reply Handling
- Persist inbound replies server-side.
- Parse commands:
  - `STOP`
  - `START`
  - `JOIN`
  - `REMOVE`
  - `HELP`
- Show a minimal activity/reply log in app for Twilio sends/workspace.
- Do not build a full threaded inbox.

## Phase 5: Hardening
- Encrypt Twilio secrets at rest.
- Add validation for credential/config entry.
- Normalize phone numbers before send.
- Add basic abuse/rate safety checks.
- Improve failure reporting and retry behavior.

## Phase 6: Store Readiness
- Draft privacy policy requirements.
- Add in-app disclosures for contacts access and Twilio send behavior.
- Document platform differences:
  - Android can use local phone SMS
  - iOS uses Twilio path
- Prepare App Store / Play submission checklist.

## Verification Checklist
- Existing Android direct SMS still works.
- Existing local groups still load.
- Offline group browsing still works.
- User can configure Twilio workspace.
- Twilio outbound sends succeed with valid credentials.
- Twilio delivery status updates are persisted.
- Inbound replies are captured.
- STOP/START style commands update subscription state.

## First Implementation Slice
- Add settings storage and a Twilio config screen.
- Introduce Twilio mode selection in a non-breaking way.
- Scaffold Supabase schema and Edge Functions.
- Do not modify the current Android SMS bridge in the first slice.
