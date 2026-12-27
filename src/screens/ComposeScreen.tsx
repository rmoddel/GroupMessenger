import { SafeAreaView } from 'react-native-safe-area-context';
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
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import {
  Group,
  RootStackParamList,
  SendingProgress,
  DELAY_OPTIONS,
} from '../types';
import { getGroup } from '../services/storage';
import { sendBulkSms, requestSmsPermission } from '../services/sms';
import { DelaySelector } from '../components/DelaySelector';

type RouteProps = RouteProp<RootStackParamList, 'Compose'>;

export function ComposeScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();
  const [group, setGroup] = useState<Group | null>(null);
  const [message, setMessage] = useState('');
  const [delay, setDelay] = useState(DELAY_OPTIONS[1].value); // Default 10 seconds
  const [progress, setProgress] = useState<SendingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const cancelTokenRef = useRef({ cancelled: false });

  useEffect(() => {
    loadGroup();
    return () => {
      cancelTokenRef.current.cancelled = true;
    };
  }, []);

  const loadGroup = async () => {
    try {
      const data = await getGroup(route.params.groupId);
      setGroup(data);
    } catch (err) {
      Alert.alert('Error', 'Failed to load group');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!group) return;

    if (!message.trim()) {
      Alert.alert('Empty Message', 'Please enter a message to send.');
      return;
    }

    const hasPermission = await requestSmsPermission();
    if (!hasPermission) {
      Alert.alert(
        'Permission Required',
        'SMS permission is required to send messages. Please grant permission in settings.',
      );
      return;
    }

    Alert.alert(
      'Send Messages',
      `Send "${message.substring(0, 50)}${
        message.length > 50 ? '...' : ''
      }" to ${group.contacts.length} contacts with ${
        delay / 1000
      }s delay between each?`,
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
                cancelTokenRef.current,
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
                const moreCount =
                  result.failed > 5 ? ` (+${result.failed - 5} more)` : '';
                resultMessage += `\nFailed: ${result.failed}\n\nFailed contacts: ${failedNames}${moreCount}`;
              }

              if (cancelTokenRef.current.cancelled) {
                Alert.alert(
                  'Cancelled',
                  `Sending was cancelled.\n\n${resultMessage}`,
                );
              } else {
                Alert.alert(
                  result.failed > 0 ? 'Completed with Errors' : 'Success',
                  resultMessage,
                );
              }

              navigation.goBack();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to send messages');
              setProgress(null);
            }
          },
        },
      ],
    );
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

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.cancelButton}
          onPress={handleCancel}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            To · {group.name}
            {'\n'}
            {group.contacts.length} individual{' '}
            {group.contacts.length === 1 ? 'text' : 'texts'}
          </Text>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>Message</Text>
          <TextInput
            placeholderTextColor="#536674"
            accessibilityLabel="Message"
            style={styles.input}
            placeholder="Write a message…"
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{message.length} characters</Text>
        </View>

        <DelaySelector selectedDelay={delay} onSelect={setDelay} />

        <TouchableOpacity
          accessibilityRole="button"
          style={[
            styles.sendButton,
            !message.trim() && styles.sendButtonDisabled,
          ]}
          onPress={handleSend}
          disabled={!message.trim()}
        >
          <Text style={styles.sendButtonText}>Review &amp; send</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F6F7',
  },
  body: { padding: 16 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#506371',
  },
  infoBox: {
    backgroundColor: '#DCF5EE',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  infoText: {
    fontSize: 14,
    color: '#005C55',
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
    color: '#152E38',
    marginBottom: 12,
  },
  input: {
    color: '#152E38',
    borderWidth: 1,
    borderColor: '#85989E',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 156,
    backgroundColor: '#F8FAFA',
  },
  charCount: {
    fontSize: 14,
    color: '#586D79',
    marginTop: 8,
    textAlign: 'right',
  },
  sendButton: {
    backgroundColor: '#006961',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 32,
  },
  sendButtonDisabled: {
    backgroundColor: '#657783',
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
    backgroundColor: '#F2F6F7',
  },
  progressTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#152E38',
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
    backgroundColor: '#006961',
  },
  progressText: {
    fontSize: 18,
    color: '#152E38',
    marginBottom: 8,
  },
  currentContact: {
    fontSize: 14,
    color: '#506371',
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
