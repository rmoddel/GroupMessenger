import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import { MessageRecord, RootStackParamList } from '../types';
import { getHistoryForGroup } from '../services/history';

type RouteProps = RouteProp<RootStackParamList, 'History'>;

export function HistoryScreen() {
  const route = useRoute<RouteProps>();
  const [records, setRecords] = useState<MessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [route.params?.groupId])
  );

  const loadHistory = async () => {
    if (!route.params?.groupId) {
      setLoading(false);
      return;
    }

    try {
      const data = await getHistoryForGroup(route.params.groupId);
      setRecords(data);
    } catch {
      // Silently fail - empty list is fine
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    return date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const renderItem = ({ item }: { item: MessageRecord }) => {
    const isExpanded = expandedId === item.id;
    const preview = item.body.length > 50 ? item.body.slice(0, 50) + '...' : item.body;
    const hasFailures = item.failedCount > 0;

    return (
      <TouchableOpacity
        style={styles.recordItem}
        onPress={() => toggleExpand(item.id)}
        activeOpacity={0.7}
      >
        <View style={styles.recordHeader}>
          <Text style={styles.recordDate}>{formatDate(item.sentAt)}</Text>
          <View style={[styles.badge, hasFailures ? styles.badgeWarning : styles.badgeSuccess]}>
            <Text style={[styles.badgeText, hasFailures && styles.badgeTextWarning]}>
              {item.successCount}/{item.recipientCount} sent
            </Text>
          </View>
        </View>
        <Text style={styles.recordBody} numberOfLines={isExpanded ? undefined : 2}>
          {isExpanded ? item.body : preview}
        </Text>
        {item.body.length > 50 && (
          <Text style={styles.expandHint}>
            {isExpanded ? 'Tap to collapse' : 'Tap to expand'}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={records}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={records.length === 0 ? styles.emptyContainer : styles.list}
        ListEmptyComponent={
          <View style={styles.emptyContent}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyText}>No messages sent yet</Text>
            <Text style={styles.emptySubtext}>
              Messages you send to this group will appear here
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
  },
  emptyContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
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
  recordItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recordDate: {
    fontSize: 13,
    color: '#888',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeSuccess: {
    backgroundColor: '#e8f5e9',
  },
  badgeWarning: {
    backgroundColor: '#fff3e0',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4caf50',
  },
  badgeTextWarning: {
    color: '#ff9800',
  },
  recordBody: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  expandHint: {
    fontSize: 12,
    color: '#2196F3',
    marginTop: 8,
  },
});
