import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Group, RootStackParamList } from '../types';
import { getGroups, deleteGroup } from '../services/storage';
import { GroupCard } from '../components/GroupCard';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

export function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [groups, setGroups] = useState<Group[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadGroups = useCallback(async () => {
    const data = await getGroups();
    setGroups(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadGroups();
    }, [loadGroups])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadGroups();
    setRefreshing(false);
  };

  const handleDeleteGroup = (group: Group) => {
    Alert.alert(
      'Delete Group',
      `Are you sure you want to delete "${group.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteGroup(group.id);
            loadGroups();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topPanel}>
        <View style={styles.topCopy}>
          <Text style={styles.topEyebrow}>Group delivery</Text>
          <Text style={styles.topTitle}>Send from your phone or through Twilio.</Text>
        </View>
        <View style={styles.topActions}>
          <TouchableOpacity
            style={styles.topButton}
            onPress={() => navigation.navigate('Settings')}
          >
            <Text style={styles.topButtonText}>Settings</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.topButtonMuted}
            onPress={() => navigation.navigate('Activity')}
          >
            <Text style={styles.topButtonMutedText}>Activity</Text>
          </TouchableOpacity>
        </View>
      </View>
      <FlatList
        data={groups}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <GroupCard
            group={item}
            onPress={() => navigation.navigate('Group', { groupId: item.id })}
            onLongPress={() => handleDeleteGroup(item)}
          />
        )}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No Groups Yet</Text>
            <Text style={styles.emptyText}>
              Tap the button below to browse your contacts and create a messaging group.
            </Text>
          </View>
        }
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('Contacts')}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  topPanel: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  topCopy: {
    backgroundColor: '#17325c',
    borderRadius: 22,
    padding: 18,
  },
  topEyebrow: {
    color: '#e8c08f',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  topTitle: {
    color: '#fff',
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '700',
  },
  topActions: {
    flexDirection: 'row',
    marginTop: 12,
  },
  topButton: {
    backgroundColor: '#d56f3e',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 10,
  },
  topButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  topButtonMuted: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#dce2ec',
  },
  topButtonMutedText: {
    color: '#17325c',
    fontWeight: '700',
  },
  list: {
    paddingVertical: 10,
    flexGrow: 1,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  fabText: {
    fontSize: 32,
    color: '#fff',
    marginTop: -2,
  },
});
