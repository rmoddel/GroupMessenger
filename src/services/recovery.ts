import AsyncStorage from '@react-native-async-storage/async-storage';
import { Contact } from '../types';

export type Status = 'Pending' | 'Failed' | 'Unconfirmed' | 'Sent';
export type Receipt = Record<string, Status>;
const key = (id: string) => '@remaining:' + id;
export async function readReceipt(id: string): Promise<Receipt | null> {
  const raw = await AsyncStorage.getItem(key(id));
  return raw ? JSON.parse(raw) : null;
}
export function saveReceipt(id: string, receipt: Receipt) {
  return Object.values(receipt).every(status => status === 'Sent')
    ? AsyncStorage.removeItem(key(id))
    : AsyncStorage.setItem(key(id), JSON.stringify(receipt));
}
export function remaining(contacts: Contact[], receipt: Receipt | null) {
  return new Set(
    contacts
      .filter(
        c =>
          !receipt || receipt[c.id] === 'Pending' || receipt[c.id] === 'Failed',
      )
      .map(c => c.id),
  );
}
