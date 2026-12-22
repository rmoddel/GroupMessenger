# GroupMessenger UX Overhaul - Design Document

**Date:** 2026-12-21
**Status:** Draft - Pending Approval

## Intent

Overhaul the GroupMessenger app to fix usability issues, simplify scope to local-only functionality, and add a robust background queue with smart batching to avoid carrier throttling. The end result is an APK installable directly on the user's Android phone.

## Why

The current app has several UX friction points:
- Primary actions (Send) are buried at the bottom of screens
- Edit functionality is scattered across multiple buttons with inconsistent styling
- The send queue only works while the app is focused - backgrounding pauses or kills it
- No visibility into queue status after leaving the ComposeScreen
- No way to cancel a running queue from outside the progress view
- Twilio integration clutters the main flow but isn't working yet
- No way to export/import contact data

## Goals

1. **Intuitive GroupScreen**: Send button prominent and accessible, single Edit entry point, tap into message history
2. **Reliable background queue**: Messages keep sending even when app is backgrounded
3. **Smart batching**: Configurable batch size, message delay, and batch pause to avoid carrier throttling
4. **Global queue visibility**: See queue status and cancel from any screen
5. **Simplified scope**: Local-only app, Twilio hidden unless explicitly enabled
6. **Data portability**: Export contacts (name + number), import available but tucked away
7. **Polish**: Loading feedback on settings changes, consistent icon-based UI
8. **Deliverable**: Android APK ready to install

## Non-Goals

- Cloud sync or multi-device support
- Twilio as a primary flow (stays hidden in settings)
- iOS support (Android-only for this phase)
- Conversation threading or reply handling
- Contact editing (uses device contacts as source of truth)

## Anti-Goals

- Breaking existing data (groups and settings in AsyncStorage must be preserved)
- Over-engineering the queue (no need for a full job scheduler, just a foreground service)
- Adding complexity to the main flow (keep it simple: pick group → write message → send)

## Constraints

- **Preserve existing data**: Groups stored under `@groups`, settings under `@app_settings` must remain compatible
- **Android foreground service**: Required for true background queue - must show persistent notification while sending
- **No backend dependencies**: All functionality works offline/local-only
- **APK output**: Must be buildable as a standalone APK

---

## Approaches Considered

### Approach A: Incremental fixes (rejected)
Fix each issue separately without restructuring. Problems: doesn't address the queue architecture, leads to more scattered code.

### Approach B: Full UX restructure with background service (selected)
Redesign the screens holistically, implement Android foreground service for queue, add smart batching. More work upfront but solves all issues properly.

### Approach C: Simplify to single-screen app (rejected)
Collapse everything into one screen. Problems: loses the group management flexibility, harder to show queue status.

**Selected: Approach B** - Full restructure with background service. The queue problem requires native Android work anyway, so we take the opportunity to fix UX holistically.

---

## Design

### 1. GroupScreen Redesign

**Current layout:**
```
┌─────────────────────────┐
│ Header: Group Name      │
├─────────────────────────┤
│ "5 contacts in group"   │
├─────────────────────────┤
│ Contact list (scroll)   │
│ ...                     │
├─────────────────────────┤
│ [Send Message to Group] │
│ [Edit Members]          │
│ Delete Group            │
└─────────────────────────┘
```

**New layout:**
```
┌─────────────────────────┐
│ Header: Group Name [✏️] │  ← Edit icon in header
├─────────────────────────┤
│ ┌─────────┐ ┌─────────┐ │
│ │ 📤 Send │ │ 📜 Hist │ │  ← Two action cards, top
│ └─────────┘ └─────────┘ │
├─────────────────────────┤
│ 5 contacts              │
├─────────────────────────┤
│ Contact list (scroll)   │
│ ...                     │
└─────────────────────────┘
```

**Edit button behavior:**
- Tapping the ✏️ icon in header opens a bottom sheet or action menu:
  - Edit members
  - Rename group
  - Delete group (with confirmation)

**History behavior:**
- Tapping History shows past messages sent to this group (stored locally)
- Initially shows "No messages sent yet" if empty

### 2. Background Queue with Foreground Service

**Architecture:**
```
┌─────────────────────────────────────────┐
│ React Native                            │
│  ├─ QueueService.ts (JS interface)      │
│  └─ QueueContext (global state)         │
└─────────────────┬───────────────────────┘
                  │ Native Bridge
┌─────────────────▼───────────────────────┐
│ Android Native                          │
│  ├─ SmsQueueService.kt (Foreground Svc) │
│  ├─ SmsQueueModule.kt (Bridge)          │
│  └─ Persistent notification             │
└─────────────────────────────────────────┘
```

**How it works:**
1. User taps Send → queue is submitted to native SmsQueueService
2. Service starts as foreground service with persistent notification ("Sending 1 of 15...")
3. Service sends messages using batching logic (see below)
4. Service broadcasts progress back to React Native via events
5. QueueContext listens and updates UI anywhere in the app
6. User can cancel from notification OR from in-app banner

**Queue state persists:**
- Queue saved to SharedPreferences on native side
- If app is killed and reopened, queue resumes
- If phone restarts mid-queue, remaining messages shown as "interrupted" with option to retry

### 3. Smart Batching Configuration

