# GroupMessenger UX Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Overhaul the GroupMessenger app with improved UX, background SMS queue with smart batching, and local-only functionality.

**Architecture:** Android foreground service handles SMS queue with batching logic, communicating with React Native via native bridge events. React Native manages UI state via QueueContext, with a global banner showing queue status across all screens.

**Tech Stack:** React Native 0.83.1, TypeScript, Android Kotlin foreground service, AsyncStorage for persistence, react-native-share and react-native-document-picker for export/import.

**Spec:** `docs/superpowers/specs/2026-12-21-ux-overhaul-design.md`

## Global Constraints

- Preserve existing AsyncStorage keys: `@groups`, `@app_settings`, `@twilio_workspaces`
- Android-only (no iOS changes)
- No backend dependencies - all functionality works offline
- Follow existing code patterns (TypeScript, functional components, hooks)
- Existing `AppSettings` interface extended additively with optional fields
- Debug APK build only (no signing configuration)

## Review Focus

1. **Empty group send** - User attempts to send to a group with 0 contacts. Expected: prevent send, show clear error message. Test added to Task 3.
2. **CSV with malformed phone numbers** - Import CSV contains invalid phone numbers (empty, letters, special chars). Expected: skip invalid rows, report count skipped. Test added to Task 9.
3. **Queue cancel during batch pause** - User cancels while service is in the batch pause interval. Expected: cancel takes effect immediately, not after pause completes. Test added to Task 4.
4. **Service killed by Android** - OS kills the foreground service (low memory). Expected: queue state persisted, resume prompt on next app open. Test added to Task 5.
5. **Concurrent queue submissions** - User somehow triggers two send operations. Expected: reject second submission while queue is active. Test added to Task 3.

---

## File Structure

### New Files
| File | Responsibility |
|------|----------------|
| `src/services/queue.ts` | JS interface to native queue module |
| `src/services/history.ts` | Message history CRUD |
| `src/services/export.ts` | CSV export/import logic |
| `src/context/QueueContext.tsx` | Global queue state provider |
| `src/components/QueueBanner.tsx` | Status banner component |
| `src/components/EditGroupMenu.tsx` | Bottom sheet for group actions |
| `src/screens/HistoryScreen.tsx` | Message history list |
| `src/screens/QueueDetailScreen.tsx` | Queue status detail view |
| `android/.../queue/SmsQueueService.kt` | Foreground service with batching |
| `android/.../queue/SmsQueueModule.kt` | React Native bridge |
| `android/.../queue/QueuePackage.kt` | Package registration |

### Modified Files
| File | Changes |
|------|---------|
| `src/types/index.ts` | Add BatchConfig, MessageRecord, QueueState, extended AppSettings |
| `src/services/settings.ts` | Add batch config getters/setters, twilioEnabled flag |
| `src/services/sms.ts` | Remove delay loop, delegate to queue service |
| `src/screens/GroupScreen.tsx` | Redesign layout with action cards, header edit icon |
| `src/screens/ComposeScreen.tsx` | Remove progress UI, submit to queue service |
| `src/screens/SettingsScreen.tsx` | Add batch config, export/import, Twilio toggle |
| `App.tsx` | Wrap with QueueProvider, add new routes |
| `android/app/src/main/AndroidManifest.xml` | Add foreground service permission and declaration |
| `android/.../MainApplication.kt` | Register QueuePackage |
| `package.json` | Add react-native-share, react-native-document-picker, @react-native-community/slider |

---

### Task 1: Extend Types and Settings

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/services/settings.ts`
- Test: `__tests__/settings.test.ts`

**Interfaces:**
- Consumes: existing `AppSettings`, `generateId()` from storage.ts
- Produces: `BatchConfig`, `MessageRecord`, `QueueState`, `QueueItem`, extended `AppSettings` with `batchSize?: number`, `messageDelay?: number`, `batchPause?: number`, `twilioEnabled?: boolean`

- [ ] **Step 1: Write failing test for batch config defaults**

```typescript
// __tests__/settings.test.ts
import { getAppSettings } from '../src/services/settings';

