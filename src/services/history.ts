import AsyncStorage from '@react-native-async-storage/async-storage';
import { MessageRecord } from '../types';
import { generateId } from './storage';

const HISTORY_KEY = '@message_history';
const MAX_RECORDS_PER_GROUP = 100;

export async function getAllHistory(): Promise<MessageRecord[]> {
  const raw = await AsyncStorage.getItem(HISTORY_KEY);
  if (!raw) return [];

  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];

  return parsed;
}

export async function getHistoryForGroup(groupId: string): Promise<MessageRecord[]> {
  const all = await getAllHistory();
  return all
    .filter(record => record.groupId === groupId)
    .sort((a, b) => b.sentAt - a.sentAt);
}

export async function saveMessageRecord(
  record: Omit<MessageRecord, 'id'>
): Promise<MessageRecord> {
  const all = await getAllHistory();

  const newRecord: MessageRecord = {
    ...record,
    id: generateId(),
  };

  // Add new record
  all.push(newRecord);

  // FIFO deletion: keep only last MAX_RECORDS_PER_GROUP per group
  const groupRecords = all.filter(r => r.groupId === record.groupId);
  if (groupRecords.length > MAX_RECORDS_PER_GROUP) {
    // Sort by sentAt ascending (oldest first)
    groupRecords.sort((a, b) => a.sentAt - b.sentAt);
    const toRemove = groupRecords.slice(0, groupRecords.length - MAX_RECORDS_PER_GROUP);
    const toRemoveIds = new Set(toRemove.map(r => r.id));

    const filtered = all.filter(r => !toRemoveIds.has(r.id));
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));
  } else {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(all));
  }

  return newRecord;
}

export async function clearHistoryForGroup(groupId: string): Promise<void> {
  const all = await getAllHistory();
  const filtered = all.filter(record => record.groupId !== groupId);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));
}
