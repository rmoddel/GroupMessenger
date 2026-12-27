import { SafeAreaView } from 'react-native-safe-area-context';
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
    }, [loadGroups]),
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
      ],
    );
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <FlatList
        ListHeaderComponent={
          groups.length ? (
            <Text accessibilityRole="header" style={styles.heading}>
              My groups · {groups.length}
            </Text>
          ) : null
        }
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
            <Text accessible={false} style={styles.mark}>
              Aa
            </Text>
            <Text style={styles.emptyTitle}>Your first group</Text>
            <Text style={styles.emptyText}>
              Choose contacts once, then send each person an individual text.
            </Text>
          </View>
        }
      />
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.action}
        onPress={() => navigation.navigate('Contacts')}
      >
        <Text style={styles.actionText}>＋ New group</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 20, flex: 1, backgroundColor: '#F2F6F7' },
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
    color: '#152E38',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#506371',
    textAlign: 'center',
    lineHeight: 24,
  },
  action: {
    margin: 16,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#006961',
    alignItems: 'center',
  },
  actionText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  heading: {
    marginHorizontal: 20,
    marginVertical: 12,
    fontSize: 24,
    fontWeight: '700',
    color: '#152E38',
  },
  mark: {
    fontSize: 36,
    color: '#006961',
    backgroundColor: '#D5F4EA',
    padding: 20,
    borderRadius: 28,
    overflow: 'hidden',
    marginBottom: 20,
  },
});
