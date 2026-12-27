import { Icon } from '../components/Controls';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { DELAY_OPTIONS } from '../types';

interface Props {
  selectedDelay: number;
  onSelect: (delay: number) => void;
}

export function DelaySelector({ selectedDelay, onSelect }: Props) {
  const [open, setOpen] = React.useState(false);
  return (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.row}
      >
        <Icon name="timer" />
        <Text style={styles.label}>Delay between texts</Text>
        <Text style={styles.value}>{selectedDelay / 1000} sec</Text>
        <Icon name="down" flip={open} />
      </TouchableOpacity>
      {open && (
        <View style={styles.options}>
          {DELAY_OPTIONS.map(option => (
            <TouchableOpacity
              accessibilityRole="radio"
              accessibilityState={{ checked: selectedDelay === option.value }}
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  row: {
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  value: { fontSize: 16, fontWeight: '600', color: '#006961' },
  label: { flex: 1, fontSize: 16, fontWeight: '500', color: '#152E38' },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#85989E',
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: '#fff',
  },
  optionSelected: {
    backgroundColor: '#006961',
    borderColor: '#006961',
  },
  optionText: {
    fontSize: 14,
    color: '#506371',
  },
  optionTextSelected: {
    color: '#fff',
    fontWeight: '500',
  },
});
