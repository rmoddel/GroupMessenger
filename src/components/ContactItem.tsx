import { Icon } from '../components/Controls';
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
          {selected && <Icon name="check" size={17} color="white" />}
        </View>
      )}
      <View style={styles.content}>
        <Text style={styles.name}>{contact.name}</Text>
        <View style={styles.details}>
          <Text style={styles.phone}>
            {contact.phoneNumber}
            {status ? ' · ' + status : ''}
          </Text>
          {!!contact.labels.length && (
            <Text numberOfLines={1} style={styles.tag}>
              {contact.labels.join(' · ')}
            </Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: '#fff',
    minHeight: 48,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexDirection: 'row',
    alignItems: 'center',
  },
  selected: {
    backgroundColor: '#DCF5EE',
  },
  checkbox: {
    width: 20,
    height: 20,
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
  content: {
    flex: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: '500',
    color: '#152E38',
  },
  phone: {
    fontSize: 13,
    color: '#506371',
    flexShrink: 1,
  },
  details: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { flexShrink: 1, color: '#536674', fontSize: 12 },
});
