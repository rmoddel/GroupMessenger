# Integrations

## Device Permissions
- `READ_CONTACTS`: requested in `src/services/contacts.ts` for Android before loading contacts.
- `SEND_SMS`: requested in `src/services/sms.ts` for Android before sending messages.
- `INTERNET`: declared in Android manifest, though current app behavior is local/device-only.

## Native Modules
- `react-native-contacts`
  - Used by `src/services/contacts.ts`
  - Provides device contacts, then app code normalizes them into the local `Contact` type.
- `SmsModule`
  - JS wrapper: `src/services/sms.ts`
  - Android implementation: `android/app/src/main/java/com/groupmessenger/sms/SmsModule.java`
  - Capabilities:
    - Send single or multipart SMS
    - Retry transient failures in JS
    - Open the default SMS app with a prefilled message

## Storage
- AsyncStorage key: `@groups`
- Stored data model: serialized array of `Group` objects with embedded contacts

## Navigation
- Native stack navigation with screens:
  - `Home`
  - `Contacts`
  - `Group`
  - `Compose`

## Platform Integration Gaps
- iOS contacts permission flow is not explicitly handled; the service returns `true` on iOS and relies on library/runtime behavior.
- No iOS SMS bridge exists, so compose/send flows are effectively Android-only.
- No backend, analytics, push, crash reporting, or remote configuration integrations are present.
