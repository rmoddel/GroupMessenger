import { Platform } from 'react-native';
import Share from 'react-native-share';
import { pick, types } from 'react-native-document-picker';
import RNFS from 'react-native-fs';
import { Contact, Group } from '../types';
import { getGroups, saveGroup, generateId } from './storage';

/**
 * Validates a phone number is not empty and contains at least some digits
 * Invalid: empty, only letters, only special chars
 * Valid: anything with at least one digit
 */
function isValidPhoneNumber(phone: string): boolean {
  if (!phone || phone.trim().length === 0) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length > 0;
}

/**
 * Parses a CSV line handling quoted values
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * Parses CSV content into Contact array
 * Skips rows with invalid phone numbers (Review Focus item 2)
 */
export function parseImportCsv(content: string): Contact[] {
  if (!content || content.trim().length === 0) {
    return [];
  }

  const lines = content.split('\n').filter(line => line.trim().length > 0);

  if (lines.length <= 1) {
    // Only header or empty
    return [];
  }

  // Skip header row
  const dataLines = lines.slice(1);

  const contacts: Contact[] = [];

  for (const line of dataLines) {
    const values = parseCsvLine(line);

    if (values.length < 2) continue;

    const name = values[0];
    const phoneNumber = values[1];

    // Skip rows with invalid phone numbers (Review Focus item 2)
    if (!isValidPhoneNumber(phoneNumber)) {
      continue;
    }

    contacts.push({
      id: generateId(),
      name: name || 'Unknown',
      phoneNumber,
      labels: [],
    });
  }

  return contacts;
}

/**
 * Formats contacts as CSV string
 */
export function formatContactsCsv(contacts: Contact[]): string {
  const header = 'name,phone_number';
  const rows = contacts.map(contact => {
    // Escape name if it contains comma or quotes
    let name = contact.name;
    if (name.includes(',') || name.includes('"')) {
      name = `"${name.replace(/"/g, '""')}"`;
    }
    return `${name},${contact.phoneNumber}`;
  });

  return [header, ...rows].join('\n');
}

/**
 * Exports all contacts from all groups to CSV file and shares it
 * Returns the file path
 */
export async function exportContactsCsv(): Promise<string> {
  const groups = await getGroups();

  // Collect all contacts, dedupe by phone number
  const contactMap = new Map<string, Contact>();
  for (const group of groups) {
    for (const contact of group.contacts) {
      if (!contactMap.has(contact.phoneNumber)) {
        contactMap.set(contact.phoneNumber, contact);
      }
    }
  }

  const contacts = Array.from(contactMap.values());
  const csvContent = formatContactsCsv(contacts);

  // Create filename with date
  const date = new Date().toISOString().split('T')[0];
  const filename = `groupmessenger-contacts-${date}.csv`;

  // Write to cache directory
  const filePath =
    Platform.OS === 'android'
      ? `${RNFS.CachesDirectoryPath}/${filename}`
      : `${RNFS.DocumentDirectoryPath}/${filename}`;

  await RNFS.writeFile(filePath, csvContent, 'utf8');

  // Share the file
  await Share.open({
    url: `file://${filePath}`,
    type: 'text/csv',
    filename,
  });

  return filePath;
}

/**
 * Opens document picker and returns selected CSV content
 */
export async function pickAndReadCsvFile(): Promise<string | null> {
  try {
    const result = await pick({
      type: [types.plainText, types.csv],
    });

    if (!result || result.length === 0) {
      return null;
    }

    const file = result[0];
    const content = await RNFS.readFile(file.uri, 'utf8');
    return content;
  } catch (err: any) {
    if (err?.code === 'DOCUMENT_PICKER_CANCELED') {
      return null;
    }
    throw err;
  }
}

/**
 * Imports contacts from CSV into a new or existing group
 */
export async function importContacts(
  contacts: Contact[],
  targetGroupId?: string
): Promise<Group> {
  const groups = await getGroups();

  if (targetGroupId) {
    // Add to existing group
    const existingGroup = groups.find(g => g.id === targetGroupId);
    if (existingGroup) {
      // Dedupe by phone number
      const existingPhones = new Set(existingGroup.contacts.map(c => c.phoneNumber));
      const newContacts = contacts.filter(c => !existingPhones.has(c.phoneNumber));

      existingGroup.contacts = [...existingGroup.contacts, ...newContacts];
      await saveGroup(existingGroup);
      return existingGroup;
    }
  }

  // Create new group
  const date = new Date().toISOString().split('T')[0];
  const newGroup: Group = {
    id: generateId(),
    name: `Imported ${date}`,
    contacts,
    createdAt: Date.now(),
  };

  await saveGroup(newGroup);
  return newGroup;
}
