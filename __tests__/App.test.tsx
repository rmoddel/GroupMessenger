import React from 'react';
import { AppRegistry, TouchableOpacity, TextInput, Alert } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { sendBulkSms } from '../src/services/sms';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../src/services/contacts', () => ({
  getContactsByLabel: async () =>
    new Map([
      [
        'All Contacts',
        [{ id: '1', name: 'Sample', phoneNumber: '000', labels: [] }],
      ],
    ]),
}));
jest.mock('../src/services/sms', () => ({
  requestSmsPermission: async () => true,
  sendBulkSms: jest.fn(),
}));
jest.setTimeout(60000);

test('launch, create a group, and review a text without sending', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree!: ReactTestRenderer;
  const register = jest.spyOn(AppRegistry, 'registerComponent');
  require('../index');
  expect(register.mock.calls[0][0]).toBe('GroupMessenger');
  const Root = register.mock.calls[0][1]();
  await act(async () => {
    tree = create(<Root />);
  });
  const press = async (label: string) =>
    act(async () => {
      const target = tree.root
        .findAllByType(TouchableOpacity)
        .find(
          t =>
            t.findAll(
              n =>
                typeof n.props.children === 'string' &&
                n.props.children.includes(label),
            ).length,
        );
      if (!target) throw Error('Missing ' + label);
      await target.props.onPress();
    });
  const type = async (placeholder: string, value: string) =>
    act(async () => {
      tree.root
        .findAllByType(TextInput)
        .find(n => n.props.placeholder === placeholder)!
        .props.onChangeText(value);
    });
  await press('New group');
  await press('Sample');
  await press('Name group');
  await type('Group name', 'Test group');
  await press('Create');
  await press('Test group');
  await press('Write message');
  await type('Write a message…', 'Example');
  await press('Delay between texts');
  await press('30 sec');
  await press('Review');
  expect(alert).toHaveBeenCalledWith(
    'Send Messages',
    expect.stringContaining('30s delay'),
    expect.any(Array),
  );
  expect(sendBulkSms).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
  alert.mockRestore();
});
