import React from 'react';
import {
  Image,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { glyphs } from './glyphs';

export function Icon({
  name,
  size = 22,
  color = '#006961',
  flip = false,
}: {
  name: keyof typeof glyphs;
  size?: number;
  color?: string;
  flip?: boolean;
}) {
  return (
    <Image
      accessible={false}
      source={{ uri: glyphs[name] }}
      style={{
        width: size,
        height: size,
        tintColor: color,
        transform: [{ rotate: flip ? '180deg' : '0deg' }],
      }}
    />
  );
}

export function SearchField({
  value,
  change,
  label,
}: {
  value: string;
  change: (text: string) => void;
  label: string;
}) {
  return (
    <View style={s.field}>
      <Icon name="search" size={20} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor="#506371"
        value={value}
        onChangeText={change}
        style={s.input}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      {!!value && (
        <TouchableOpacity
          accessibilityLabel="Clear search"
          accessibilityRole="button"
          style={s.clear}
          onPress={() => change('')}
        >
          <Icon name="close" size={20} />
        </TouchableOpacity>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  field: {
    marginVertical: 8,
    backgroundColor: '#fff',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#C8D9DB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
  },
  input: {
    minHeight: 48,
    flex: 1,
    color: '#152E38',
    paddingHorizontal: 10,
    fontSize: 16,
  },
  clear: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
