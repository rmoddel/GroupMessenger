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
      }
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }
  return false;
}

async function sendSmsWithRetry(
  phoneNumber: string,
  message: string,
  retries: number = 0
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

      if (shouldRetry) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        return sendSmsWithRetry(phoneNumber, message, retries + 1);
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
  delayMs: number,
  onProgress: (progress: SendingProgress) => void,
  cancelToken: { cancelled: boolean }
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
    const result = await sendSmsWithRetry(cleanPhone, message);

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
      await new Promise(resolve => setTimeout(resolve, delayMs));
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
export async function openSmsApp(phoneNumber: string, message: string): Promise<boolean> {
  try {
    await SmsModule.openSmsApp(phoneNumber, message);
    return true;
  } catch (error) {
    console.error('Failed to open SMS app:', error);
    return false;
  }
}
