import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Group, RootStackParamList } from '../types';
import { getGroup, deleteGroup, saveGroup } from '../services/storage';
import { ContactItem } from '../components/ContactItem';
import { EditGroupMenu } from '../components/EditGroupMenu';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Group'>;
type RouteProps = RouteProp<RootStackParamList, 'Group'>;

export function GroupScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuVisible, setMenuVisible] = useState(false);
  const [renameVisible, setRenameVisible] = useState(false);
  const [newName, setNewName] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadGroup();
    }, [route.params?.groupId])
  );

  const loadGroup = async () => {
    if (!route.params?.groupId) {
      setLoading(false);
      return;
    }

    try {
      const data = await getGroup(route.params.groupId);
      setGroup(data);
      if (data) {
        navigation.setOptions({
          title: data.name,
          headerRight: () => (
            <TouchableOpacity
              onPress={() => setMenuVisible(true)}
              style={styles.headerButton}
            >
              <Text style={styles.headerIcon}>✏️</Text>
            </TouchableOpacity>
          ),
        });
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
      ]
    );
  };

  const handleRename = () => {
    if (!group) return;
    setNewName(group.name);
    setRenameVisible(true);
  };

  const handleRenameSubmit = async () => {
    if (!group || !newName.trim()) return;
    const updatedGroup = { ...group, name: newName.trim() };
    await saveGroup(updatedGroup);
    setGroup(updatedGroup);
    navigation.setOptions({ title: newName.trim() });
    setRenameVisible(false);
  };

  const handleEditMembers = () => {
    if (!group) return;
    navigation.navigate('Contacts', { editGroupId: group.id });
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
    <View style={styles.container}>
      {/* Action Cards */}
      <View style={styles.actionCards}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => navigation.navigate('Compose', { groupId: group.id })}
        >
          <Text style={styles.actionIcon}>📤</Text>
          <Text style={styles.actionText}>Send</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => navigation.navigate('History', { groupId: group.id })}
        >
          <Text style={styles.actionIcon}>📋</Text>
          <Text style={styles.actionText}>History</Text>
        </TouchableOpacity>
      </View>

      {/* Contact Count Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>
          {group.contacts.length} {group.contacts.length === 1 ? 'contact' : 'contacts'} in this group
        </Text>
      </View>

      {/* Contact List */}
      <FlatList
        data={group.contacts}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <ContactItem contact={item} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No contacts in this group yet.</Text>
            <TouchableOpacity
              style={styles.addContactsButton}
              onPress={handleEditMembers}
            >
              <Text style={styles.addContactsText}>Add Contacts</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Rename Modal */}
      <Modal
        visible={renameVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.renameModal}>
            <Text style={styles.renameTitle}>Rename Group</Text>
            <TextInput
              style={styles.renameInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="Enter group name"
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.renameButtons}>
              <TouchableOpacity
                style={styles.renameCancelButton}
                onPress={() => setRenameVisible(false)}
              >
                <Text style={styles.renameCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.renameSaveButton,
                  !newName.trim() && styles.renameSaveButtonDisabled,
                ]}
                onPress={handleRenameSubmit}
                disabled={!newName.trim()}
              >
                <Text style={styles.renameSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Menu */}
      <EditGroupMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        onEditMembers={handleEditMembers}
        onRename={handleRename}
        onDelete={handleDelete}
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
  errorText: {
    fontSize: 16,
    color: '#666',
  },
  headerButton: {
    padding: 8,
    marginRight: 4,
  },
  headerIcon: {
    fontSize: 20,
  },
  actionCards: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  header: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerText: {
    fontSize: 15,
    color: '#666',
  },
  list: {
    flexGrow: 1,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
    marginBottom: 16,
  },
  addContactsButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#2196F3',
    borderRadius: 24,
  },
  addContactsText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  renameModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
  },
  renameTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  renameInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  renameButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  renameCancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  renameCancelText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  renameSaveButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#2196F3',
    alignItems: 'center',
  },
  renameSaveButtonDisabled: {
    backgroundColor: '#ccc',
  },
  renameSaveText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
});
