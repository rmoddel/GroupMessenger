import { defaults, loadTiming, summary, preview } from '../services/timing';
import { Icon } from '../components/Controls';
import { Recipients } from '../components/Recipients';
import {
  Receipt,
  readReceipt,
  saveReceipt,
  remaining,
} from '../services/recovery';
import { usePreventRemove } from '@react-navigation/native';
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
import { Group, RootStackParamList, SendingProgress } from '../types';
import { getGroup } from '../services/storage';
import {
  CancelToken,
  sendBulkSms,
  requestSmsPermission,
} from '../services/sms';
import { DelaySelector } from '../components/DelaySelector';

type RouteProps = RouteProp<RootStackParamList, 'Compose'>;

export function ComposeScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();
  const [group, setGroup] = useState<Group | null>(null);
  const [chosen, change] = useState(new Set<string>());
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  usePreventRemove(busy, () =>
    Alert.alert('Sending in progress', 'Cancel the send before leaving.'),
  );
  const recipients = group?.contacts.filter(c => chosen.has(c.id)) ?? [];

  const [message, setMessage] = useState('');
  const disabled = busy || !message.trim() || !recipients.length;
  const [timing, setTiming] = useState(defaults);
  const [progress, setProgress] = useState<SendingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const cancelTokenRef = useRef<CancelToken>({ cancelled: false });

  useEffect(() => {
    loadGroup();
    return () => {
      cancelTokenRef.current.cancelled = true;
      cancelTokenRef.current.wake?.();
    };
  }, []);

  const loadGroup = async () => {
    try {
      const data = await getGroup(route.params.groupId);
      if (data) {
        const previous = await readReceipt(data.id);
        setTiming(await loadTiming());
        setReceipt(previous);
        change(remaining(data.contacts, previous));
      }
      setGroup(data);
    } catch (err) {
      Alert.alert('Error', 'Failed to load group');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!group || disabled) return;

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
      }" to ${recipients.length} of ${group.contacts.length} in ${
        group.name
      } (${recipients
        .slice(0, 3)
        .map(c => c.name)
        .join(', ')}${recipients.length > 3 ? '…' : ''})?\n\n${summary(
        timing,
      )}\nTotal wait · ${preview(timing, recipients.length)}${
        recipients.some(
          c => receipt?.[c.id] === 'Sent' || receipt?.[c.id] === 'Unconfirmed',
        )
          ? '\nSome may already have this text. Send again?'
          : ''
      }`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setBusy(true);
            cancelTokenRef.current = { cancelled: false };
            const record: Receipt = {};
            for (const c of recipients) record[c.id] = 'Pending';
            const reviewRemaining = () => {
              setReceipt({ ...record });
              change(remaining(group.contacts, record));
            };
            try {
              const result = await sendBulkSms(
                recipients,
                message,
                timing,
                setProgress,
                cancelTokenRef.current,
                async (contact, status) => {
                  record[contact.id] = status;
                  await saveReceipt(group.id, record);
                },
              );
              if (result.sent === recipients.length) {
                setReceipt(null);
                change(new Set());
                Alert.alert(
                  'Sent',
                  result.sent + ' sent',
                  [{ text: 'Done', onPress: () => navigation.goBack() }],
                  { cancelable: false },
                );
              } else {
                reviewRemaining();
                Alert.alert(
                  'Send incomplete',
                  result.sent +
                    ' sent · ' +
                    result.failed +
                    ' failed · ' +
                    (recipients.length - result.results.length) +
                    ' pending. Review the remaining recipients before retrying.',
                );
              }
            } catch {
              reviewRemaining();
              Alert.alert(
                'Sending interrupted',
                'Review recipients before retrying. Progress may not have been saved.',
              );
            } finally {
              setProgress(null);
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const handleCancel = () => {
    cancelTokenRef.current.cancelled = true;
    cancelTokenRef.current.wake?.();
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
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.progressContainer}>
          <Text style={styles.progressTitle}>Sending Messages...</Text>

          <View
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 0,
              max: progress.total,
              now: progress.sent,
            }}
            style={styles.progressBar}
          >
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
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <Recipients
          group={group}
          receipt={receipt}
          chosen={chosen}
          change={change}
        />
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

        <DelaySelector
          config={timing}
          count={recipients.length}
          onSelect={setTiming}
        />
      </ScrollView>
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.sendButton, disabled && styles.sendButtonDisabled]}
        onPress={handleSend}
        disabled={disabled}
      >
        <Icon name="send" color="#fff" />
        <Text style={styles.sendButtonText}>
          {receipt ? 'Review & retry' : 'Review & send'}
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 20, flex: 1, backgroundColor: '#F2F6F7' },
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
  inputContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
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
    minHeight: 120,
    backgroundColor: '#F8FAFA',
  },
  charCount: {
    fontSize: 14,
    color: '#586D79',
    marginTop: 8,
    textAlign: 'right',
  },
  sendButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#006961',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
    marginTop: 4,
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
    flexGrow: 1,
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
    marginBottom: 12,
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
