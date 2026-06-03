# Stack

## Summary
- Mobile app built with React Native `0.83.1` and React `19.2.0`.
- TypeScript is enabled for app code; Android native bridge is implemented in Java and app shell code uses Kotlin/Swift defaults.
- Navigation uses `@react-navigation/native` and `@react-navigation/native-stack`.
- Persistence uses `@react-native-async-storage/async-storage`.
- Device integrations use `react-native-contacts` and a custom Android `SmsModule`.

## Application Layer
- Entry point: `App.tsx`
- UI is organized into `src/screens`, `src/components`, `src/services`, and `src/types`.
- Styling is inline via `StyleSheet.create`; no shared theme system is present.

## Runtime Dependencies
- `@react-native-async-storage/async-storage`: local persistence for saved groups.
- `@react-navigation/native`, `@react-navigation/native-stack`: screen navigation.
- `react-native-contacts`: native contact access.
- `react-native-safe-area-context`, `react-native-screens`: React Navigation support.

## Tooling
- Package manager lockfile: `package-lock.json`
- Test runner: Jest with the stock `react-native` preset.
- Linting: ESLint via `npm run lint`
- Bundling/transforms: Metro + Babel with `module:@react-native/babel-preset`

## Platform Notes
- Android manifest requests `READ_CONTACTS` and `SEND_SMS`.
- iOS project exists, but SMS sending is Android-only in the current JS/native implementation.
- Android release signing still uses the debug keystore in `android/app/build.gradle`.