describe('settings', () => {
  it('returns default batch config values for new settings', async () => {
    const settings = await getAppSettings();
    expect(settings.batchSize).toBe(5);
    expect(settings.messageDelay).toBe(2000);
    expect(settings.batchPause).toBe(3000);
    expect(settings.twilioEnabled).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --testPathPattern=settings.test.ts`
Expected: FAIL - properties undefined

- [ ] **Step 3: Add new types to `src/types/index.ts`**

Add after existing interfaces:
```typescript
export interface BatchConfig {
  batchSize: number;
  messageDelay: number;
  batchPause: number;
}

export interface MessageRecord {
  id: string;
  groupId: string;
  groupName: string;
  body: string;
  sentAt: number;
  recipientCount: number;
  successCount: number;
  failedCount: number;
}

export interface QueueItem {
  id: string;
  phoneNumber: string;
  name: string;
  status: 'pending' | 'sending' | 'sent' | 'failed';
  error?: string;
}

export interface QueueState {
  isActive: boolean;
  groupId: string;
  groupName: string;
  message: string;
  items: QueueItem[];
  currentIndex: number;
  successCount: number;
  failedCount: number;
  isInterrupted: boolean;
}
```

Extend `AppSettings`:
```typescript
export interface AppSettings {
  defaultSendMode: SendMode;
  preferredTwilioWorkspaceCode: string;
  deviceId: string;
  batchSize?: number;
  messageDelay?: number;
  batchPause?: number;
  twilioEnabled?: boolean;
}
```

Add to `RootStackParamList`:
```typescript
History: { groupId: string };
QueueDetail: undefined;
```

Remove `DELAY_OPTIONS` constant (no longer needed).

- [ ] **Step 4: Update `src/services/settings.ts` with batch config defaults**

Modify `getAppSettings()` to include:
```typescript
batchSize: typeof parsed.batchSize === 'number' ? parsed.batchSize : 5,
messageDelay: typeof parsed.messageDelay === 'number' ? parsed.messageDelay : 2000,
batchPause: typeof parsed.batchPause === 'number' ? parsed.batchPause : 3000,
twilioEnabled: parsed.twilioEnabled === true,
```

Add new functions:
```typescript
export async function updateBatchConfig(config: Partial<BatchConfig>): Promise<AppSettings>
export async function updateTwilioEnabled(enabled: boolean): Promise<AppSettings>
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- --testPathPattern=settings.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/types/index.ts src/services/settings.ts __tests__/settings.test.ts
git commit -m "extend types and settings with batch config and queue state"
```

---

### Task 2: Message History Service

**Files:**
- Create: `src/services/history.ts`
- Test: `__tests__/history.test.ts`

**Interfaces:**
- Consumes: `MessageRecord` from types, `generateId()` from storage.ts
- Produces: `saveMessageRecord(record: Omit<MessageRecord, 'id'>): Promise<MessageRecord>`, `getHistoryForGroup(groupId: string): Promise<MessageRecord[]>`, `getAllHistory(): Promise<MessageRecord[]>`

- [ ] **Step 1: Write failing test for history service**

```typescript
// __tests__/history.test.ts
import { saveMessageRecord, getHistoryForGroup } from '../src/services/history';

describe('history', () => {
  it('saves and retrieves message records for a group', async () => {
    const record = await saveMessageRecord({
      groupId: 'group-1',
      groupName: 'Family',
      body: 'Hello everyone',
      sentAt: Date.now(),
      recipientCount: 5,
      successCount: 4,
      failedCount: 1,
    });

    expect(record.id).toBeDefined();

    const history = await getHistoryForGroup('group-1');
    expect(history).toHaveLength(1);
    expect(history[0].body).toBe('Hello everyone');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --testPathPattern=history.test.ts`
Expected: FAIL - module not found

- [ ] **Step 3: Implement `src/services/history.ts`**

Storage key: `@message_history`. Implement FIFO deletion at 100 records per group. Use `generateId()` from storage.ts.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- --testPathPattern=history.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/history.ts __tests__/history.test.ts
git commit -m "add message history service with FIFO retention"
```

---

### Task 3: Queue Service (JS Interface)

**Files:**
- Create: `src/services/queue.ts`
- Test: `__tests__/queue.test.ts`

**Interfaces:**
- Consumes: `QueueState`, `QueueItem`, `Contact` from types, NativeModules from react-native
- Produces: `startQueue(groupId: string, groupName: string, message: string, contacts: Contact[]): Promise<void>`, `cancelQueue(): Promise<void>`, `getQueueState(): Promise<QueueState | null>`, `resumeQueue(): Promise<void>`, `dismissInterrupted(): Promise<void>`, `isQueueActive(): Promise<boolean>`

- [ ] **Step 1: Write failing test for queue service interface**

```typescript
// __tests__/queue.test.ts
import { isQueueActive } from '../src/services/queue';

// Mock NativeModules
jest.mock('react-native', () => ({
  NativeModules: {
    SmsQueueModule: {
      isQueueActive: jest.fn().mockResolvedValue(false),
    },
  },
  NativeEventEmitter: jest.fn().mockImplementation(() => ({
    addListener: jest.fn(),
    removeAllListeners: jest.fn(),
  })),
}));

describe('queue service', () => {
  it('checks if queue is active', async () => {
    const active = await isQueueActive();
    expect(active).toBe(false);
  });

  it('rejects concurrent queue submissions', async () => {
    // Test for Review Focus item 5
    const { NativeModules } = require('react-native');
    NativeModules.SmsQueueModule.isQueueActive.mockResolvedValueOnce(true);

    const { startQueue } = require('../src/services/queue');
    await expect(startQueue('g1', 'Test', 'msg', [
      { id: '1', name: 'John', phoneNumber: '+1234567890', labels: [] }
    ])).rejects.toThrow('Queue already active');
  });

  it('rejects empty contact list', async () => {
    // Test for Review Focus item 1
    const { startQueue } = require('../src/services/queue');
    await expect(startQueue('g1', 'Test', 'msg', [])).rejects.toThrow('No contacts');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --testPathPattern=queue.test.ts`
Expected: FAIL - module not found

- [ ] **Step 3: Implement `src/services/queue.ts`**

Bridge to native `SmsQueueModule`. Validate contacts non-empty before calling native. Check `isQueueActive()` before starting new queue. Export event emitter setup for QueueContext to subscribe.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- --testPathPattern=queue.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/queue.ts __tests__/queue.test.ts
git commit -m "add queue service JS interface with validation"
```

---

### Task 4: Android Native Queue Module (Bridge)

**Files:**
- Create: `android/app/src/main/java/com/groupmessenger/queue/SmsQueueModule.kt`
- Create: `android/app/src/main/java/com/groupmessenger/queue/QueuePackage.kt`
- Modify: `android/app/src/main/java/com/groupmessenger/MainApplication.kt`

**Interfaces:**
- Consumes: ReactApplicationContext, ReadableArray, ReadableMap from React Native bridge
- Produces: Native module `SmsQueueModule` with methods: `startQueue(groupId: String, groupName: String, message: String, contacts: ReadableArray, batchSize: Int, messageDelay: Int, batchPause: Int, promise: Promise)`, `cancelQueue(promise: Promise)`, `getQueueState(promise: Promise)`, `resumeQueue(promise: Promise)`, `dismissInterrupted(promise: Promise)`, `isQueueActive(promise: Promise)`

- [ ] **Step 1: Create `QueuePackage.kt`**

```kotlin
// android/app/src/main/java/com/groupmessenger/queue/QueuePackage.kt
package com.groupmessenger.queue

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class QueuePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(SmsQueueModule(reactContext))
    }
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
```

- [ ] **Step 2: Create `SmsQueueModule.kt` stub**

```kotlin
// android/app/src/main/java/com/groupmessenger/queue/SmsQueueModule.kt
package com.groupmessenger.queue

import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule

class SmsQueueModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    override fun getName() = "SmsQueueModule"

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    @ReactMethod
    fun startQueue(groupId: String, groupName: String, message: String,
                   contacts: ReadableArray, batchSize: Int, messageDelay: Int,
                   batchPause: Int, promise: Promise) {
        // Delegates to SmsQueueService - implemented in Task 5
        promise.resolve(null)
    }

    @ReactMethod
    fun cancelQueue(promise: Promise) {
        // Test for Review Focus item 3: cancel must work during batch pause
        promise.resolve(null)
    }

    @ReactMethod
    fun getQueueState(promise: Promise) {
        promise.resolve(null)
    }

    @ReactMethod
    fun resumeQueue(promise: Promise) {
        promise.resolve(null)
    }

    @ReactMethod
    fun dismissInterrupted(promise: Promise) {
        promise.resolve(null)
    }

    @ReactMethod
    fun isQueueActive(promise: Promise) {
        promise.resolve(false)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
```

- [ ] **Step 3: Register package in `MainApplication.kt`**

Add import: `import com.groupmessenger.queue.QueuePackage`
Add to `getPackages()`: `packages.add(QueuePackage())`

- [ ] **Step 4: Verify build compiles**

Run: `cd android && ./gradlew assembleDebug`
Expected: BUILD SUCCESSFUL

- [ ] **Step 5: Commit**

```bash
git add android/app/src/main/java/com/groupmessenger/queue/ android/app/src/main/java/com/groupmessenger/MainApplication.kt
git commit -m "add native queue module bridge (stub implementation)"
```

---

### Task 5: Android Foreground Service with Batching

**Files:**
- Create: `android/app/src/main/java/com/groupmessenger/queue/SmsQueueService.kt`
- Modify: `android/app/src/main/AndroidManifest.xml`
- Modify: `android/app/src/main/java/com/groupmessenger/queue/SmsQueueModule.kt`

**Interfaces:**
- Consumes: Android SmsManager, SharedPreferences, NotificationManager
- Produces: Foreground service that processes queue with batching logic, persists state to SharedPreferences, emits events to React Native

- [ ] **Step 1: Add permissions to AndroidManifest.xml**

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```

Add inside `<application>`:
```xml
<service
    android:name=".queue.SmsQueueService"
    android:foregroundServiceType="dataSync"
    android:exported="false" />
```

- [ ] **Step 2: Implement `SmsQueueService.kt`**

Key implementation points:
- Extend `Service`, implement `onStartCommand` returning `START_STICKY`
- Create notification channel "Message Queue" on first start
- Show notification: "Sending to [Group Name] - X/Y"
- Add cancel action to notification via PendingIntent
- Batching loop: send `batchSize` messages with `messageDelay` between each, then pause `batchPause`
- Use `Handler` or coroutines for delays - check cancel flag after EACH delay (Review Focus item 3)
- Persist queue state to SharedPreferences before each send (Review Focus item 4)
- On completion, save to history and broadcast completion event
- On interrupt/cancel, preserve remaining items with `isInterrupted: true`

- [ ] **Step 3: Wire `SmsQueueModule.kt` to service**

Update `startQueue` to start service with Intent extras.
Update `cancelQueue` to send cancel broadcast to service.
Update `getQueueState` to read from SharedPreferences.
Update `resumeQueue` to restart service with existing queue.
Update `isQueueActive` to check service running state.

- [ ] **Step 4: Verify build and basic function**

Run: `cd android && ./gradlew assembleDebug`
Expected: BUILD SUCCESSFUL

- [ ] **Step 5: Commit**

```bash
git add android/app/src/main/AndroidManifest.xml android/app/src/main/java/com/groupmessenger/queue/
git commit -m "implement foreground service with batching and persistence"
```

---

### Task 6: Queue Context and Banner

**Files:**
- Create: `src/context/QueueContext.tsx`
- Create: `src/components/QueueBanner.tsx`
- Modify: `App.tsx`

**Interfaces:**
- Consumes: `QueueState` from types, queue service functions, NativeEventEmitter
- Produces: `QueueProvider` component, `useQueue()` hook returning `{ state: QueueState | null, cancel: () => Promise<void>, resume: () => Promise<void>, dismiss: () => Promise<void> }`, `QueueBanner` component

- [ ] **Step 1: Create `QueueContext.tsx`**

```typescript
// src/context/QueueContext.tsx
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { NativeEventEmitter, NativeModules } from 'react-native';
import { QueueState } from '../types';
import { getQueueState, cancelQueue, resumeQueue, dismissInterrupted } from '../services/queue';

interface QueueContextValue {
  state: QueueState | null;
  cancel: () => Promise<void>;
  resume: () => Promise<void>;
  dismiss: () => Promise<void>;
}

const QueueContext = createContext<QueueContextValue | null>(null);

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<QueueState | null>(null);

  useEffect(() => {
    // Load initial state
    getQueueState().then(setState);

    // Subscribe to native events
    const emitter = new NativeEventEmitter(NativeModules.SmsQueueModule);
    const sub = emitter.addListener('QueueProgress', (event: QueueState) => {
      setState(event);
    });

    return () => sub.remove();
  }, []);

  const cancel = useCallback(async () => {
    await cancelQueue();
  }, []);

  const resume = useCallback(async () => {
    await resumeQueue();
  }, []);

  const dismiss = useCallback(async () => {
    await dismissInterrupted();
    setState(null);
  }, []);

  return (
    <QueueContext.Provider value={{ state, cancel, resume, dismiss }}>
      {children}
    </QueueContext.Provider>
  );
}

export function useQueue() {
  const ctx = useContext(QueueContext);
  if (!ctx) throw new Error('useQueue must be used within QueueProvider');
  return ctx;
}
```

- [ ] **Step 2: Create `QueueBanner.tsx`**

Banner shows when `state?.isActive`. Displays group name, progress "X/Y", cancel button. Tapping navigates to QueueDetail. Use existing app colors (`#2196F3` primary).

- [ ] **Step 3: Update `App.tsx`**

Wrap navigator with `<QueueProvider>`. Add `QueueBanner` at top level (inside SafeAreaProvider, above Navigator). Add routes for `History` and `QueueDetail`.

- [ ] **Step 4: Verify app loads without error**

Run: `npm run android`
Expected: App launches, no crash

- [ ] **Step 5: Commit**

```bash
git add src/context/QueueContext.tsx src/components/QueueBanner.tsx App.tsx
git commit -m "add queue context provider and global status banner"
```

---

### Task 7: GroupScreen Redesign

**Files:**
- Modify: `src/screens/GroupScreen.tsx`
- Create: `src/components/EditGroupMenu.tsx`

**Interfaces:**
- Consumes: `useQueue()` from context, `Group` from types, navigation
- Produces: Redesigned GroupScreen with action cards at top, edit icon in header

- [ ] **Step 1: Create `EditGroupMenu.tsx`**

Modal-based bottom sheet (using React Native Modal with slide animation). Contains three options: "Edit Members", "Rename Group", "Delete Group". Each calls appropriate handler passed via props.

- [ ] **Step 2: Redesign `GroupScreen.tsx` layout**

Remove bottom button container. Add `headerRight` with pencil icon. Add two action cards at top in flex row: "Send" (navigates to Compose) and "History" (navigates to History). Keep contact list below. Wire up EditGroupMenu.

- [ ] **Step 3: Add rename functionality**

Show Alert.prompt for new name. Call `saveGroup()` with updated name.

- [ ] **Step 4: Verify layout matches spec**

Run: `npm run android`
Expected: GroupScreen shows action cards at top, edit icon in header

- [ ] **Step 5: Commit**

```bash
git add src/screens/GroupScreen.tsx src/components/EditGroupMenu.tsx
git commit -m "redesign GroupScreen with top action cards and edit menu"
```

---

### Task 8: History Screen

**Files:**
- Create: `src/screens/HistoryScreen.tsx`

**Interfaces:**
- Consumes: `getHistoryForGroup()` from history service, `MessageRecord` from types
- Produces: Screen displaying message history for a group

- [ ] **Step 1: Implement `HistoryScreen.tsx`**

FlatList of MessageRecord items. Each item shows: message body preview (first 50 chars), formatted date, success/fail badge "4/5 sent". Empty state: "No messages sent yet". Tapping expands to show full message (or navigate to detail).

- [ ] **Step 2: Register route in App.tsx**

Add `<Stack.Screen name="History" component={HistoryScreen} options={{ title: 'Message History' }} />`

- [ ] **Step 3: Verify navigation works**

Run: `npm run android`
Expected: Tapping History on GroupScreen navigates to HistoryScreen

- [ ] **Step 4: Commit**

```bash
git add src/screens/HistoryScreen.tsx App.tsx
git commit -m "add message history screen"
```

---

### Task 9: Export/Import Service

**Files:**
- Create: `src/services/export.ts`
- Test: `__tests__/export.test.ts`
- Modify: `package.json` (add dependencies)

**Interfaces:**
- Consumes: `getGroups()` from storage, `Contact`, `Group` from types
- Produces: `exportContactsCsv(): Promise<string>` (returns file path), `parseImportCsv(content: string): Contact[]`, `importContacts(contacts: Contact[], targetGroupId?: string): Promise<Group>`

- [ ] **Step 1: Install dependencies**

Run: `npm install react-native-share react-native-document-picker @react-native-community/slider`

- [ ] **Step 2: Write failing test for CSV parsing**

```typescript
// __tests__/export.test.ts
import { parseImportCsv } from '../src/services/export';

describe('export', () => {
  it('parses valid CSV', () => {
    const csv = 'name,phone_number\nJohn Doe,+1234567890\nJane Smith,+0987654321';
    const contacts = parseImportCsv(csv);
    expect(contacts).toHaveLength(2);
    expect(contacts[0].name).toBe('John Doe');
    expect(contacts[0].phoneNumber).toBe('+1234567890');
  });

  it('skips rows with invalid phone numbers', () => {
    // Test for Review Focus item 2
    const csv = 'name,phone_number\nJohn,+123\nJane,\nBob,abc\nAlice,+1234567890';
    const contacts = parseImportCsv(csv);
    expect(contacts).toHaveLength(2); // Only John and Alice valid
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- --testPathPattern=export.test.ts`
Expected: FAIL - module not found

- [ ] **Step 4: Implement `src/services/export.ts`**

Export: gather all contacts from all groups, dedupe by phone number, format as CSV, write to cache dir, share via react-native-share.

Import: use react-native-document-picker to select file, read content, parse CSV (handle quotes, skip header), validate phone numbers (minimum 7 digits), return Contact array.

Filename: `groupmessenger-contacts-YYYY-MM-DD.csv`

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- --testPathPattern=export.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/services/export.ts __tests__/export.test.ts package.json package-lock.json
git commit -m "add contact export/import service"
```

---

### Task 10: Settings Screen Overhaul

**Files:**
- Modify: `src/screens/SettingsScreen.tsx`

**Interfaces:**
- Consumes: `getAppSettings()`, `updateBatchConfig()`, `updateTwilioEnabled()` from settings, `exportContactsCsv()`, import functions from export service
- Produces: Redesigned SettingsScreen with batch config, export/import, Twilio toggle

- [ ] **Step 1: Implement batch configuration UI**

Section "Delivery Settings" with:
- Batch size: +/- stepper (1-10)
- Message delay: Slider (1-10 seconds), show value
- Batch pause: Slider (1-30 seconds), show value
- Preview text: "5 messages, then 3s pause, repeat"

- [ ] **Step 2: Implement export/import buttons**

Section "Data" with:
- "Export Contacts" primary button - calls exportContactsCsv(), shows share sheet
- "Import Contacts" secondary button - calls import flow, shows prompt for new group vs existing

- [ ] **Step 3: Implement Twilio toggle**

Section "Advanced" with:
- Switch for "Enable Twilio" - saves to settings
- When ON, show existing Twilio workspace config UI below
- When OFF, collapse/hide Twilio config

- [ ] **Step 4: Add loading feedback**

Show ActivityIndicator inline during async operations. Show brief success toast after save.

- [ ] **Step 5: Verify all sections work**

Run: `npm run android`
Expected: Settings screen shows all sections, toggles and sliders work

- [ ] **Step 6: Commit**

```bash
git add src/screens/SettingsScreen.tsx
git commit -m "overhaul settings screen with batch config and export/import"
```

---

### Task 11: ComposeScreen Simplification

**Files:**
- Modify: `src/screens/ComposeScreen.tsx`
- Modify: `src/services/sms.ts`

**Interfaces:**
- Consumes: `startQueue()` from queue service, `useQueue()` from context, `getAppSettings()` from settings
- Produces: Simplified ComposeScreen that delegates to queue service

- [ ] **Step 1: Update `sms.ts`**

Remove `sendBulkSms` function (no longer used). Keep `requestSmsPermission()` and `openSmsApp()` for utility.

- [ ] **Step 2: Simplify ComposeScreen**

Remove inline progress UI. Remove DelaySelector import (no longer needed).
On send: get batch config from settings, call `startQueue()` with group info and batch config, navigate back immediately (queue runs in background).

Hide Twilio mode selector unless `twilioEnabled` is true in settings.

- [ ] **Step 3: Verify send flow**

Run: `npm run android`
Expected: Composing and sending starts background queue, app navigates back, banner shows progress

- [ ] **Step 4: Commit**

```bash
git add src/screens/ComposeScreen.tsx src/services/sms.ts
git commit -m "simplify ComposeScreen to use background queue"
```

---

### Task 12: Queue Detail Screen

**Files:**
- Create: `src/screens/QueueDetailScreen.tsx`

**Interfaces:**
- Consumes: `useQueue()` from context, `QueueState`, `QueueItem` from types
- Produces: Detail screen showing queue progress, item list, cancel button

- [ ] **Step 1: Implement `QueueDetailScreen.tsx`**

Header: Group name
Progress bar with X/Y count
FlatList of QueueItems showing status (pending/sending/sent/failed) with icons
Cancel button at bottom
If `isInterrupted`, show resume prompt with Yes/No

- [ ] **Step 2: Register route in App.tsx**

Add `<Stack.Screen name="QueueDetail" component={QueueDetailScreen} options={{ title: 'Sending Progress' }} />`

- [ ] **Step 3: Wire banner navigation**

Update QueueBanner to navigate to QueueDetail on tap.

- [ ] **Step 4: Verify screen**

Run: `npm run android`
Expected: Tapping banner opens QueueDetailScreen

- [ ] **Step 5: Commit**

```bash
git add src/screens/QueueDetailScreen.tsx App.tsx src/components/QueueBanner.tsx
git commit -m "add queue detail screen"
```

---

### Task 13: Integration and Polish

**Files:**
- Modify: `src/components/DelaySelector.tsx` (delete)
- Modify: Various screens for final polish

**Interfaces:**
- Consumes: All prior task outputs
- Produces: Polished, integrated app

- [ ] **Step 1: Delete unused files**

Remove `src/components/DelaySelector.tsx` (replaced by settings batch config).
Remove any dead code references.

- [ ] **Step 2: Ensure history is saved after queue completes**

Wire up SmsQueueService completion to call history service (via event in QueueContext).

- [ ] **Step 3: Test full flow end-to-end**

1. Create group
2. Send message (verify queue runs in background)
3. Cancel mid-send (verify cancellation works)
4. Check history (verify record saved)
5. Export contacts (verify share sheet)
6. Import contacts (verify new group created)

- [ ] **Step 4: Fix any visual inconsistencies**

Ensure colors match existing theme. Fix spacing issues.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "integration polish and cleanup"
```

---

### Task 14: Build Debug APK

**Files:**
- None modified, build only

**Interfaces:**
- Consumes: Completed app code
- Produces: Debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`

- [ ] **Step 1: Clean build**

Run: `cd android && ./gradlew clean`

- [ ] **Step 2: Build debug APK**

Run: `cd android && ./gradlew assembleDebug`
Expected: BUILD SUCCESSFUL

- [ ] **Step 3: Verify APK exists**

Run: `ls -la android/app/build/outputs/apk/debug/app-debug.apk`
Expected: File exists, ~20-50MB

- [ ] **Step 4: Report APK location**

Output: "Debug APK ready at: android/app/build/outputs/apk/debug/app-debug.apk"

- [ ] **Step 5: Commit build config changes if any**

```bash
git status
# Commit any modified build files
```
