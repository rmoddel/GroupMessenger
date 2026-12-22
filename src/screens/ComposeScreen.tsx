import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Group,
  RootStackParamList,
  TwilioWorkspaceConfig,
} from '../types';
import { getGroup } from '../services/storage';
import { requestSmsPermission } from '../services/sms';
import { getAppSettings, getPreferredTwilioWorkspace } from '../services/settings';
import { sendBulkTwilioMessages } from '../services/twilio';
import { startQueue, isQueueActive } from '../services/queue';
import { useQueue } from '../context/QueueContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Compose'>;
type RouteProps = RouteProp<RootStackParamList, 'Compose'>;

export function ComposeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { state: queueState } = useQueue();

  const [group, setGroup] = useState<Group | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [twilioEnabled, setTwilioEnabled] = useState(false);
  const [workspace, setWorkspace] = useState<TwilioWorkspaceConfig | null>(null);
  const [deviceId, setDeviceId] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [data, settings, preferredWorkspace] = await Promise.all([
        getGroup(route.params.groupId),
        getAppSettings(),
        getPreferredTwilioWorkspace(),
      ]);
      setGroup(data);
      setTwilioEnabled(settings.twilioEnabled ?? false);
      setWorkspace(preferredWorkspace);
      setDeviceId(settings.deviceId);
      if (data) {
        navigation.setOptions({ title: `Message ${data.name}` });
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to load group');
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSend = async () => {
    if (!group) return;

    // Check if queue is already active
    const active = await isQueueActive();
    if (active || queueState?.isActive) {
      Alert.alert(
        'Queue Active',
        'A message queue is already running. Please wait for it to complete or cancel it first.'
      );
      return;
    }

    // Check for empty group
    if (group.contacts.length === 0) {
      Alert.alert('No Contacts', 'This group has no contacts. Add contacts before sending.');
      return;
    }

    // Request permission
    const hasPermission = await requestSmsPermission();
    if (!hasPermission) {
      Alert.alert(
        'Permission Required',
        'SMS permission is required to send messages. Please grant permission in settings.'
      );
      return;
    }

    // Confirm send
    Alert.alert(
      'Send Messages',
      `Send "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}" to ${group.contacts.length} contacts?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setSending(true);
            try {
              // Get batch config from settings
              const settings = await getAppSettings();

              // Start the background queue
              await startQueue(
                group.id,
                group.name,
                message,
                group.contacts
              );

              // Navigate back - banner will show progress
              navigation.goBack();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to start queue');
              setSending(false);
            }
          },
        },
      ]
    );
  };

  const handleTwilioSend = async () => {
    if (!group) return;
    if (!workspace) {
      Alert.alert(
        'Twilio Not Configured',
        'Configure a Twilio workspace in Settings before using Twilio.'
      );
      return;
    }

    // Check for empty group
    if (group.contacts.length === 0) {
      Alert.alert('No Contacts', 'This group has no contacts. Add contacts before sending.');
      return;
    }

    Alert.alert(
      'Send With Twilio',
      `Send "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}" to ${group.contacts.length} contacts via Twilio?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setSending(true);
            try {
              const result = await sendBulkTwilioMessages(
                {
                  groupName: group.name,
                  body: message,
                  recipients: group.contacts.map(contact => ({
                    name: contact.name,
                    phoneNumber: contact.phoneNumber,
                  })),
                  workspace,
                  deviceId,
                },
                { cancelled: false }
              );

              Alert.alert(
                result.failed > 0 ? 'Sent With Errors' : 'Sent Successfully',
                `${result.sent} sent, ${result.failed} failed\n\nCheck Message Activity for delivery status.`,
                [{ text: 'OK', onPress: () => navigation.goBack() }]
              );
            } catch (err: any) {
              Alert.alert('Twilio Error', err.message || 'Failed to send via Twilio');
            } finally {
              setSending(false);
            }
          },
        },
      ]
    );
  };

  const handleSend = async () => {
    if (!group) return;

    if (!message.trim()) {
      Alert.alert('Empty Message', 'Please enter a message to send.');
      return;
    }

    // Use Twilio if enabled and workspace configured
    if (twilioEnabled && workspace) {
      await handleTwilioSend();
    } else {
      await handlePhoneSend();
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  if (!group) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Group not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          Sending to {group.contacts.length} contacts in "{group.name}"
        </Text>
      </View>

      {/* Only show Twilio option if enabled */}
      {twilioEnabled && (
        <View style={styles.twilioInfo}>
          <Text style={styles.twilioLabel}>
            {workspace ? `Twilio: ${workspace.workspaceName || workspace.workspaceCode}` : 'Twilio: Not configured'}
          </Text>
        </View>
      )}

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Your message:</Text>
        <TextInput
          style={styles.input}
          placeholder="Type your message here..."
          value={message}
          onChangeText={setMessage}
          multiline
          textAlignVertical="top"
          editable={!sending}
        />
        <Text style={styles.charCount}>{message.length} characters</Text>
      </View>

      <TouchableOpacity
        style={[
          styles.sendButton,
          (!message.trim() || sending) && styles.sendButtonDisabled,
        ]}
        onPress={handleSend}
        disabled={!message.trim() || sending}
      >
        {sending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.sendButtonText}>
            {twilioEnabled && workspace ? 'Send via Twilio' : 'Send Messages'}
          </Text>
        )}
      </TouchableOpacity>

      <Text style={styles.hint}>
        {twilioEnabled && workspace
          ? 'Messages will be sent through your Twilio account.'
          : 'Messages will be sent in the background. You can close this screen.'}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
  },
  infoBox: {
    backgroundColor: '#e3f2fd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  infoText: {
    fontSize: 14,
    color: '#1565c0',
  },
  twilioInfo: {
    backgroundColor: '#fff3e0',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  twilioLabel: {
    fontSize: 14,
    color: '#e65100',
    fontWeight: '500',
  },
  inputContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 120,
    backgroundColor: '#fafafa',
  },
  charCount: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
    textAlign: 'right',
  },
  sendButton: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  hint: {
    fontSize: 13,
    color: '#888',
    textAlign: 'center',
    marginBottom: 32,
  },
});
