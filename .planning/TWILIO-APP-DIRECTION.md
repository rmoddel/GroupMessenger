# Twilio App Direction

## Locked Constraints
- Keep all planning artifacts under `.planning/`.
- Preserve backward compatibility on Android.
- Current device-local flow must continue to work after reinstall and upgrades.
- Existing local group creation and offline access must remain.
- No mandatory login for the existing Android direct-SMS flow.

## Product Direction Chosen So Far
- Preferred send path: Twilio-backed sending.
- Preserve optional direct phone SMS sending on Android.
- Backend default: serverless unless a materially better option appears.
- Backend should be Twilio-account agnostic.
- Users should be able to supply their own Twilio credentials/config and use the app against a shared backend.
- Team use is in scope: multiple users may use the same Twilio account/workspace.
- Contacts should stay device-local and only be sent at message time.
- Support both:
  - Twilio/business sender path
  - phone-native sender path where supported
- Inbound replies are required for join/leave style flows.
- Target platforms: Android and iOS where feasible.
- User has no privacy policy, support site, or submission/legal setup yet.

## Immediate Implications
- Android direct SMS must remain as a first-class fallback path.
- iOS cannot mirror Android direct SMS; its production path should be Twilio/backend based.
- Join/leave via inbound SMS requires a persistent backend store and Twilio webhook handling.
- Team/shared usage with no login is only practical for single-device or manually shared credentials; true shared workspaces likely need lightweight app identity.
- Raw Twilio master credentials should not be the long-term client credential format.

## Finalized V1 Decisions
- Backend hosting: managed multi-tenant.
- Backend stack: Supabase.
- Preferred send path: Twilio.
- Android fallback: retain existing direct phone SMS path.
- Android setting: allow a per-user default send path.
- iOS send path: Twilio only.
- Credential entry: users may enter Twilio credentials/config in the app.
- Credential shape for implementation: Account SID + API Key SID + API Key Secret + Messaging Service SID or Twilio number.
- Team sharing for v1: multiple users may manually enter the same Twilio/workspace config.
- Inbound scope for v1: lean reply handling, not a full threaded inbox.
- Backend scope for v1: simplest viable path.
- Migration rule: never remove the current Android phone-SMS path without explicit approval.

## Latest User Lean
- Multi-tenant managed backend is preferred; per-user backend deployment is not desired.
- Fastest path is acceptable initially, even if it requires a later maturity upgrade.
- Manual re-entry of the same Twilio configuration across teammates is currently considered acceptable.
- Android should support a user-default send path.
- iOS should use the Twilio path.
- Backend/data scope should take the simplest path forward.
- Lean v1 is approved.
- Supabase is approved.
- Android direct SMS retention is explicitly confirmed.

## Architecture Reality Checks
- Per-download backend deployment is not realistic for a consumer/mobile distribution model.
- Manual sharing of Twilio config is workable for a prototype, but poor for rotation, revocation, and auditability.
- Full two-way threaded messaging materially increases scope:
  - webhook persistence
  - conversation/thread model
  - inbound routing
  - read state/sync
  - conflict handling across devices
- The simplest viable backend path is not full inbox; it is outbound campaigns plus inbound command/reply capture.

## V1 Scope Boundary
- Include:
  - local groups remain on device
  - Android direct SMS unchanged as fallback
  - Twilio workspace configuration UI
  - Twilio outbound send path via Supabase backend
  - delivery status tracking
  - inbound reply capture
  - command handling for opt-in/out style workflows
  - minimal server-side message/reply history
- Exclude for now:
  - full threaded inbox
  - mandatory login
  - per-user backend deployments
  - server-side contact book persistence
  - advanced team administration
