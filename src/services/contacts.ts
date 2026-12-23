import Contacts from 'react-native-contacts';
import { PermissionsAndroid, Platform, NativeModules } from 'react-native';
import { Contact } from '../types';

const { ContactGroups } = NativeModules;

export async function requestContactsPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
      {
        title: 'Contacts Permission',
        message: 'This app needs access to your contacts to create messaging groups.',
        buttonPositive: 'OK',
      }
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }
  return true;
}

export async function getAllContacts(): Promise<Contact[]> {
  const hasPermission = await requestContactsPermission();
  if (!hasPermission) {
    throw new Error('Contacts permission denied');
  }

  const contacts = await Contacts.getAll();

  // Get contact groups (labels) from Android native module
  const groupLabelsMap = await getContactGroupLabels();

  return contacts
    .filter(c => c.phoneNumbers && c.phoneNumbers.length > 0)
    .map(c => ({
      id: c.recordID,
      name: `${c.givenName || ''} ${c.familyName || ''}`.trim() || 'Unknown',
      phoneNumber: c.phoneNumbers[0]?.number || '',
      labels: [
        ...(groupLabelsMap.get(c.recordID) || []),
        ...extractContactLabels(c),
      ],
    }));
}

/**
 * Gets the contact groups (labels) from Android ContactsContract
 * Uses native module for Android, falls back to react-native-contacts for iOS
 */
async function getContactGroupLabels(): Promise<Map<string, string[]>> {
  const contactLabels = new Map<string, string[]>();

  try {
    if (Platform.OS === 'android' && ContactGroups) {
      // Use native Android module to get contact groups
      const groupsData = await ContactGroups.getContactGroups();

      // groupsData is an object with contactId as key and array of labels as value
      Object.keys(groupsData).forEach(contactId => {
        const labels = groupsData[contactId] as string[];
        if (labels && labels.length > 0) {
          contactLabels.set(contactId, labels);
        }
      });
    } else {
      // iOS: use react-native-contacts getGroups
      const groups = await Contacts.getGroups();

      for (const group of groups) {
        if (!group.name || group.name === 'My Contacts' || group.name === 'Starred in Android') {
          continue;
        }

        try {
          const contactsInGroup = await Contacts.contactsInGroup(group.identifier);

          for (const contact of contactsInGroup) {
            const existing = contactLabels.get(contact.recordID) || [];
            if (!existing.includes(group.name)) {
              existing.push(group.name);
            }
            contactLabels.set(contact.recordID, existing);
          }
        } catch (err) {
          console.warn(`Failed to load contacts in group ${group.name}:`, err);
        }
      }
    }
  } catch (err) {
    console.warn('Failed to load contact groups:', err);
  }

  return contactLabels;
}

/**
 * Extracts additional labels from contact fields (company, department, starred, notes)
 */
function extractContactLabels(contact: Contacts.Contact): string[] {
  const labels: string[] = [];

  // Add starred contacts
  if (contact.isStarred) {
    labels.push('Starred');
  }

  // Get company as a label if present
  if (contact.company) {
    labels.push(contact.company);
  }

  // Get department as label if present
  if (contact.department) {
    labels.push(contact.department);
  }

  // Get job title as label if present
  if (contact.jobTitle) {
    labels.push(contact.jobTitle);
  }

  // Extract labels from notes field (look for @tags or #tags)
  if (contact.note) {
    // Find @label or #label patterns
    const tagMatches = contact.note.match(/[@#][\w]+/g);
    if (tagMatches) {
      tagMatches.forEach(tag => {
        if (!labels.includes(tag)) {
          labels.push(tag);
        }
      });
    }
    // Also add the full note as searchable (truncated)
    const noteLabel = contact.note.substring(0, 50).trim();
    if (noteLabel && !labels.includes(noteLabel)) {
      labels.push(noteLabel);
    }
  }

  return labels;
}

export async function getContactsByLabel(): Promise<Map<string, Contact[]>> {
  const contacts = await getAllContacts();
  const labelMap = new Map<string, Contact[]>();

  // Add "All Contacts" group
  labelMap.set('All Contacts', contacts);

  contacts.forEach(contact => {
    contact.labels.forEach(label => {
      if (!labelMap.has(label)) {
        labelMap.set(label, []);
      }
      labelMap.get(label)!.push(contact);
    });
  });

  return labelMap;
}

export async function getLabels(): Promise<string[]> {
  const labelMap = await getContactsByLabel();
  return Array.from(labelMap.keys());
}
