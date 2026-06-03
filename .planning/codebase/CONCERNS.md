# Concerns

## High Risk
- Android release builds are signed with the debug keystore in `android/app/build.gradle`, which is not acceptable for production distribution.
- The app can send bulk SMS directly from the device; there are no guardrails for rate limits, abuse prevention, audit logging, or user confirmation beyond a single modal.
- iOS is shipped as a project target but the core sending feature is Android-only, creating a likely platform expectation mismatch.

## Medium Risk
- Contacts are stored inside each saved group snapshot; contact changes on the device do not propagate to existing groups.
- `src/services/storage.ts` parses persisted JSON without validation or corruption handling.
- `generateId()` uses timestamp + `Math.random()`, which is acceptable for local-only use but not durable if sync/multi-device support is later added.
- The JS layer requests SMS permission more than once in the send flow (`ComposeScreen` and `sendBulkSms`), which is redundant and complicates reasoning.
- Retry logic is based on substring matching error messages from the native module, which is brittle.

## Low Risk
- The README is still the default React Native template, so onboarding and maintenance context are weak.
- Search and grouping logic live in `ContactsScreen`, making the screen relatively large and harder to evolve.
- `openSmsApp` exists in the service layer but is not obviously wired into the current UI.

## Missing Non-Functional Work
- Product/platform documentation
- Privacy and permission rationale documentation
- More complete automated tests
- Production signing/release hardening
- Platform capability matrix for Android vs iOS
