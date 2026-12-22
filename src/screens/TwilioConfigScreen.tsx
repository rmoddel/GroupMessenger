import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { RootStackParamList, TwilioWorkspaceConfig } from '../types';
import {
  getPreferredTwilioWorkspace,
  getTwilioWorkspaces,
  saveTwilioWorkspace,
} from '../services/settings';

const EMPTY_CONFIG: TwilioWorkspaceConfig = {
  backendUrl: '',
  workspaceCode: '',
  workspaceName: '',
  accountSid: '',
  apiKeySid: '',
  apiKeySecret: '',
  messagingServiceSid: '',
  fromNumber: '',
};

export function TwilioConfigScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'TwilioConfig'>>();
  const [form, setForm] = useState<TwilioWorkspaceConfig>(EMPTY_CONFIG);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getPreferredTwilioWorkspace(), getTwilioWorkspaces()])
      .then(([preferredConfig, workspaces]) => {
        const requestedCode = route.params?.workspaceCode;
        const requestedConfig = requestedCode
          ? workspaces.find(workspace => workspace.workspaceCode === requestedCode)
          : null;
        const config = requestedConfig || preferredConfig;
        if (config) {
          setForm(config);
        }
      })
      .finally(() => setLoading(false));
  }, [route.params?.workspaceCode]);

  const update = (key: keyof TwilioWorkspaceConfig, value: string) => {
    setForm(current => ({
      ...current,
      [key]: value,
    }));
  };

  const save = async () => {
    if (!form.backendUrl.trim() || !form.workspaceCode.trim() || !form.accountSid.trim()) {
      Alert.alert('Missing Fields', 'Backend URL, workspace code, and Account SID are required.');
      return;
    }

    if (!form.messagingServiceSid.trim() && !form.fromNumber.trim()) {
      Alert.alert(
        'Sender Required',
        'Add either a Messaging Service SID or a Twilio from number.'
      );
      return;
    }

    await saveTwilioWorkspace(form);
    Alert.alert('Saved', 'Workspace settings saved locally on this device.');
    navigation.goBack();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Twilio Workspace</Text>
        <Text style={styles.heroText}>
          Save the Supabase function URL and Twilio credentials used for server-side sending.
        </Text>
      </View>

      <View style={styles.card}>
        <Field
          label="Workspace Name"
          value={form.workspaceName}
          placeholder="Acme Campaigns"
          onChangeText={value => update('workspaceName', value)}
        />
        <Field
          label="Workspace Code"
          value={form.workspaceCode}
          placeholder="acme-main"
          autoCapitalize="none"
          onChangeText={value => update('workspaceCode', value)}
        />
        <Field
          label="Backend URL"
          value={form.backendUrl}
          placeholder="https://project.supabase.co"
          autoCapitalize="none"
          onChangeText={value => update('backendUrl', value)}
        />
        <Field
          label="Twilio Account SID"
          value={form.accountSid}
          placeholder="AC..."
          autoCapitalize="none"
          onChangeText={value => update('accountSid', value)}
        />
        <Field
          label="Twilio API Key SID"
          value={form.apiKeySid}
          placeholder="SK..."
          autoCapitalize="none"
          onChangeText={value => update('apiKeySid', value)}
        />
        <Field
          label="Twilio API Key Secret"
          value={form.apiKeySecret}
          placeholder="Secret"
          autoCapitalize="none"
          secureTextEntry
          onChangeText={value => update('apiKeySecret', value)}
        />
        <Field
          label="Messaging Service SID"
          value={form.messagingServiceSid}
          placeholder="MG..."
          autoCapitalize="none"
          onChangeText={value => update('messagingServiceSid', value)}
        />
        <Field
          label="Twilio From Number"
          value={form.fromNumber}
          placeholder="+15555550123"
          keyboardType="phone-pad"
          onChangeText={value => update('fromNumber', value)}
        />

        <TouchableOpacity
          style={[styles.saveButton, loading && styles.saveButtonDisabled]}
          disabled={loading}
          onPress={save}
        >
          <Text style={styles.saveButtonText}>Save Workspace</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Field({
  label,
  ...props
}: {
  label: string;
  value: string;
  placeholder: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'phone-pad';
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput style={styles.input} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f5f7',
  },
  content: {
    padding: 16,
  },
  hero: {
    paddingTop: 8,
    paddingBottom: 16,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1d2433',
    marginBottom: 8,
  },
  heroText: {
    color: '#5b6577',
    lineHeight: 22,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 24,
  },
  field: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#344054',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    backgroundColor: '#fcfcfd',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1d2433',
  },
  saveButton: {
    marginTop: 8,
    backgroundColor: '#d56f3e',
    borderRadius: 14,
    alignItems: 'center',
    paddingVertical: 16,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
});
