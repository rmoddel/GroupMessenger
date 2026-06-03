# Architecture

## High-Level Shape
- Single-device React Native application.
- No server component and no shared backend state.
- State is mostly screen-local with service helpers for persistence and device APIs.

## Main Flow
1. `HomeScreen` loads saved groups from AsyncStorage.
2. User opens `ContactsScreen` to read device contacts and select members.
3. `ContactsScreen` creates a `Group` and saves it through `storage.ts`.
4. `GroupScreen` shows a saved group's contacts and routes to compose.
5. `ComposeScreen` loads the target group and sends SMS sequentially through `sms.ts`.

## Layers
- Presentation
  - Screens drive user flows and hold most state.
  - Components are presentational helpers such as `GroupCard`, `ContactItem`, and `DelaySelector`.
- Services
  - `contacts.ts`: permissions + contact normalization/grouping
  - `storage.ts`: CRUD over AsyncStorage
  - `sms.ts`: permission request, retry logic, pacing, progress callbacks
- Native bridge
  - Android `SmsModule` performs the actual SMS send/open-app operations.

## Data Model
- `Contact`: `id`, `name`, `phoneNumber`, `labels`
- `Group`: `id`, `name`, `contacts[]`, `createdAt`
- `SendingProgress`: ephemeral UI progress state during bulk send

## Architectural Characteristics
- Simple and direct; minimal abstraction.
- Business logic is split between screens and services rather than centralized in a domain layer.
- Error handling is largely user-alert driven.
- Cancellation is cooperative via a mutable token object rather than true job control.
