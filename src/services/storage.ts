import AsyncStorage from '@react-native-async-storage/async-storage';
import { Group } from '../types';

const GROUPS_KEY = '@groups';

export async function saveGroup(group: Group): Promise<void> {
  const groups = await getGroups();
  const existingIndex = groups.findIndex(g => g.id === group.id);

  if (existingIndex >= 0) {
    groups[existingIndex] = group;
  } else {
    groups.push(group);
  }

  await AsyncStorage.setItem(GROUPS_KEY, JSON.stringify(groups));
}

export async function getGroups(): Promise<Group[]> {
  const data = await AsyncStorage.getItem(GROUPS_KEY);
  if (!data) return [];
  return JSON.parse(data);
}

export async function getGroup(id: string): Promise<Group | null> {
  const groups = await getGroups();
  return groups.find(g => g.id === id) || null;
}

export async function deleteGroup(id: string): Promise<void> {
  await AsyncStorage.removeItem('@remaining:' + id);
  const groups = await getGroups();
  const filtered = groups.filter(g => g.id !== id);
  await AsyncStorage.setItem(GROUPS_KEY, JSON.stringify(filtered));
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
