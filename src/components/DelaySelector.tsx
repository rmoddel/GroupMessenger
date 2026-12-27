import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BatchConfig,
  defaults,
  preview,
  saveTiming,
  summary,
} from '../services/timing';
import { Icon } from './Controls';

function Setting({
  label,
  value,
  max,
  change,
  slider = false,
}: {
  label: string;
  value: number;
  max: number;
  change: (n: number) => void;
  slider?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const set = (n: number) => change(Math.min(max, Math.max(1, n)));
  const slide = (x: number) => {
    if (width > 20) set(1 + Math.round(((x - 10) / (width - 20)) * (max - 1)));
  };
  return (
    <View>
      <View style={s.row}>
        <Text style={[s.label, { flex: 1 }]}>{label}</Text>
        <TouchableOpacity
          style={s.step}
          accessibilityLabel={'Decrease ' + label}
          accessibilityRole="button"
          disabled={value === 1}
          onPress={() => set(value - 1)}
        >
          <Text style={s.sign}>−</Text>
        </TouchableOpacity>
        <Text style={s.number}>
          {value}
          {slider ? 's' : ''}
        </Text>
        <TouchableOpacity
          style={s.step}
          accessibilityLabel={'Increase ' + label}
          accessibilityRole="button"
          disabled={value === max}
          onPress={() => set(value + 1)}
        >
          <Text style={s.sign}>+</Text>
        </TouchableOpacity>
      </View>
      {slider && (
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{
            min: 1,
            max,
            now: value,
            text: value + ' seconds',
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={e =>
            set(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
          }
          style={s.track}
          onLayout={e => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={e => slide(e.nativeEvent.locationX)}
          onResponderMove={e => slide(e.nativeEvent.locationX)}
        >
          <View pointerEvents="none" style={s.line}>
            <View
              style={[
                s.fill,
                { width: (Math.max(0, width - 20) * (value - 1)) / (max - 1) },
              ]}
            />
            <View
              style={[
                s.thumb,
                {
                  left:
                    (Math.max(0, width - 20) * (value - 1)) / (max - 1) - 10,
                },
              ]}
            />
          </View>
        </View>
      )}
    </View>
  );
}

export function DelaySelector({
  config,
  count,
  onSelect,
}: {
  config: BatchConfig;
  count: number;
  onSelect: (v: BatchConfig) => void;
}) {
  const [open, show] = useState(false);
  const [draft, set] = useState(config);
  const [saving, busy] = useState(false);
  async function apply() {
    busy(true);
    try {
      await saveTiming(draft);
      onSelect(draft);
      show(false);
    } catch {
      Alert.alert('Could not save timing', 'Please try again.');
    } finally {
      busy(false);
    }
  }
  return (
    <View style={s.card}>
      <TouchableOpacity
        accessibilityRole="button"
        style={s.row}
        onPress={() => {
          set(config);
          show(true);
        }}
      >
        <Icon name="timer" />
        <View style={s.copy}>
          <Text style={s.label}>Sending schedule</Text>
          <Text style={s.note}>{summary(config)}</Text>
        </View>
        <Icon name="right" />
      </TouchableOpacity>
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => {
          if (!saving) show(false);
        }}
      >
        <SafeAreaView style={s.page}>
          <View style={s.row}>
            <Text style={s.title}>Sending schedule</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close without saving"
              style={s.step}
              disabled={saving}
              onPress={() => show(false)}
            >
              <Icon name="close" />
            </TouchableOpacity>
          </View>
          <ScrollView>
            <Setting
              label="Texts per batch"
              value={draft.batchSize}
              max={10}
              change={batchSize => set({ ...draft, batchSize })}
            />
            <Setting
              slider
              label="Delay between texts"
              value={draft.messageDelay / 1000}
              max={10}
              change={n => set({ ...draft, messageDelay: n * 1000 })}
            />
            <Setting
              slider
              label="Pause between batches"
              value={draft.batchPause / 1000}
              max={30}
              change={n => set({ ...draft, batchPause: n * 1000 })}
            />
            <View style={s.preview}>
              <Text style={s.label}>{summary(draft)}</Text>
              <Text style={s.note}>
                {count} selected · {preview(draft, count)} total wait
              </Text>
              <Text style={s.note}>
                The batch pause replaces the usual delay. Sending and retries
                take extra time.
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              style={s.step}
              disabled={saving}
              onPress={() => set(defaults)}
            >
              <Text style={s.reset}>Restore defaults</Text>
            </TouchableOpacity>
          </ScrollView>
          <TouchableOpacity
            style={s.save}
            accessibilityRole="button"
            disabled={saving}
            onPress={apply}
          >
            <Text style={s.saveText}>{saving ? 'Saving…' : 'Save timing'}</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  copy: { flex: 1, marginHorizontal: 10 },
  title: { flex: 1, fontSize: 21, color: '#152E38', fontWeight: '700' },
  label: { fontSize: 16, color: '#152E38', fontWeight: '600' },
  note: { marginTop: 4, color: '#506371', fontSize: 14 },
  page: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 32,
    backgroundColor: 'white',
  },
  step: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: { fontSize: 26, color: '#006961' },
  number: {
    fontSize: 17,
    fontWeight: '600',
    color: '#152E38',
    minWidth: 38,
    textAlign: 'center',
  },
  track: { height: 48, justifyContent: 'center', paddingHorizontal: 10 },
  line: { height: 6, borderRadius: 3, backgroundColor: '#D7E6E6' },
  fill: { height: 6, borderRadius: 3, backgroundColor: '#006961' },
  thumb: {
    position: 'absolute',
    top: -7,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#006961',
  },
  preview: {
    marginVertical: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#DCF5EE',
  },
  reset: { fontWeight: '600', color: '#006961', fontSize: 16 },
  save: {
    marginTop: 10,
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: '#006961',
  },
  saveText: { color: 'white', fontSize: 16, fontWeight: '700' },
});
