import { NativeModules, NativeEventEmitter } from 'react-native';
import { Contact, QueueState } from '../types';
import { getAppSettings } from './settings';

const { SmsQueueModule } = NativeModules;

export const queueEventEmitter = new NativeEventEmitter(SmsQueueModule);

export async function isQueueActive(): Promise<boolean> {
  return SmsQueueModule.isQueueActive();
}

export async function getQueueState(): Promise<QueueState | null> {
  return SmsQueueModule.getQueueState();
}

export async function startQueue(
  groupId: string,
  groupName: string,
  message: string,
  contacts: Contact[]
): Promise<void> {
  if (!contacts || contacts.length === 0) {
    throw new Error('No contacts to send to');
  }

  const active = await isQueueActive();
  if (active) {
    throw new Error('Queue already active');
  }

  const settings = await getAppSettings();
  const batchSize = settings.batchSize ?? 5;
  const messageDelay = settings.messageDelay ?? 2000;
  const batchPause = settings.batchPause ?? 3000;

  const contactsArray = contacts.map(c => ({
    id: c.id,
    name: c.name,
    phoneNumber: c.phoneNumber,
  }));

  return SmsQueueModule.startQueue(
    groupId,
    groupName,
    message,
    contactsArray,
    batchSize,
    messageDelay,
    batchPause
  );
}

export async function cancelQueue(): Promise<void> {
  return SmsQueueModule.cancelQueue();
}

export async function resumeQueue(): Promise<void> {
  return SmsQueueModule.resumeQueue();
}

export async function dismissInterrupted(): Promise<void> {
  return SmsQueueModule.dismissInterrupted();
}
