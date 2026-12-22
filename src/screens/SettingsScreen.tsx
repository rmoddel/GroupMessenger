import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppSettings, RootStackParamList, TwilioWorkspaceConfig } from '../types';
import {
  deleteTwilioWorkspace,
  getAppSettings,
  getTwilioWorkspaces,
  updateBatchConfig,
  updateTwilioEnabled,
  updatePreferredWorkspaceCode,
} from '../services/settings';
import {
  exportContactsCsv,
  pickAndReadCsvFile,
  parseImportCsv,
  importContacts,
} from '../services/export';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Settings'>;

const DEFAULT_BATCH_SIZE = 5;
const DEFAULT_MESSAGE_DELAY = 3000;
const DEFAULT_BATCH_PAUSE = 10000;

export function SettingsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [workspaces, setWorkspaces] = useState<TwilioWorkspaceConfig[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  // Local state for sliders
  const [batchSize, setBatchSize] = useState(DEFAULT_BATCH_SIZE);
  const [messageDelay, setMessageDelay] = useState(DEFAULT_MESSAGE_DELAY);
  const [batchPause, setBatchPause] = useState(DEFAULT_BATCH_PAUSE);

  const load = useCallback(async () => {
    const [nextSettings, nextWorkspaces] = await Promise.all([
      getAppSettings(),
      getTwilioWorkspaces(),
    ]);
    setSettings(nextSettings);
    setWorkspaces(nextWorkspaces);

    // Initialize slider values from settings
    setBatchSize(nextSettings.batchSize ?? DEFAULT_BATCH_SIZE);
    setMessageDelay(nextSettings.messageDelay ?? DEFAULT_MESSAGE_DELAY);
    setBatchPause(nextSettings.batchPause ?? DEFAULT_BATCH_PAUSE);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleBatchSizeChange = async (delta: number) => {
    const newSize = Math.min(10, Math.max(1, batchSize + delta));
    setBatchSize(newSize);
    const updated = await updateBatchConfig({ batchSize: newSize });
    setSettings(updated);
  };

  const handleMessageDelayComplete = async (value: number) => {
    const ms = Math.round(value) * 1000;
    setMessageDelay(ms);
    const updated = await updateBatchConfig({ messageDelay: ms });
    setSettings(updated);
  };

  const handleBatchPauseComplete = async (value: number) => {
    const ms = Math.round(value) * 1000;
    setBatchPause(ms);
    const updated = await updateBatchConfig({ batchPause: ms });
    setSettings(updated);
  };

  const handleTwilioToggle = async (enabled: boolean) => {
    const updated = await updateTwilioEnabled(enabled);
    setSettings(updated);
  };

  const setPreferredWorkspace = async (workspaceCode: string) => {
    const next = await updatePreferredWorkspaceCode(workspaceCode);
    setSettings(next);
  };

  const removeWorkspace = async (workspaceCode: string) => {
    await deleteTwilioWorkspace(workspaceCode);
    await load();
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportContactsCsv();
    } catch (err: any) {
      if (!err?.message?.includes('canceled')) {
        Alert.alert('Export Failed', err?.message || 'Failed to export contacts');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const content = await pickAndReadCsvFile();
      if (!content) {
        setImporting(false);
        return;
      }

      const contacts = parseImportCsv(content);
      if (contacts.length === 0) {
        Alert.alert('No Contacts Found', 'The CSV file did not contain any valid contacts.');
        setImporting(false);
        return;
      }

      const group = await importContacts(contacts);
      Alert.alert(
        'Import Complete',
        `Imported ${contacts.length} contacts into "${group.name}"`
      );
    } catch (err: any) {
      if (!err?.message?.includes('canceled')) {
        Alert.alert('Import Failed', err?.message || 'Failed to import contacts');
      }
    } finally {
      setImporting(false);
    }
  };

  const twilioEnabled = settings?.twilioEnabled ?? false;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Delivery Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Delivery Settings</Text>
        <Text style={styles.sectionText}>
          Configure batching to avoid carrier throttling
        </Text>

        {/* Batch Size */}
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Batch size</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepperButton}
              onPress={() => handleBatchSizeChange(-1)}
              disabled={batchSize <= 1}
            >
              <Text style={styles.stepperButtonText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepperValue}>{batchSize}</Text>
            <TouchableOpacity
              style={styles.stepperButton}
              onPress={() => handleBatchSizeChange(1)}
              disabled={batchSize >= 10}
            >
              <Text style={styles.stepperButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Message Delay */}
        <View style={styles.sliderRow}>
          <View style={styles.sliderHeader}>
            <Text style={styles.settingLabel}>Message delay</Text>
            <Text style={styles.sliderValue}>{Math.round(messageDelay / 1000)}s</Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={1}
            maximumValue={10}
            step={1}
            value={messageDelay / 1000}
            onSlidingComplete={handleMessageDelayComplete}
            minimumTrackTintColor="#2196F3"
            maximumTrackTintColor="#ddd"
            thumbTintColor="#2196F3"
          />
        </View>

        {/* Batch Pause */}
        <View style={styles.sliderRow}>
          <View style={styles.sliderHeader}>
            <Text style={styles.settingLabel}>Batch pause</Text>
            <Text style={styles.sliderValue}>{Math.round(batchPause / 1000)}s</Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={1}
            maximumValue={30}
            step={1}
            value={batchPause / 1000}
            onSlidingComplete={handleBatchPauseComplete}
            minimumTrackTintColor="#2196F3"
            maximumTrackTintColor="#ddd"
            thumbTintColor="#2196F3"
          />
        </View>

        {/* Preview */}
        <View style={styles.previewBox}>
          <Text style={styles.previewText}>
            {batchSize} messages, then {Math.round(batchPause / 1000)}s pause, repeat
          </Text>
        </View>
      </View>

      {/* Data */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data</Text>
        <Text style={styles.sectionText}>
          Export contacts to share or backup, import from CSV
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleExport}
          disabled={exporting}
        >
          {exporting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>Export Contacts</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButtonLarge}
          onPress={handleImport}
          disabled={importing}
        >
          {importing ? (
            <ActivityIndicator color="#2196F3" />
          ) : (
            <Text style={styles.secondaryButtonLargeText}>Import Contacts</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Advanced - Twilio */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Advanced</Text>

        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <Text style={styles.settingLabel}>Enable Twilio</Text>
            <Text style={styles.toggleHint}>Send via Twilio instead of phone SMS</Text>
          </View>
          <Switch
            value={twilioEnabled}
            onValueChange={handleTwilioToggle}
            trackColor={{ false: '#ddd', true: '#2196F3' }}
            thumbColor="#fff"
          />
        </View>

        {twilioEnabled && (
          <>
            <View style={styles.divider} />

            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderCopy}>
                <Text style={styles.subsectionTitle}>Twilio Workspaces</Text>
                <Text style={styles.sectionText}>
                  Configure your Twilio backend credentials
                </Text>
              </View>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => navigation.navigate('TwilioConfig')}
              >
                <Text style={styles.addButtonText}>Add</Text>
              </TouchableOpacity>
            </View>

            {workspaces.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Twilio workspace saved</Text>
                <Text style={styles.emptyText}>
                  Add your backend URL and Twilio credentials to unlock the Twilio send path.
                </Text>
              </View>
            ) : (
              workspaces.map(workspace => {
                const isPreferred =
                  workspace.workspaceCode === settings?.preferredTwilioWorkspaceCode;

                return (
                  <View key={workspace.workspaceCode} style={styles.workspaceCard}>
                    <View style={styles.workspaceHeader}>
                      <View style={styles.workspaceCopy}>
                        <Text style={styles.workspaceName}>
                          {workspace.workspaceName || workspace.workspaceCode}
                        </Text>
                        <Text style={styles.workspaceMeta}>{workspace.workspaceCode}</Text>
                        <Text style={styles.workspaceMeta}>{workspace.backendUrl}</Text>
                      </View>
                      {isPreferred && (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.workspaceHint}>
                      {workspace.messagingServiceSid
                        ? `Messaging Service: ${workspace.messagingServiceSid}`
                        : `From Number: ${workspace.fromNumber || 'Not set'}`}
                    </Text>

                    <View style={styles.workspaceActions}>
                      <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={() => setPreferredWorkspace(workspace.workspaceCode)}
                      >
                        <Text style={styles.secondaryButtonText}>Use Default</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={() => navigation.navigate('TwilioConfig', {
                          workspaceCode: workspace.workspaceCode,
                        })}
                      >
                        <Text style={styles.secondaryButtonText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.dangerButton}
                        onPress={() => removeWorkspace(workspace.workspaceCode)}
                      >
                        <Text style={styles.dangerButtonText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </View>

      {/* Activity */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Message Activity</Text>
        <Text style={styles.sectionText}>
          Review Twilio delivery status, inbound replies, and command activity.
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.navigate('Activity')}
        >
          <Text style={styles.primaryButtonText}>Open Activity</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f5f7',
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  sectionHeaderCopy: {
    flex: 1,
    paddingRight: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1d2433',
    marginBottom: 8,
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1d2433',
    marginBottom: 6,
  },
  sectionText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#5b6577',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 4,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  stepperButtonText: {
    fontSize: 20,
    fontWeight: '500',
    color: '#333',
  },
  stepperValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginHorizontal: 16,
    minWidth: 24,
    textAlign: 'center',
  },
  sliderRow: {
    marginTop: 20,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sliderValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2196F3',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  previewBox: {
    backgroundColor: '#e3f2fd',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
  },
  previewText: {
    fontSize: 14,
    color: '#1565c0',
    textAlign: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  toggleLabel: {
    flex: 1,
  },
  toggleHint: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 16,
  },
  addButton: {
    backgroundColor: '#d56f3e',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e3e7ef',
    borderStyle: 'dashed',
    padding: 16,
    marginTop: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1d2433',
    marginBottom: 6,
  },
  emptyText: {
    color: '#5b6577',
    lineHeight: 21,
  },
  workspaceCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e7ebf2',
    padding: 16,
    marginTop: 16,
  },
  workspaceHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  workspaceCopy: {
    flex: 1,
    paddingRight: 12,
  },
  workspaceName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1d2433',
  },
  workspaceMeta: {
    color: '#697386',
    marginTop: 4,
  },
  workspaceHint: {
    marginTop: 12,
    color: '#4c5566',
  },
  workspaceActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 16,
  },
  defaultBadge: {
    backgroundColor: '#ebf4ff',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  defaultBadgeText: {
    color: '#153e75',
    fontSize: 12,
    fontWeight: '700',
  },
  secondaryButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#c7cedb',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 10,
    marginBottom: 10,
  },
  secondaryButtonText: {
    color: '#344054',
    fontWeight: '600',
  },
  secondaryButtonLarge: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2196F3',
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonLargeText: {
    color: '#2196F3',
    fontWeight: '600',
    fontSize: 16,
  },
  dangerButton: {
    borderRadius: 10,
    backgroundColor: '#fdeaea',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  dangerButtonText: {
    color: '#b42318',
    fontWeight: '700',
  },
  primaryButton: {
    marginTop: 16,
    backgroundColor: '#2196F3',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  bottomPadding: {
    height: 32,
  },
});
