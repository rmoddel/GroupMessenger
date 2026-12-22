import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { MessageActivity, RootStackParamList, TwilioWorkspaceConfig } from '../types';
import { getPreferredTwilioWorkspace } from '../services/settings';
import { fetchWorkspaceActivity } from '../services/twilio';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Activity'>;

export function ActivityScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [workspace, setWorkspace] = useState<TwilioWorkspaceConfig | null>(null);
  const [activity, setActivity] = useState<MessageActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const config = await getPreferredTwilioWorkspace();
      setWorkspace(config);

      if (!config) {
        setActivity([]);
        return;
      }

      const nextActivity = await fetchWorkspaceActivity(config);
      setActivity(nextActivity);
    } catch (err: any) {
      setError(err.message || 'Failed to load workspace activity');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#153e75" />
      </View>
    );
  }

  if (!workspace) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>No Workspace Configured</Text>
        <Text style={styles.text}>
          Add a Twilio workspace first so the app can show inbound replies and delivery activity.
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.navigate('TwilioConfig')}
        >
          <Text style={styles.primaryButtonText}>Open Twilio Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.headerCard}>
        <Text style={styles.title}>{workspace.workspaceName || workspace.workspaceCode}</Text>
        <Text style={styles.text}>{workspace.workspaceCode}</Text>
        <Text style={styles.text}>{workspace.backendUrl}</Text>
      </View>

      {error ? (
        <View style={styles.stateCard}>
          <Text style={styles.errorTitle}>Activity unavailable</Text>
          <Text style={styles.text}>{error}</Text>
        </View>
      ) : activity.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.emptyTitle}>No activity yet</Text>
          <Text style={styles.text}>
            Sent Twilio messages and inbound replies will appear here after the backend is connected.
          </Text>
        </View>
      ) : (
        activity.map(item => (
          <View key={item.id} style={styles.activityCard}>
            <View style={styles.activityHeader}>
              <Text style={styles.activityDirection}>
                {item.direction === 'inbound' ? 'Inbound Reply' : 'Outbound Send'}
              </Text>
              <Text style={styles.activityStatus}>{item.status}</Text>
            </View>
            <Text style={styles.activityPhone}>
              {item.contactName ? `${item.contactName} · ` : ''}
              {item.phoneNumber}
            </Text>
            <Text style={styles.activityBody}>{item.body}</Text>
            {item.commandType ? (
              <Text style={styles.commandText}>Command: {item.commandType}</Text>
            ) : null}
            <Text style={styles.activityMeta}>
              {item.groupName ? `${item.groupName} · ` : ''}
              {new Date(item.createdAt).toLocaleString()}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f5f7',
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f4f5f7',
  },
  headerCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
  },
  stateCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1d2433',
    marginBottom: 8,
  },
  text: {
    color: '#5b6577',
    lineHeight: 22,
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 16,
    backgroundColor: '#153e75',
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1d2433',
    marginBottom: 8,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#b42318',
    marginBottom: 8,
  },
  activityCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  activityDirection: {
    fontWeight: '700',
    color: '#1d2433',
  },
  activityStatus: {
    color: '#153e75',
    fontWeight: '700',
  },
  activityPhone: {
    color: '#344054',
    fontWeight: '600',
    marginBottom: 8,
  },
  activityBody: {
    color: '#344054',
    lineHeight: 22,
  },
  activityMeta: {
    marginTop: 12,
    color: '#697386',
    fontSize: 12,
  },
  commandText: {
    marginTop: 10,
    color: '#b54708',
    fontWeight: '700',
  },
});
