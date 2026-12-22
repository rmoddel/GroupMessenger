import { isQueueActive } from '../src/services/queue';

// Mock NativeModules
jest.mock('react-native', () => ({
  NativeModules: {
    SmsQueueModule: {
      isQueueActive: jest.fn().mockResolvedValue(false),
    },
  },
  NativeEventEmitter: jest.fn().mockImplementation(() => ({
    addListener: jest.fn(),
    removeAllListeners: jest.fn(),
  })),
}));

describe('queue service', () => {
  it('checks if queue is active', async () => {
    const active = await isQueueActive();
    expect(active).toBe(false);
  });

  it('rejects concurrent queue submissions', async () => {
    // Test for Review Focus item 5
    const { NativeModules } = require('react-native');
    NativeModules.SmsQueueModule.isQueueActive.mockResolvedValueOnce(true);

    const { startQueue } = require('../src/services/queue');
    await expect(startQueue('g1', 'Test', 'msg', [
      { id: '1', name: 'John', phoneNumber: '+1234567890', labels: [] }
    ])).rejects.toThrow('Queue already active');
  });

  it('rejects empty contact list', async () => {
    // Test for Review Focus item 1
    const { startQueue } = require('../src/services/queue');
    await expect(startQueue('g1', 'Test', 'msg', [])).rejects.toThrow('No contacts');
  });
});
