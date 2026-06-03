# Conventions

## Code Style
- TypeScript components are function components with hooks.
- Named exports are used for screens/services/components; `App` is the default export.
- Styling is colocated in each file with `StyleSheet.create`.
- User-visible errors are typically surfaced via `Alert.alert`.

## Naming
- Screens and components use PascalCase file names.
- Service modules use lowercase file names.
- Types are centralized under `src/types/index.ts`.

## State Management
- Local `useState` and `useEffect` drive most behavior.
- `useFocusEffect` is used on `HomeScreen` to refresh persisted data on navigation focus.
- No global state library is in use.

## Persistence and IDs
- All groups are stored under a single AsyncStorage key.
- Group IDs are generated client-side using timestamp + `Math.random()`.

## Testing Conventions
- Current test coverage is minimal and limited to app render smoke testing.
- No mocks or fixtures exist yet for contacts, storage, or SMS flows.

## Notable Deviations / Smells
- `ContactsScreen` uses `useMemo`, despite the broader repo otherwise favoring simpler direct hook usage.
- Some screens embed non-trivial business logic directly instead of delegating to services.
- The stock README has not been updated to reflect actual product behavior.
