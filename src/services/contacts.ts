import Contacts from 'react-native-contacts';
import { PermissionsAndroid, Platform } from 'react-native';
import { Contact } from '../types';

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

  return contacts
    .filter(c => c.phoneNumbers && c.phoneNumbers.length > 0)
    .map(c => ({
      id: c.recordID,
      name: `${c.givenName || ''} ${c.familyName || ''}`.trim() || 'Unknown',
      phoneNumber: c.phoneNumbers[0]?.number || '',
      labels: extractLabels(c),
    }));
}

function extractLabels(contact: Contacts.Contact): string[] {
  const labels: string[] = [];

  // Get labels from phone number types
  if (contact.phoneNumbers) {
    contact.phoneNumbers.forEach(phone => {
      if (phone.label && !labels.includes(phone.label)) {
        labels.push(phone.label);
      }
    });
  }

  // Get company as a label if present
  if (contact.company) {
    labels.push(contact.company);
  }

  // Get department as label if present
  if (contact.department) {
    labels.push(contact.department);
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
