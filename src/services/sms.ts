import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

const { SmsModule } = NativeModules;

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
