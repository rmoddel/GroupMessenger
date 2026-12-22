jest.mock('react-native-share', () => ({
  default: {
    open: jest.fn().mockResolvedValue({}),
  },
}));

jest.mock('react-native-document-picker', () => ({
  pick: jest.fn(),
  types: { plainText: 'text/plain', csv: 'text/csv' },
}));

jest.mock('react-native-fs', () => ({
  CachesDirectoryPath: '/cache',
  DocumentDirectoryPath: '/docs',
  writeFile: jest.fn().mockResolvedValue(undefined),
  readFile: jest.fn().mockResolvedValue(''),
}));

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

  it('handles quoted values with commas', () => {
    const csv = 'name,phone_number\n"Doe, John",+1234567890\n"Smith, Jane",+0987654321';
    const contacts = parseImportCsv(csv);
    expect(contacts).toHaveLength(2);
    expect(contacts[0].name).toBe('Doe, John');
  });

  it('handles empty CSV', () => {
    const csv = '';
    const contacts = parseImportCsv(csv);
    expect(contacts).toHaveLength(0);
  });

  it('handles header-only CSV', () => {
    const csv = 'name,phone_number';
    const contacts = parseImportCsv(csv);
    expect(contacts).toHaveLength(0);
  });
});
