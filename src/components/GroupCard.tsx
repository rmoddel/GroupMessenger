import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Group } from '../types';

interface Props {
  group: Group;
  onPress: () => void;
  onLongPress?: () => void;
}

export function GroupCard({ group, onPress, onLongPress }: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityHint="Opens group. Hold for delete options."
      style={styles.card}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <Text accessible={false} style={styles.avatar}>
        {Array.from(group.name)[0]?.toUpperCase()}
      </Text>
      <View style={styles.content}>
        <Text style={styles.name}>{group.name}</Text>
        <Text style={styles.count}>
          {group.contacts.length}{' '}
          {group.contacts.length === 1 ? 'contact' : 'contacts'}
        </Text>
      </View>
      <Text style={styles.arrow}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DFE9EB',
  },
  avatar: {
    backgroundColor: '#D5F4EA',
    color: '#006961',
    fontSize: 20,
    fontWeight: '700',
    padding: 12,
    minWidth: 48,
    textAlign: 'center',
    borderRadius: 18,
    overflow: 'hidden',
    marginRight: 14,
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
    color: '#152E38',
  },
  count: {
    fontSize: 14,
    color: '#506371',
    marginTop: 4,
  },
  arrow: {
    fontSize: 24,
    color: '#586D79',
  },
});
