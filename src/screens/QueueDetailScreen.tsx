import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueue } from '../context/QueueContext';
import { QueueItem } from '../types';

const STATUS_ICONS: Record<QueueItem['status'], string> = {
  pending: '⏳',
  sending: '📤',
  sent: '✅',
  failed: '❌',
};

const STATUS_COLORS: Record<QueueItem['status'], string> = {
  pending: '#888',
  sending: '#2196F3',
  sent: '#4CAF50',
  failed: '#f44336',
};

export function QueueDetailScreen() {
  const navigation = useNavigation();
  const { state, cancel, resume, dismiss } = useQueue();

  if (!state) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>📭</Text>
        <Text style={styles.emptyText}>No active queue</Text>
        <Text style={styles.emptySubtext}>
          Start sending messages from a group to see progress here
        </Text>
      </View>
    );
  }

  const { groupName, items, successCount, failedCount, isInterrupted, isActive } = state;
  const total = items?.length || 0;
  const completed = successCount + failedCount;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  const handleCancel = () => {
    Alert.alert(
      'Cancel Sending',
      `Stop sending messages to "${groupName}"?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            cancel();
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleResume = () => {
    Alert.alert(
      'Resume Sending',
      `Continue sending ${total - completed} remaining messages to "${groupName}"?`,
      [
        {
          text: 'No, Discard',
          style: 'destructive',
          onPress: () => {
            dismiss();
            navigation.goBack();
          },
        },
        {
          text: 'Yes, Resume',
          onPress: resume,
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: QueueItem }) => (
    <View style={styles.itemRow}>
      <Text style={styles.itemIcon}>{STATUS_ICONS[item.status]}</Text>
      <View style={styles.itemContent}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemPhone}>{item.phoneNumber}</Text>
        {item.error && <Text style={styles.itemError}>{item.error}</Text>}
      </View>
      <Text style={[styles.itemStatus, { color: STATUS_COLORS[item.status] }]}>
        {item.status}
      </Text>
    </View>
  );

  if (isInterrupted) {
    return (
      <View style={styles.interruptedContainer}>
        <Text style={styles.interruptedIcon}>⚠️</Text>
        <Text style={styles.interruptedTitle}>Sending Interrupted</Text>
        <Text style={styles.interruptedText}>
          {total - completed} of {total} messages remaining for "{groupName}"
        </Text>
        <View style={styles.interruptedStats}>
          <Text style={styles.statText}>
            ✅ {successCount} sent • ❌ {failedCount} failed
          </Text>
        </View>
        <TouchableOpacity style={styles.resumeButton} onPress={handleResume}>
          <Text style={styles.resumeButtonText}>Resume Sending</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.discardButton}
          onPress={() => {
            dismiss();
            navigation.goBack();
          }}
        >
          <Text style={styles.discardButtonText}>Discard Queue</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{groupName}</Text>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {completed} / {total}
          </Text>
        </View>
        <View style={styles.stats}>
          <Text style={styles.statText}>
            ✅ {successCount} sent • ❌ {failedCount} failed
          </Text>
        </View>
      </View>

      {/* Item List */}
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyList}>No items in queue</Text>
        }
      />

      {/* Cancel Button */}
      {isActive && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
            <Text style={styles.cancelButtonText}>Cancel Sending</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#f5f5f5',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
  },
  header: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    minWidth: 60,
    textAlign: 'right',
  },
  stats: {
    marginTop: 4,
  },
  statText: {
    fontSize: 13,
    color: '#666',
  },
  list: {
    padding: 16,
  },
  emptyList: {
    textAlign: 'center',
    color: '#888',
    marginTop: 32,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  itemIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  itemContent: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  itemPhone: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  itemError: {
    fontSize: 12,
    color: '#f44336',
    marginTop: 4,
  },
  itemStatus: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  cancelButton: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d32f2f',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#d32f2f',
    fontSize: 16,
    fontWeight: '600',
  },
  interruptedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#fff3e0',
  },
  interruptedIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  interruptedTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#e65100',
    marginBottom: 12,
  },
  interruptedText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  interruptedStats: {
    marginBottom: 32,
  },
  resumeButton: {
    backgroundColor: '#ff9800',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  resumeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  discardButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  discardButtonText: {
    color: '#888',
    fontSize: 14,
  },
});
