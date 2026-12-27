import { Icon, SearchField } from '../components/Controls';
import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Group, RootStackParamList } from '../types';
import { getGroup, deleteGroup } from '../services/storage';
import { ContactItem } from '../components/ContactItem';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Group'>;
type RouteProps = RouteProp<RootStackParamList, 'Group'>;

export function GroupScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const [group, setGroup] = useState<Group | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadGroup();
  }, [route.params?.groupId]);

  const loadGroup = async () => {
    if (!route.params?.groupId) {
      setLoading(false);
      return;
    }

    try {
      const data = await getGroup(route.params.groupId);
      setGroup(data);
      if (data) {
        navigation.setOptions({ title: data.name });
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to load group');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    if (!group) return;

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
            navigation.goBack();
          },
        },
      ],
    );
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
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          {group.contacts.length}{' '}
          {group.contacts.length === 1 ? 'recipient' : 'recipients'}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Group options"
          style={styles.deleteButton}
          onPress={() =>
            Alert.alert('Group options', group.name, [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete group',
                style: 'destructive',
                onPress: handleDelete,
              },
            ])
          }
        >
          <Icon name="more" />
        </TouchableOpacity>
      </View>

      <View style={styles.search}>
        <SearchField
          label="Find group members"
          value={query}
          change={setQuery}
        />
      </View>
      <FlatList
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.empty}>No matching members</Text>
        }
        data={group.contacts.filter(c =>
          (c.name + ' ' + c.phoneNumber)
            .toLowerCase()
            .includes(query.toLowerCase().trim()),
        )}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <ContactItem contact={item} />}
        contentContainerStyle={styles.list}
      />

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.composeButton}
          onPress={() => navigation.navigate('Compose', { groupId: group.id })}
        >
          <Icon name="write" color="#fff" />
          <Text style={styles.composeButtonText}>Write message</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 20, flex: 1, backgroundColor: '#F2F6F7' },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#506371',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerText: {
    fontSize: 15,
    color: '#506371',
  },
  list: {
    flexGrow: 1,
  },
  buttonContainer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  composeButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#006961',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  composeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  search: { marginHorizontal: 16 },
  empty: { padding: 24, textAlign: 'center', color: '#506371' },
});
