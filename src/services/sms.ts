import { BatchConfig, nextWait } from './timing';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { Contact, SendingProgress } from '../types';

const { SmsModule } = NativeModules;

const MAX_RETRIES = 2;
const RETRY_DELAY = 3000; // 3 seconds

export async function requestSmsPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.SEND_SMS,
      {
        title: 'SMS Permission',
        message: 'This app needs permission to send SMS messages.',
        buttonPositive: 'OK',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }
  return false;
}

export type CancelToken = { cancelled: boolean; wake?: () => void };

function wait(ms: number, token: CancelToken) {
  return new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      token.wake = undefined;
      resolve();
    };
    const timer = setTimeout(finish, ms);
    token.wake = finish;
  });
}

async function sendSmsWithRetry(
  phoneNumber: string,
  message: string,
  token: CancelToken,
  retries: number = 0,
): Promise<{ success: boolean; error?: string }> {
  try {
    await SmsModule.sendSms(phoneNumber, message);
    return { success: true };
  } catch (error: any) {
    const errorMessage = error?.message || 'Unknown error';

    // Retry on certain errors
    if (retries < MAX_RETRIES) {
      const shouldRetry =
        errorMessage.includes('Generic failure') ||
        errorMessage.includes('No service') ||
        errorMessage.includes('Radio off');

      if (shouldRetry && !token.cancelled) {
        await wait(RETRY_DELAY, token);
        if (token.cancelled) return { success: false, error: errorMessage };
        return sendSmsWithRetry(phoneNumber, message, token, retries + 1);
      }
    }

    return { success: false, error: errorMessage };
  }
}

interface SendResult {
  contact: Contact;
  success: boolean;
  error?: string;
  retried?: boolean;
}

export async function sendBulkSms(
  contacts: Contact[],
  message: string,
  timing: BatchConfig,
  onProgress: (progress: SendingProgress) => void,
  cancelToken: CancelToken,
  checkpoint?: (
    contact: Contact,
    status: 'Unconfirmed' | 'Failed' | 'Sent' | 'Pending',
  ) => Promise<void>,
): Promise<{ sent: number; failed: number; results: SendResult[] }> {
  const hasPermission = await requestSmsPermission();
  if (!hasPermission) {
    throw new Error('SMS permission denied');
  }

  const results: SendResult[] = [];
  let sent = 0;
  let failed = 0;

  // Process contacts in queue
  for (let i = 0; i < contacts.length; i++) {
    if (cancelToken.cancelled) {
      onProgress({
        total: contacts.length,
        sent,
        currentContact: null,
        isSending: false,
        isCancelled: true,
      });
      break;
    }

    const contact = contacts[i];

    // Update progress - starting to send
    onProgress({
      total: contacts.length,
      sent,
      currentContact: contact.name,
      isSending: true,
      isCancelled: false,
    });

    // Clean phone number (remove spaces, dashes, etc.)
    const cleanPhone = contact.phoneNumber.replace(/[\s\-\(\)]/g, '');

    // Send with retry logic
    await checkpoint?.(contact, 'Unconfirmed');
    if (cancelToken.cancelled) {
      await checkpoint?.(contact, 'Pending');
      break;
    }
    const result = await sendSmsWithRetry(cleanPhone, message, cancelToken);

    await checkpoint?.(contact, result.success ? 'Sent' : 'Failed');
    if (result.success) {
      sent++;
      results.push({ contact, success: true });
    } else {
      failed++;
      results.push({ contact, success: false, error: result.error });
    }

    // Update progress - after send attempt
    onProgress({
      total: contacts.length,
      sent,
      currentContact: contact.name,
      isSending: true,
      isCancelled: false,
    });

    // Wait for delay before next message (unless this is the last one or cancelled)
    if (i < contacts.length - 1 && !cancelToken.cancelled) {
      await wait(nextWait(timing, i + 1), cancelToken);
    }
  }

  onProgress({
    total: contacts.length,
    sent,
    currentContact: null,
    isSending: false,
    isCancelled: cancelToken.cancelled,
  });

  return { sent, failed, results };
}

// Open SMS app with pre-filled message (for single message or manual sending)
export async function openSmsApp(
  phoneNumber: string,
  message: string,
): Promise<boolean> {
  try {
    await SmsModule.openSmsApp(phoneNumber, message);
    return true;
  } catch (error) {
    console.error('Failed to open SMS app:', error);
    return false;
  }
}
