import React from 'react';
import {
  ScrollView,
  StyleSheet,
  AppRegistry,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { readReceipt, remaining, saveReceipt } from '../src/services/recovery';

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
        ['Alpha', 'Beta', 'Gamma'].map((name, i) => ({
          id: String(i),
          name,
          phoneNumber: '000' + i,
          labels: [],
        })),
      ],
    ]),
}));
jest.setTimeout(60000);

test('launch, choose two of three, then review only the failed recipient', async () => {
  const send = jest
    .fn()
    .mockResolvedValueOnce('sent')
    .mockRejectedValueOnce(new Error('Rejected'));
  NativeModules.SmsModule = { sendSms: send };
  Object.defineProperty(Platform, 'OS', {
    value: 'android',
    configurable: true,
  });
  jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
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
        .reverse()
        .filter(t => typeof t.props.onPress === 'function')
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
  await press('Select All');
  await press('Name group');
  await type('Group name', 'Test group');
  await press('Create');
  await type('Find groups or people', 'Beta');
  await press('Test group');
  await press('Write message');
  await press('Choose recipients');
  await press('Gamma');
  const selected = tree.root
    .findAllByType(TouchableOpacity)
    .filter(t => t.props.accessibilityRole === 'tab')
    .pop()!;
  await act(async () => {
    selected.props.onPress();
  });
  expect(selected.props.accessibilityState.selected).toBe(true);
  const checked = tree.root
    .findAllByType(TouchableOpacity)
    .filter(t => t.props.accessibilityRole === 'checkbox');
  expect(checked.slice(-2).every(t => t.props.accessibilityState.checked)).toBe(
    true,
  );
  await press('Done');
  await type('Write a message…', 'Example');
  await press('Delay between texts');
  const review = tree.root
    .findAllByType(TouchableOpacity)
    .find(
      t => t.findAll(n => n.props.children === 'Review & send').length > 0,
    )!;
  expect(
    StyleSheet.flatten(review.props.style).marginBottom,
  ).toBeGreaterThanOrEqual(16);
  for (let ancestor = review.parent; ancestor; ancestor = ancestor.parent) {
    expect(ancestor.type).not.toBe(ScrollView);
  }
  await press('30 sec');
  await press('Review');
  expect(alert).toHaveBeenCalledWith(
    'Send Messages',
    expect.stringContaining('30s delay'),
    expect.any(Array),
  );
  expect(send).not.toHaveBeenCalled();
  const confirm = alert.mock.calls[0][2]![1].onPress!;
  jest.useFakeTimers();
  await act(async () => {
    const completion = confirm();
    await jest.advanceTimersByTimeAsync(31000);
    await completion;
  });
  jest.useRealTimers();
  expect(send.mock.calls).toEqual([
    ['0000', 'Example'],
    ['0001', 'Example'],
  ]);
  await press('Review');
  expect(alert.mock.calls[alert.mock.calls.length - 1]?.[1]).toContain(
    '1 of 3 in Test group (Beta)',
  );
  expect(send).toHaveBeenCalledTimes(2);
  await act(async () => tree.unmount());
  alert.mockRestore();
});

test('reopening excludes sent and uncertain recipients and clears a completed receipt', async () => {
  const contacts = ['a', 'b', 'c', 'd', 'e'].map(id => ({
    id,
    name: id,
    phoneNumber: '000',
    labels: [],
  }));
  await saveReceipt('test', {
    a: 'Sent',
    b: 'Failed',
    c: 'Unconfirmed',
    d: 'Pending',
  });
  expect([...remaining(contacts, await readReceipt('test'))]).toEqual([
    'b',
    'd',
  ]);
  await saveReceipt('test', { b: 'Sent', d: 'Sent' });
  expect(await readReceipt('test')).toBeNull();
});
