export interface Contact {
  id: string;
  name: string;
  phoneNumber: string;
  labels: string[];
}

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

export type RootStackParamList = {
  Home: undefined;
  Contacts: undefined;
  Group: { groupId?: string; labelName?: string };
  Compose: { groupId: string };
};

export const DELAY_OPTIONS = [
  { label: '5 sec', value: 5000 },
  { label: '10 sec', value: 10000 },
  { label: '15 sec', value: 15000 },
  { label: '30 sec', value: 30000 },
  { label: '45 sec', value: 45000 },
  { label: '60 sec', value: 60000 },
];
