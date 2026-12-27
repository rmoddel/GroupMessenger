import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Contact } from '../types';

interface Props {
  contact: Contact;
  status?: string;
  selected?: boolean;
  onPress?: () => void;
  showCheckbox?: boolean;
}

export function ContactItem({
  contact,
  status,
  selected,
  onPress,
  showCheckbox = false,
}: Props) {
  return (
    <TouchableOpacity
      style={[styles.item, selected && styles.selected]}
      onPress={onPress}
      accessibilityRole={showCheckbox ? 'checkbox' : 'text'}
      accessibilityState={showCheckbox ? { checked: !!selected } : undefined}
      disabled={!onPress}
    >
      {showCheckbox && (
        <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
          {selected && <Text style={styles.checkmark}>✓</Text>}
        </View>
      )}
      <View style={styles.content}>
        <Text style={styles.name}>{contact.name}</Text>
        <Text style={styles.phone}>
          {contact.phoneNumber}
          {status ? ' · ' + status : ''}
        </Text>
        {contact.labels.length > 0 && (
          <View style={styles.labels}>
            {contact.labels.slice(0, 3).map((label, i) => (
              <View key={i} style={styles.labelBadge}>
                <Text style={styles.labelText}>{label}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexDirection: 'row',
    alignItems: 'center',
  },
  selected: {
    backgroundColor: '#DCF5EE',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#586D79',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#006961',
    borderColor: '#006961',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
    color: '#152E38',
  },
  phone: {
    fontSize: 14,
    color: '#506371',
    marginTop: 2,
  },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  labelBadge: {
    backgroundColor: '#e0e0e0',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 6,
    marginBottom: 4,
  },
  labelText: {
    fontSize: 12,
    color: '#555',
  },
});
