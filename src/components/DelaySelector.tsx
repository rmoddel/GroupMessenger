import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

// Legacy delay options - will be removed when batching is fully integrated
const DELAY_OPTIONS = [
  { label: '5 sec', value: 5000 },
  { label: '10 sec', value: 10000 },
  { label: '15 sec', value: 15000 },
  { label: '30 sec', value: 30000 },
  { label: '45 sec', value: 45000 },
  { label: '60 sec', value: 60000 },
];

interface Props {
  selectedDelay: number;
  onSelect: (delay: number) => void;
}

export function DelaySelector({ selectedDelay, onSelect }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Delay between messages:</Text>
      <View style={styles.options}>
        {DELAY_OPTIONS.map(option => (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.option,
              selectedDelay === option.value && styles.optionSelected,
            ]}
            onPress={() => onSelect(option.value)}
          >
            <Text
              style={[
                styles.optionText,
                selectedDelay === option.value && styles.optionTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ddd',
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: '#fff',
  },
  optionSelected: {
    backgroundColor: '#2196F3',
    borderColor: '#2196F3',
  },
  optionText: {
    fontSize: 14,
    color: '#666',
  },
  optionTextSelected: {
    color: '#fff',
    fontWeight: '500',
  },
});
