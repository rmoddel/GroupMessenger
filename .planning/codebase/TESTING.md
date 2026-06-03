# Testing

## Current State
- Test framework: Jest
- Config: `jest.config.js` uses the stock `react-native` preset
- Existing tests:
  - `__tests__/App.test.tsx`: single render smoke test for `<App />`

## Coverage Assessment
- Navigation setup is lightly covered by the smoke test only.
- No automated coverage exists for:
  - AsyncStorage CRUD in `src/services/storage.ts`
  - Contact permission and normalization logic in `src/services/contacts.ts`
  - SMS retry/delay/cancellation behavior in `src/services/sms.ts`
  - Screen-level workflows for creating groups, deleting groups, and sending messages
  - Android native bridge behavior

## Testability Notes
- Service modules are testable with mocks around React Native native modules and AsyncStorage.
- Screen flows will require mocking navigation, alerts, permissions, and device APIs.
- Native `SmsModule` would need either instrumentation tests or JS-contract tests with mocks.

## Recommended Next Tests
1. Unit tests for `storage.ts` CRUD and ID shape.
2. Unit tests for `sms.ts` retry, cancellation, and progress updates.
3. Unit tests for `contacts.ts` normalization and label grouping.
4. Component/screen tests for key flows:
   - create group
   - delete group
   - send with empty message
   - permission denied states

## Verification Gaps
- No CI configuration is visible in this repository.
- No end-to-end/device test setup is present.
