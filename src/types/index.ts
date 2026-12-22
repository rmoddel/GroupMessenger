export interface Contact {
  id: string;
  name: string;
  phoneNumber: string;
  labels: string[];
}

export type SendMode = 'phone' | 'twilio';

export interface Group {
  id: string;
  name: string;
  contacts: Contact[];
  createdAt: number;
}

export interface SendingProgress {
  total: number;
  sent: number;
  currentContact: string | null;
  isSending: boolean;
  isCancelled: boolean;
}

export interface TwilioWorkspaceConfig {
  backendUrl: string;
  workspaceCode: string;
  workspaceName: string;
  accountSid: string;
  apiKeySid: string;
  apiKeySecret: string;
  messagingServiceSid: string;
  fromNumber: string;
}

export interface AppSettings {
  defaultSendMode: SendMode;
  preferredTwilioWorkspaceCode: string;
  deviceId: string;
  batchSize?: number;
  messageDelay?: number;
  batchPause?: number;
  twilioEnabled?: boolean;
}

export interface TwilioSendPayload {
  groupName: string;
  body: string;
  recipients: Array<{
    name: string;
    phoneNumber: string;
  }>;
  workspace: TwilioWorkspaceConfig;
  deviceId: string;
}

export interface TwilioRecipientResult {
  phoneNumber: string;
  name: string;
  status: string;
  twilioMessageSid?: string;
  errorMessage?: string;
}

export interface TwilioSendResponse {
  messageId: string;
  sent: number;
  failed: number;
  results: TwilioRecipientResult[];
}

export interface MessageActivity {
  id: string;
  direction: 'outbound' | 'inbound';
  phoneNumber: string;
  contactName?: string;
  body: string;
  status: string;
  createdAt: string;
  groupName?: string;
  commandType?: string | null;
}

export type RootStackParamList = {
  Home: undefined;
  Contacts: { editGroupId?: string } | undefined;
  Group: { groupId?: string; labelName?: string };
  Compose: { groupId: string };
  Settings: undefined;
  TwilioConfig: { workspaceCode?: string } | undefined;
  Activity: undefined;
  History: { groupId: string };
  QueueDetail: undefined;
};

export interface BatchConfig {
  batchSize: number;
  messageDelay: number;
  batchPause: number;
}

export interface MessageRecord {
  id: string;
  groupId: string;
  groupName: string;
  body: string;
  sentAt: number;
  recipientCount: number;
  successCount: number;
  failedCount: number;
}

export interface QueueItem {
  id: string;
  phoneNumber: string;
  name: string;
  status: 'pending' | 'sending' | 'sent' | 'failed';
  error?: string;
}

export interface QueueState {
  isActive: boolean;
  groupId: string;
  groupName: string;
  message: string;
  items: QueueItem[];
  currentIndex: number;
  successCount: number;
  failedCount: number;
  isInterrupted: boolean;
}
