/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
  }),
  useRoute: () => ({
    params: {
      groupId: 'test-group',
    },
  }),
  useFocusEffect: jest.fn(),
}));

jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: ({ component: Component }: { component: React.ComponentType }) => <Component />,
  }),
}));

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

jest.mock('@react-native-community/slider', () => 'Slider');

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-native-contacts', () => ({
  getAll: jest.fn().mockResolvedValue([]),
}));

jest.mock('../src/components/GroupCard', () => ({
  GroupCard: () => {
    const { Text } = require('react-native');
    return <Text>GroupCard</Text>;
  },
}));

jest.mock('../src/components/ContactItem', () => ({
  ContactItem: () => {
    const { Text } = require('react-native');
    return <Text>ContactItem</Text>;
  },
}));

jest.mock('../src/components/DelaySelector', () => ({
  DelaySelector: () => {
    const { Text } = require('react-native');
    return <Text>DelaySelector</Text>;
  },
}));

jest.mock('../src/components/QueueBanner', () => ({
  QueueBanner: () => null,
}));

jest.mock('../src/context/QueueContext', () => ({
  QueueProvider: ({ children }: { children: React.ReactNode }) => children,
  useQueue: () => ({
    state: null,
    start: jest.fn(),
    cancel: jest.fn(),
    resume: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

import App from '../App';

test('renders correctly', async () => {
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(<App />);
  });
}, 15000);
