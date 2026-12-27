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
