import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueue } from '../context/QueueContext';
import { RootStackParamList } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function QueueBanner() {
  const { state, cancel } = useQueue();
  const navigation = useNavigation<NavigationProp>();

  if (!state?.isActive && !state?.isInterrupted) {
    return null;
  }

  const handleCancel = () => {
    Alert.alert(
      'Cancel Sending',
      `Stop sending messages to "${state.groupName}"?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: cancel,
        },
      ]
    );
  };

  const handlePress = () => {
    navigation.navigate('QueueDetail');
  };

  const total = state.items?.length || 0;
  const sent = state.successCount + state.failedCount;

  if (state.isInterrupted) {
    return (
      <TouchableOpacity style={styles.interruptedBanner} onPress={handlePress}>
        <Text style={styles.interruptedText}>
          Sending interrupted - {total - sent} remaining
        </Text>
        <Text style={styles.tapText}>Tap to resume</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.banner} onPress={handlePress}>
      <View style={styles.content}>
        <Text style={styles.icon}>📤</Text>
        <Text style={styles.text} numberOfLines={1}>
          Sending to "{state.groupName}" ({sent}/{total})
        </Text>
      </View>
      <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
        <Text style={styles.cancelText}>✕</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#2196F3',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  interruptedBanner: {
    backgroundColor: '#ff9800',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  interruptedText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  tapText: {
    color: '#fff',
    fontSize: 12,
    marginTop: 2,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 8,
    fontSize: 16,
  },
  text: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
    flex: 1,
  },
  cancelButton: {
    padding: 8,
  },
  cancelText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
