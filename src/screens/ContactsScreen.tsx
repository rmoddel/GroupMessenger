import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  SectionList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Contact, RootStackParamList, Group } from '../types';
import { getContactsByLabel } from '../services/contacts';
import { getGroup, saveGroup, generateId } from '../services/storage';
import { ContactItem } from '../components/ContactItem';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Contacts'>;
type RouteProps = RouteProp<RootStackParamList, 'Contacts'>;

interface Section {
  title: string;
  data: Contact[];
}

export function ContactsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [labelMap, setLabelMap] = useState<Map<string, Contact[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNameModal, setShowNameModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [existingGroup, setExistingGroup] = useState<Group | null>(null);

  const isEditMode = Boolean(route.params?.editGroupId);

  useEffect(() => {
    loadContacts();
  }, [route.params?.editGroupId]);

  const loadContacts = async () => {
    try {
      setLoading(true);
      setError(null);
      const [map, groupToEdit] = await Promise.all([
        getContactsByLabel(),
        route.params?.editGroupId ? getGroup(route.params.editGroupId) : Promise.resolve(null),
      ]);
      setLabelMap(map);
      setExistingGroup(groupToEdit);

      // Get all unique contacts
      const all = map.get('All Contacts') || [];
      // Sort alphabetically by name
      all.sort((a, b) => a.name.localeCompare(b.name));
      setAllContacts(all);

      if (groupToEdit) {
        setGroupName(groupToEdit.name);
        setSelectedContacts(new Set(groupToEdit.contacts.map(contact => contact.id)));
        navigation.setOptions({ title: `Edit ${groupToEdit.name}` });
      } else {
        setGroupName('');
        setSelectedContacts(new Set());
        navigation.setOptions({ title: 'Select Contacts' });
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load contacts');
    } finally {
      setLoading(false);
    }
  };

  // Filter and organize contacts based on search
  const sections = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const sectionData: Section[] = [];

    if (query) {
      // Search mode: filter by name OR label
      const filtered = allContacts.filter(contact => {
        const nameMatch = contact.name.toLowerCase().includes(query);
        const labelMatch = contact.labels.some(label =>
          label.toLowerCase().includes(query)
        );
        return nameMatch || labelMatch;
      });

      if (filtered.length > 0) {
        sectionData.push({
          title: `Search Results (${filtered.length})`,
          data: filtered,
        });
      }
    } else {
      // Normal mode: show by labels
      labelMap.forEach((contacts, label) => {
        // Sort contacts within each section alphabetically
        const sortedContacts = [...contacts].sort((a, b) =>
          a.name.localeCompare(b.name)
        );
        sectionData.push({
          title: label,
          data: sortedContacts,
        });
      });

      // Sort sections alphabetically, but keep "All Contacts" first
      sectionData.sort((a, b) => {
        if (a.title === 'All Contacts') return -1;
        if (b.title === 'All Contacts') return 1;
        return a.title.localeCompare(b.title);
      });
    }

    return sectionData;
  }, [allContacts, labelMap, searchQuery]);

  const toggleContact = (contact: Contact) => {
    setSelectedContacts(prev => {
      const next = new Set(prev);
      if (next.has(contact.id)) {
        next.delete(contact.id);
      } else {
        next.add(contact.id);
      }
      return next;
    });
  };

  const selectAllInSection = (section: Section) => {
    setSelectedContacts(prev => {
      const next = new Set(prev);
      section.data.forEach(contact => next.add(contact.id));
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedContacts(new Set());
  };

  const openCreateModal = () => {
    if (selectedContacts.size === 0) {
      Alert.alert('No Contacts Selected', 'Please select at least one contact.');
      return;
    }
    if (!isEditMode) {
      setGroupName('');
    }
    setShowNameModal(true);
  };

  const createGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert('Invalid Name', 'Please enter a group name.');
      return;
    }

    const contacts = allContacts.filter(c => selectedContacts.has(c.id));

    const group: Group = {
      id: existingGroup?.id || generateId(),
      name: groupName.trim(),
      contacts: contacts,
      createdAt: existingGroup?.createdAt || Date.now(),
    };

    await saveGroup(group);
    setShowNameModal(false);
    if (isEditMode) {
      navigation.navigate('Group', { groupId: group.id });
      return;
    }

    navigation.goBack();
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading contacts...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadContacts}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or label..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            style={styles.clearSearch}
            onPress={() => setSearchQuery('')}
          >
            <Text style={styles.clearSearchText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Selection Info Bar */}
      {selectedContacts.size > 0 && (
        <View style={styles.selectionBar}>
          <Text style={styles.selectionText}>
            {selectedContacts.size} selected
          </Text>
          <TouchableOpacity onPress={clearSelection}>
            <Text style={styles.clearSelectionText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <ContactItem
            contact={item}
            selected={selectedContacts.has(item.id)}
            onPress={() => toggleContact(item)}
            showCheckbox
          />
        )}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {section.title} ({section.data.length})
            </Text>
            <TouchableOpacity onPress={() => selectAllInSection(section)}>
              <Text style={styles.selectAll}>Select All</Text>
            </TouchableOpacity>
          </View>
        )}
        stickySectionHeadersEnabled
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {searchQuery ? 'No contacts match your search' : 'No contacts found'}
            </Text>
          </View>
        }
      />

      {selectedContacts.size > 0 && (
        <TouchableOpacity style={styles.createButton} onPress={openCreateModal}>
          <Text style={styles.createButtonText}>
            {isEditMode
              ? `Update Group (${selectedContacts.size} contacts)`
              : `Create Group (${selectedContacts.size} contacts)`}
          </Text>
        </TouchableOpacity>
      )}

      {/* Group Name Modal */}
      <Modal
        visible={showNameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNameModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {isEditMode ? 'Update Group' : 'Create Group'}
            </Text>
            <Text style={styles.modalSubtitle}>
              {isEditMode
                ? `Keep the current name or change it (${selectedContacts.size} contacts)`
                : `Enter a name for this group (${selectedContacts.size} contacts)`}
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Group name"
              value={groupName}
              onChangeText={setGroupName}
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowNameModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalCreateButton,
                  !groupName.trim() && styles.modalCreateButtonDisabled,
                ]}
                onPress={createGroup}
                disabled={!groupName.trim()}
              >
                <Text style={styles.modalCreateText}>
                  {isEditMode ? 'Save Changes' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#d32f2f',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#2196F3',
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  searchContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
  },
  clearSearch: {
    marginLeft: 8,
    padding: 8,
  },
  clearSearchText: {
    fontSize: 18,
    color: '#999',
  },
  selectionBar: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectionText: {
    fontSize: 14,
    color: '#1565c0',
    fontWeight: '500',
  },
  clearSelectionText: {
    fontSize: 14,
    color: '#1565c0',
    fontWeight: '600',
  },
  sectionHeader: {
    backgroundColor: '#e8e8e8',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  selectAll: {
    fontSize: 14,
    color: '#2196F3',
    fontWeight: '500',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  createButton: {
    backgroundColor: '#2196F3',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  modalCancelButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginRight: 12,
  },
  modalCancelText: {
    fontSize: 16,
    color: '#666',
  },
  modalCreateButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  modalCreateButtonDisabled: {
    backgroundColor: '#ccc',
  },
  modalCreateText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
});
