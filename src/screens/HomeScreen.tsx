import { Icon, SearchField } from '../components/Controls';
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
  const [query, setQuery] = useState('');
  const filtered = groups.filter(
    g =>
      g.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      g.contacts.some(c =>
        c.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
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
      {(groups.length > 0 || !!query) && (
        <View style={styles.search}>
          <SearchField
            label="Find groups or people"
            value={query}
            change={setQuery}
          />
        </View>
      )}
      <FlatList
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          groups.length ? (
            <Text accessibilityRole="header" style={styles.heading}>
              {query.trim() ? 'Matches' : 'My groups'} · {filtered.length}
            </Text>
          ) : null
        }
        data={filtered}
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
          query.trim() ? (
            <View style={styles.empty}>
              <Icon name="search" size={36} />
              <Text style={styles.emptyTitle}>No matching groups</Text>
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.mark}>
                <Icon name="bubble" size={42} color="white" />
              </View>
              <Text style={styles.emptyTitle}>Your first group</Text>
              <Text style={styles.emptyText}>
                Choose contacts once, then send each person an individual text.
              </Text>
            </View>
          )
        }
      />
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.action}
        onPress={() => navigation.navigate('Contacts')}
      >
        <Icon name="plus" color="#fff" />
        <Text style={styles.actionText}>New group</Text>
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
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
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
  search: { marginHorizontal: 16, marginTop: 6 },
  mark: {
    backgroundColor: '#009688',
    padding: 16,
    borderRadius: 37,
    marginBottom: 20,
  },
});
