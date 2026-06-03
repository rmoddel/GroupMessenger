# Structure

## Top-Level
- `App.tsx`: app root, providers, stack navigator
- `src/`: TypeScript application code
- `__tests__/`: Jest tests
- `android/`: Android native project and custom SMS bridge
- `ios/`: iOS native project

## Source Layout
- `src/screens/`
  - `HomeScreen.tsx`: list/delete groups, entry to contact selection
  - `ContactsScreen.tsx`: contact loading, search, sectioning, selection, group creation
  - `GroupScreen.tsx`: inspect one group and route to message compose
  - `ComposeScreen.tsx`: message entry, delay selection, send progress, cancellation
- `src/components/`
  - `ContactItem.tsx`: row rendering for contacts
  - `DelaySelector.tsx`: delay option picker
  - `GroupCard.tsx`: row/card rendering for saved groups
- `src/services/`
  - `contacts.ts`
  - `storage.ts`
  - `sms.ts`
- `src/types/`
  - `index.ts`: shared app types and delay constants

## Native Structure
- Android SMS bridge:
  - `android/app/src/main/java/com/groupmessenger/sms/SmsModule.java`
  - `android/app/src/main/java/com/groupmessenger/sms/SmsPackage.java`
- Android app bootstrap:
  - `MainActivity.kt`
  - `MainApplication.kt`
- iOS bootstrap:
  - `ios/GroupMessenger/AppDelegate.swift`

## Missing Project Structure
- No dedicated docs folder besides the generated `.planning/` content.
- No reusable theme/constants module.
- No dedicated hooks, state management layer, or feature-folder organization.
