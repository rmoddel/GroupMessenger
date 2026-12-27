import { SafeAreaView } from 'react-native-safe-area-context';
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
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Contact, RootStackParamList, Group } from '../types';
import { getContactsByLabel } from '../services/contacts';
import { saveGroup, generateId } from '../services/storage';
import { ContactItem } from '../components/ContactItem';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Contacts'>;

interface Section {
  title: string;
  data: Contact[];
}

export function ContactsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [labelMap, setLabelMap] = useState<Map<string, Contact[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(
    new Set(),
  );
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNameModal, setShowNameModal] = useState(false);
  const [groupName, setGroupName] = useState('');

  useEffect(() => {
    loadContacts();
  }, []);

  const loadContacts = async () => {
    try {
      setLoading(true);
      setError(null);
      const map = await getContactsByLabel();
      setLabelMap(map);

      // Get all unique contacts
      const all = map.get('All Contacts') || [];
      // Sort alphabetically by name
      all.sort((a, b) => a.name.localeCompare(b.name));
      setAllContacts(all);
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
          label.toLowerCase().includes(query),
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
          a.name.localeCompare(b.name),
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
      Alert.alert(
        'No Contacts Selected',
        'Please select at least one contact.',
      );
      return;
    }
    setGroupName('');
    setShowNameModal(true);
  };

  const createGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert('Invalid Name', 'Please enter a group name.');
      return;
    }

    const contacts = allContacts.filter(c => selectedContacts.has(c.id));

    const group: Group = {
      id: generateId(),
      name: groupName.trim(),
      contacts: contacts,
      createdAt: Date.now(),
    };

    await saveGroup(group);
    setShowNameModal(false);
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
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.retryButton}
          onPress={loadContacts}
        >
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          placeholderTextColor="#536674"
          style={styles.searchInput}
          placeholder="Search by name or label..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Clear search"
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
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.link}
            onPress={clearSelection}
          >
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
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.link}
              onPress={() => selectAllInSection(section)}
            >
              <Text style={styles.selectAll}>Select All</Text>
            </TouchableOpacity>
          </View>
        )}
        stickySectionHeadersEnabled
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {searchQuery
                ? 'No contacts match your search'
                : 'No contacts found'}
            </Text>
          </View>
        }
      />

      {selectedContacts.size > 0 && (
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.createButton}
          onPress={openCreateModal}
        >
          <Text style={styles.createButtonText}>Name group</Text>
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
            <Text style={styles.modalTitle}>Create Group</Text>
            <Text style={styles.modalSubtitle}>
              {selectedContacts.size} selected
            </Text>
            <TextInput
              placeholderTextColor="#536674"
              style={styles.modalInput}
              placeholder="Group name"
              value={groupName}
              onChangeText={setGroupName}
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.modalCancelButton}
                onPress={() => setShowNameModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.modalCreateButton,
                  !groupName.trim() && styles.modalCreateButtonDisabled,
                ]}
                onPress={createGroup}
                disabled={!groupName.trim()}
              >
                <Text style={styles.modalCreateText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 20, flex: 1, backgroundColor: '#F2F6F7' },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#506371',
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
    backgroundColor: '#006961',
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
    color: '#152E38',
    minHeight: 48,
    flex: 1,
    backgroundColor: '#F2F6F7',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
  },
  link: { minHeight: 48, minWidth: 48, justifyContent: 'center' },
  clearSearch: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    padding: 8,
  },
  clearSearchText: {
    fontSize: 18,
    color: '#586D79',
  },
  selectionBar: {
    backgroundColor: '#DCF5EE',
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectionText: {
    fontSize: 14,
    color: '#005C55',
    fontWeight: '500',
  },
  clearSelectionText: {
    fontSize: 14,
    color: '#005C55',
    fontWeight: '600',
  },
  sectionHeader: {
    backgroundColor: '#EDF3F5',
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#152E38',
  },
  selectAll: {
    fontSize: 14,
    color: '#006961',
    fontWeight: '500',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#506371',
    textAlign: 'center',
  },
  createButton: {
    backgroundColor: '#006961',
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
    color: '#152E38',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#506371',
    marginBottom: 20,
  },
  modalInput: {
    color: '#152E38',
    borderWidth: 1,
    borderColor: '#85989E',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexWrap: 'wrap',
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
    color: '#506371',
  },
  modalCreateButton: {
    backgroundColor: '#006961',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  modalCreateButtonDisabled: {
    backgroundColor: '#657783',
  },
  modalCreateText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
});