**Settings (stored in AsyncStorage under `@app_settings`):**
```typescript
interface BatchConfig {
  batchSize: number;      // messages per batch (default: 5)
  messageDelay: number;   // ms between messages in batch (default: 2000)
  batchPause: number;     // ms between batches (default: 3000)
}
```

**Visualization:**
```
Batch 1: [msg1] ─2s─ [msg2] ─2s─ [msg3] ─2s─ [msg4] ─2s─ [msg5]
                         ═══ 3s pause ═══
Batch 2: [msg6] ─2s─ [msg7] ─2s─ [msg8] ─2s─ [msg9] ─2s─ [msg10]
                         ═══ 3s pause ═══
```

**UI in Settings:**
- Batch size: stepper (1-10)
- Message delay: slider (1-10 seconds)
- Batch pause: slider (1-30 seconds)
- Preview text: "5 messages, then 3s pause, repeat"

### 4. Global Queue Status Banner

**When queue is active, show banner on all screens:**
```
┌─────────────────────────────────────┐
│ 📤 Sending to "Family" (3/15)  [✕] │
└─────────────────────────────────────┘
```

- Tapping banner goes to queue detail view
- ✕ cancels with confirmation
- Banner appears below header on every screen via a wrapper component

### 5. Twilio in Settings (Hidden by Default)

**Settings screen structure:**
```
┌─────────────────────────────────┐
│ Delivery Settings               │
├─────────────────────────────────┤
│ Batch Configuration             │
│   Batch size: [5]               │
│   Message delay: [2s]           │
│   Batch pause: [3s]             │
├─────────────────────────────────┤
│ Data                            │
│   [Export Contacts]             │
│   [Import Contacts]             │
├─────────────────────────────────┤
│ Advanced                        │
│   ○ Enable Twilio               │  ← Toggle, off by default
│   (collapsed when off)          │
└─────────────────────────────────┘
```

When Twilio toggle is ON, the Twilio config section expands below it.

### 6. Export/Import Contacts

**Export:**
- Button in Settings → Data section
- Exports all contacts from all groups as CSV: `name,phone_number`
- Uses Android share sheet (save to files, email, etc.)

**Import:**
- Button in Settings → Data section (secondary styling, less prominent)
- Accepts CSV with `name,phone_number` columns
- Creates a new group with imported contacts OR adds to existing group (user choice)

### 7. Message History (Local)

**New data structure (AsyncStorage `@message_history`):**
```typescript
interface MessageRecord {
  id: string;
  groupId: string;
  groupName: string;
  body: string;
  sentAt: number;
  recipientCount: number;
  successCount: number;
  failedCount: number;
}
```

**GroupScreen History view:**
- List of past messages sent to this group
- Shows: message preview, date, success/fail counts
- Tapping shows full message + recipient breakdown

### 8. Loading Feedback

- Settings changes show inline spinners
- Save confirmations appear as brief toast/snackbar
- Form buttons disabled during async operations

---

## File Changes Summary

| File | Change |
|------|--------|
| `src/screens/GroupScreen.tsx` | Redesign layout, add Edit menu, History button |
| `src/screens/ComposeScreen.tsx` | Remove inline progress UI, delegate to queue service |
| `src/screens/SettingsScreen.tsx` | Add batch config, export/import, hide Twilio behind toggle |
| `src/screens/HistoryScreen.tsx` | **New** - message history for a group |
| `src/services/sms.ts` | Remove delay loop, interface with native queue |
| `src/services/queue.ts` | **New** - JS interface to native queue service |
| `src/services/history.ts` | **New** - message history CRUD |
| `src/services/export.ts` | **New** - CSV export/import |
| `src/context/QueueContext.tsx` | **New** - global queue state |
| `src/components/QueueBanner.tsx` | **New** - global status banner |
| `src/components/EditGroupMenu.tsx` | **New** - bottom sheet for edit actions |
| `android/.../SmsQueueService.kt` | **New** - foreground service |
| `android/.../SmsQueueModule.kt` | **New** - React Native bridge |
| `src/types/index.ts` | Add BatchConfig, MessageRecord types |

---

## Migration

- Existing `@groups` data: untouched, fully compatible
- Existing `@app_settings` data: extended with new BatchConfig fields (defaults applied)
- Existing `@twilio_workspaces`: preserved, just hidden unless toggle enabled
- No data loss

---

## Decided Details

**Foreground service notification:**
- Channel name: "Message Queue"
- Notification text: "Sending to [Group Name] - 15/35" (group name + progress count)

**Interrupted queue behavior:**
- Ask first: "X messages remaining to [Group Name]. Resume?" with Yes/No buttons
- Queue persists until explicitly cancelled or completed

**Import flow:**
- Single flow: User picks CSV file, app imports contacts, then prompts "Create new group or add to existing?"
- If "add to existing", show group picker

**History retention:** 100 messages per group (FIFO deletion)

**Export filename:** Timestamped: `groupmessenger-contacts-YYYY-MM-DD.csv`

**APK output:** Debug APK for local install (no signing config needed). App Store release planned for later.

---

## What's Left to the Builder

- Exact styling/colors for new components (follow existing app theme)
- Specific animation choices for bottom sheet
- Error handling edge cases in native service
