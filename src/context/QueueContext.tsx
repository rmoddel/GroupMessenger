import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { NativeEventEmitter, NativeModules } from 'react-native';
import { QueueState } from '../types';
import { getQueueState, cancelQueue, resumeQueue, dismissInterrupted } from '../services/queue';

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
    const completeSub = emitter.addListener('QueueComplete', (event: QueueState) => {
      setState(event);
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
