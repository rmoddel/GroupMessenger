import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { NativeEventEmitter, NativeModules } from 'react-native';
import { QueueState } from '../types';
import { getQueueState, cancelQueue, resumeQueue, dismissInterrupted } from '../services/queue';
import { saveMessageRecord } from '../services/history';

interface QueueContextValue {
  state: QueueState | null;
  cancel: () => Promise<void>;
  resume: () => Promise<void>;
  dismiss: () => Promise<void>;
}

const QueueContext = createContext<QueueContextValue | null>(null);

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<QueueState | null>(null);

  useEffect(() => {
    // Load initial state
    getQueueState().then(setState);

    // Subscribe to native events
    const emitter = new NativeEventEmitter(NativeModules.SmsQueueModule);
    const progressSub = emitter.addListener('QueueProgress', (event: QueueState) => {
      setState(event);
    });
    const completeSub = emitter.addListener('QueueComplete', async (event: QueueState) => {
      setState(event);
      // Save message history when queue completes
      if (event && !event.isInterrupted) {
        try {
          await saveMessageRecord({
            groupId: event.groupId,
            groupName: event.groupName,
            body: event.message,
            sentAt: Date.now(),
            recipientCount: event.items?.length || 0,
            successCount: event.successCount,
            failedCount: event.failedCount,
          });
        } catch (err) {
          console.error('Failed to save message history:', err);
        }
      }
    });

    return () => {
      progressSub.remove();
      completeSub.remove();
    };
  }, []);

  const cancel = useCallback(async () => {
    await cancelQueue();
  }, []);

  const resume = useCallback(async () => {
    await resumeQueue();
  }, []);

  const dismiss = useCallback(async () => {
    await dismissInterrupted();
    setState(null);
  }, []);

  return (
    <QueueContext.Provider value={{ state, cancel, resume, dismiss }}>
      {children}
    </QueueContext.Provider>
  );
}

export function useQueue() {
  const ctx = useContext(QueueContext);
  if (!ctx) throw new Error('useQueue must be used within QueueProvider');
  return ctx;
}
