import { SearchField } from '../components/Controls';
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Group } from '../types';
import { Receipt, remaining } from '../services/recovery';
import { ContactItem } from './ContactItem';

type Props = {
  group: Group;
  chosen: Set<string>;
  change: (next: Set<string>) => void;
  receipt: Receipt | null;
};
export function Recipients({ group, chosen, change, receipt }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [only, setOnly] = useState(false);
  const close = () => {
    setOpen(false);
    setOnly(false);
    setSearch('');
  };
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    change(next);
  };
  const count = chosen.size + ' of ' + group.contacts.length;
  return (
    <View style={s.panel}>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={s.row}
      >
        <View style={s.grow}>
          <Text style={s.name}>{group.name}</Text>
          <Text style={s.note}>{count} selected</Text>
        </View>
        <Text style={s.action}>Choose recipients</Text>
      </TouchableOpacity>
      {receipt && (
        <Text style={s.note}>
          Previous send · {remaining(group.contacts, receipt).size} failed or
          pending. Check unconfirmed texts before resending.
        </Text>
      )}
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <SafeAreaView style={s.page}>
          <View style={s.row}>
            <Text style={s.name}>{count} selected</Text>
            <TouchableOpacity accessibilityRole="button" onPress={close}>
              <Text style={s.action}>Done</Text>
            </TouchableOpacity>
          </View>
          <SearchField
            value={search}
            change={setSearch}
            label="Find by name or number"
          />
          <View style={s.tabs}>
            {['All', 'Selected'].map((label, i) => (
              <TouchableOpacity
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: only === !!i }}
                style={[s.tab, only === !!i && s.active]}
                onPress={() => setOnly(!!i)}
              >
                <Text style={s.name}>
                  {label} · {i ? chosen.size : group.contacts.length}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={s.tools}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => change(remaining(group.contacts, null))}
            >
              <Text style={s.action}>Select all</Text>
            </TouchableOpacity>
            {receipt && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => change(remaining(group.contacts, receipt))}
              >
                <Text style={s.action}>Remaining</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => change(new Set())}
            >
              <Text style={s.action}>Clear</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={group.contacts.filter(
              c =>
                (!only || chosen.has(c.id)) &&
                (c.name + ' ' + c.phoneNumber)
                  .toLowerCase()
                  .includes(search.trim().toLowerCase()),
            )}
            keyExtractor={c => c.id}
            ListEmptyComponent={
              <Text style={s.note}>
                {only && !chosen.size
                  ? 'No recipients selected. Tap All to choose.'
                  : 'No matches'}
              </Text>
            }
            renderItem={({ item }) => (
              <ContactItem
                contact={item}
                status={receipt?.[item.id]}
                selected={chosen.has(item.id)}
                onPress={() => toggle(item.id)}
                showCheckbox
              />
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
const s = StyleSheet.create({
  panel: {
    backgroundColor: '#DCF5EE',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
  },
  page: {
    flex: 1,
    paddingBottom: 20,
    backgroundColor: 'white',
    paddingHorizontal: 16,
  },
  grow: { flex: 1, marginRight: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  tools: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  name: { fontSize: 16, fontWeight: '600', color: '#152E38' },
  note: { color: '#405767', fontSize: 14, paddingVertical: 3 },
  action: {
    fontSize: 15,
    color: '#006961',
    fontWeight: '600',
    paddingVertical: 15,
    minHeight: 48,
    minWidth: 48,
    textAlign: 'center',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#EDF3F5',
    padding: 3,
    borderRadius: 16,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  active: { backgroundColor: '#C1EBDD' },
});
