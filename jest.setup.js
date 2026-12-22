jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock NativeModules for SmsQueueModule
jest.mock('react-native', () => {
  const RN = jest.requireActual('react-native');
  RN.NativeModules.SmsQueueModule = {
    isQueueActive: jest.fn(() => Promise.resolve(false)),
    getQueueState: jest.fn(() => Promise.resolve(null)),
    startQueue: jest.fn(() => Promise.resolve()),
    cancelQueue: jest.fn(() => Promise.resolve()),
    resumeQueue: jest.fn(() => Promise.resolve()),
    dismissInterrupted: jest.fn(() => Promise.resolve()),
  };
  return RN;
});
