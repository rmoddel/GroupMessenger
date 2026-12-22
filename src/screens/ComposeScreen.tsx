import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import {
  Group,
  RootStackParamList,
  SendingProgress,
  SendMode,
  TwilioWorkspaceConfig,
} from '../types';
import { getGroup } from '../services/storage';
import { sendBulkSms, requestSmsPermission } from '../services/sms';
import {
  getAppSettings,
  getPreferredTwilioWorkspace,
  updateDefaultSendMode,
} from '../services/settings';
import { sendBulkTwilioMessages } from '../services/twilio';
import { DelaySelector } from '../components/DelaySelector';

type RouteProps = RouteProp<RootStackParamList, 'Compose'>;

export function ComposeScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();
  const [group, setGroup] = useState<Group | null>(null);
  const [message, setMessage] = useState('');
  const [delay, setDelay] = useState(10000); // Default 10 seconds
  const [progress, setProgress] = useState<SendingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendMode, setSendMode] = useState<SendMode>(Platform.OS === 'ios' ? 'twilio' : 'phone');
  const [deviceId, setDeviceId] = useState('');
  const [workspace, setWorkspace] = useState<TwilioWorkspaceConfig | null>(null);
  const cancelTokenRef = useRef({ cancelled: false });

  useEffect(() => {
    loadGroup();
    return () => {
      cancelTokenRef.current.cancelled = true;
    };
  }, []);

  const loadGroup = async () => {
    try {
      const [data, settings, preferredWorkspace] = await Promise.all([
        getGroup(route.params.groupId),
        getAppSettings(),
        getPreferredTwilioWorkspace(),
      ]);
      setGroup(data);
      setDeviceId(settings.deviceId);
      setWorkspace(preferredWorkspace);
      setSendMode(Platform.OS === 'ios' ? 'twilio' : settings.defaultSendMode);
      if (data) {
        navigation.setOptions({ title: `Message ${data.name}` });
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to load group');
    } finally {
      setLoading(false);
    }
  };

  const handlePhonePermissionCheck = async () => {
    if (!group) return;

    if (!message.trim()) {
      Alert.alert('Empty Message', 'Please enter a message to send.');
      return false;
    }

    const hasPermission = await requestSmsPermission();
    if (!hasPermission) {
      Alert.alert(
        'Permission Required',
        'SMS permission is required to send messages. Please grant permission in settings.'
      );
      return false;
    }

    return true;
  };

  const handlePhoneSend = async () => {
    if (!group) return;

    Alert.alert(
      'Send Messages',
      `Send "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}" to ${group.contacts.length} contacts with ${delay / 1000}s delay between each?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            cancelTokenRef.current = { cancelled: false };

            try {
              const result = await sendBulkSms(
                group.contacts,
                message,
                delay,
                setProgress,
                cancelTokenRef.current
              );

              setProgress(null);

              // Build result message
              let resultMessage = `Sent: ${result.sent}`;
              if (result.failed > 0) {
                const failedNames = result.results
                  .filter(r => !r.success)
                  .map(r => r.contact.name)
                  .slice(0, 5)
                  .join(', ');
                const moreCount = result.failed > 5 ? ` (+${result.failed - 5} more)` : '';
                resultMessage += `\nFailed: ${result.failed}\n\nFailed contacts: ${failedNames}${moreCount}`;
              }

              if (cancelTokenRef.current.cancelled) {
                Alert.alert('Cancelled', `Sending was cancelled.\n\n${resultMessage}`);
              } else {
                Alert.alert(
                  result.failed > 0 ? 'Completed with Errors' : 'Success',
                  resultMessage
                );
              }

              navigation.goBack();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to send messages');
              setProgress(null);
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
        'Save a Twilio workspace in Delivery Settings before using the Twilio send path.'
      );
      return;
    }

    Alert.alert(
      'Send With Twilio',
      `Send "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}" to ${group.contacts.length} contacts using workspace "${workspace.workspaceName || workspace.workspaceCode}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            cancelTokenRef.current = { cancelled: false };
            setProgress({
              total: group.contacts.length,
              sent: 0,
              currentContact: 'Submitting to Twilio backend',
              isSending: true,
              isCancelled: false,
            });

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
                cancelTokenRef.current
              );

              setProgress({
                total: group.contacts.length,
                sent: result.sent,
                currentContact: null,
                isSending: false,
                isCancelled: cancelTokenRef.current.cancelled,
              });

              const failedNames = result.results
                .filter(item => item.status !== 'queued' && item.status !== 'sent')
                .map(item => item.name)
                .slice(0, 5)
                .join(', ');

              let resultMessage = `Queued/Sent: ${result.sent}`;
              if (result.failed > 0) {
                const moreCount = result.failed > 5 ? ` (+${result.failed - 5} more)` : '';
                resultMessage += `\nFailed: ${result.failed}\n\nFailed contacts: ${failedNames}${moreCount}`;
              }

              setProgress(null);
              Alert.alert(
                result.failed > 0 ? 'Twilio Completed with Errors' : 'Twilio Accepted',
                `${resultMessage}\n\nCheck Message Activity for delivery updates and replies.`
              );
              navigation.goBack();
            } catch (err: any) {
              setProgress(null);
              Alert.alert('Twilio Send Failed', err.message || 'Failed to send with Twilio');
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

    if (sendMode === 'phone') {
      const hasPermission = await handlePhonePermissionCheck();
      if (!hasPermission) {
        return;
      }
      await handlePhoneSend();
      return;
    }

    await handleTwilioSend();
  };

  const handleCancel = () => {
    cancelTokenRef.current.cancelled = true;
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

  if (progress?.isSending) {
    return (
      <View style={styles.progressContainer}>
        <Text style={styles.progressTitle}>Sending Messages...</Text>

        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${(progress.sent / progress.total) * 100}%` },
            ]}
          />
        </View>

        <Text style={styles.progressText}>
          {progress.sent} of {progress.total} sent
        </Text>

        {progress.currentContact && (
          <Text style={styles.currentContact}>
            Sending to: {progress.currentContact}
          </Text>
        )}

        <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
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

      <View style={styles.modeCard}>
        <Text style={styles.label}>Send path:</Text>
        <View style={styles.modeRow}>
          {Platform.OS === 'android' ? (
            <TouchableOpacity
              style={[
                styles.modeOption,
                sendMode === 'phone' && styles.modeOptionSelected,
              ]}
              onPress={async () => {
                setSendMode('phone');
                await updateDefaultSendMode('phone');
              }}
            >
              <Text
                style={[
                  styles.modeOptionText,
                  sendMode === 'phone' && styles.modeOptionTextSelected,
                ]}
              >
                Phone SMS
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[
              styles.modeOption,
              sendMode === 'twilio' && styles.modeOptionSelected,
            ]}
            onPress={async () => {
              setSendMode('twilio');
              await updateDefaultSendMode('twilio');
            }}
          >
            <Text
              style={[
                styles.modeOptionText,
                sendMode === 'twilio' && styles.modeOptionTextSelected,
              ]}
            >
              Twilio
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.modeHelp}>
          {sendMode === 'phone'
            ? 'Messages are sent directly from this Android device using the existing local flow.'
            : workspace
              ? `Using workspace ${workspace.workspaceName || workspace.workspaceCode}`
              : 'No Twilio workspace saved yet. Configure one in Delivery Settings.'}
        </Text>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Your message:</Text>
        <TextInput
          style={styles.input}
          placeholder="Type your message here..."
          value={message}
          onChangeText={setMessage}
          multiline
          textAlignVertical="top"
        />
        <Text style={styles.charCount}>{message.length} characters</Text>
      </View>

      <DelaySelector selectedDelay={delay} onSelect={setDelay} />

      <TouchableOpacity
        style={[styles.sendButton, !message.trim() && styles.sendButtonDisabled]}
        onPress={handleSend}
        disabled={!message.trim()}
      >
        <Text style={styles.sendButtonText}>Send Messages</Text>
      </TouchableOpacity>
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
  modeCard: {
    backgroundColor: '#fff6ef',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#f3d0b8',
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
  modeRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  modeOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#f1c29f',
    borderRadius: 24,
    marginRight: 10,
  },
  modeOptionSelected: {
    backgroundColor: '#9a3412',
    borderColor: '#9a3412',
  },
  modeOptionText: {
    color: '#7c2d12',
    fontWeight: '600',
  },
  modeOptionTextSelected: {
    color: '#fff',
  },
  modeHelp: {
    color: '#7c2d12',
    lineHeight: 20,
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
    marginTop: 16,
    marginBottom: 32,
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  progressContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#f5f5f5',
  },
  progressTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 32,
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  progressText: {
    fontSize: 18,
    color: '#333',
    marginBottom: 8,
  },
  currentContact: {
    fontSize: 14,
    color: '#666',
    marginBottom: 32,
  },
  cancelButton: {
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#d32f2f',
  },
  cancelButtonText: {
    color: '#d32f2f',
    fontSize: 16,
    fontWeight: '500',
  },
});
