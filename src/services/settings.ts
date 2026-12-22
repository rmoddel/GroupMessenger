import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, BatchConfig, SendMode, TwilioWorkspaceConfig } from '../types';
import { generateId } from './storage';

const SETTINGS_KEY = '@app_settings';
const TWILIO_WORKSPACES_KEY = '@twilio_workspaces';

const DEFAULT_SETTINGS: Omit<AppSettings, 'deviceId'> = {
  defaultSendMode: 'phone',
  preferredTwilioWorkspaceCode: '',
};

function sanitizeWorkspace(config: TwilioWorkspaceConfig): TwilioWorkspaceConfig {
  return {
    backendUrl: config.backendUrl.trim().replace(/\/+$/, ''),
    workspaceCode: config.workspaceCode.trim(),
    workspaceName: config.workspaceName.trim(),
    accountSid: config.accountSid.trim(),
    apiKeySid: config.apiKeySid.trim(),
    apiKeySecret: config.apiKeySecret.trim(),
    messagingServiceSid: config.messagingServiceSid.trim(),
    fromNumber: config.fromNumber.trim(),
  };
}

export async function getAppSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  const parsed = raw ? JSON.parse(raw) : {};
  const deviceId = typeof parsed.deviceId === 'string' && parsed.deviceId
    ? parsed.deviceId
    : generateId();

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...parsed,
    deviceId,
    defaultSendMode: parsed.defaultSendMode === 'twilio' ? 'twilio' : 'phone',
    preferredTwilioWorkspaceCode:
      typeof parsed.preferredTwilioWorkspaceCode === 'string'
        ? parsed.preferredTwilioWorkspaceCode
        : '',
    batchSize: typeof parsed.batchSize === 'number' ? parsed.batchSize : 5,
    messageDelay: typeof parsed.messageDelay === 'number' ? parsed.messageDelay : 2000,
    batchPause: typeof parsed.batchPause === 'number' ? parsed.batchPause : 3000,
    twilioEnabled: parsed.twilioEnabled === true,
  };

  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

export async function updateDefaultSendMode(mode: SendMode): Promise<AppSettings> {
  const settings = await getAppSettings();
  const next = {
    ...settings,
    defaultSendMode: mode,
  };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  return next;
}

export async function updatePreferredWorkspaceCode(
  workspaceCode: string
): Promise<AppSettings> {
  const settings = await getAppSettings();
  const next = {
    ...settings,
    preferredTwilioWorkspaceCode: workspaceCode.trim(),
  };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  return next;
}

export async function getTwilioWorkspaces(): Promise<TwilioWorkspaceConfig[]> {
  const raw = await AsyncStorage.getItem(TWILIO_WORKSPACES_KEY);
  const parsed = raw ? JSON.parse(raw) : [];

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed
    .filter(item => item && typeof item === 'object')
    .map(item => sanitizeWorkspace(item as TwilioWorkspaceConfig))
    .filter(item => item.workspaceCode);
}

export async function getPreferredTwilioWorkspace(): Promise<TwilioWorkspaceConfig | null> {
  const settings = await getAppSettings();
  const workspaces = await getTwilioWorkspaces();
  return (
    workspaces.find(
      workspace => workspace.workspaceCode === settings.preferredTwilioWorkspaceCode
    ) || workspaces[0] || null
  );
}

export async function saveTwilioWorkspace(
  config: TwilioWorkspaceConfig
): Promise<TwilioWorkspaceConfig[]> {
  const nextConfig = sanitizeWorkspace(config);
  const workspaces = await getTwilioWorkspaces();
  const index = workspaces.findIndex(
    workspace => workspace.workspaceCode === nextConfig.workspaceCode
  );

  if (index >= 0) {
    workspaces[index] = nextConfig;
  } else {
    workspaces.push(nextConfig);
  }

  await AsyncStorage.setItem(TWILIO_WORKSPACES_KEY, JSON.stringify(workspaces));

  const settings = await getAppSettings();
  if (!settings.preferredTwilioWorkspaceCode || settings.preferredTwilioWorkspaceCode === nextConfig.workspaceCode) {
    await updatePreferredWorkspaceCode(nextConfig.workspaceCode);
  }

  return workspaces;
}

export async function deleteTwilioWorkspace(workspaceCode: string): Promise<void> {
  const workspaces = await getTwilioWorkspaces();
  const next = workspaces.filter(workspace => workspace.workspaceCode !== workspaceCode);
  await AsyncStorage.setItem(TWILIO_WORKSPACES_KEY, JSON.stringify(next));

  const settings = await getAppSettings();
  if (settings.preferredTwilioWorkspaceCode === workspaceCode) {
    await updatePreferredWorkspaceCode(next[0]?.workspaceCode || '');
  }
}

export async function updateBatchConfig(config: Partial<BatchConfig>): Promise<AppSettings> {
  const settings = await getAppSettings();
  const next = {
    ...settings,
    ...(config.batchSize !== undefined && { batchSize: config.batchSize }),
    ...(config.messageDelay !== undefined && { messageDelay: config.messageDelay }),
    ...(config.batchPause !== undefined && { batchPause: config.batchPause }),
  };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  return next;
}

export async function updateTwilioEnabled(enabled: boolean): Promise<AppSettings> {
  const settings = await getAppSettings();
  const next = {
    ...settings,
    twilioEnabled: enabled,
  };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  return next;
}
