import AsyncStorage from '@react-native-async-storage/async-storage';

export interface BatchConfig {
  batchSize: number;
  messageDelay: number;
  batchPause: number;
}

export const defaults: BatchConfig = {
  batchSize: 5,
  messageDelay: 2000,
  batchPause: 3000,
};
const key = '@app_settings';
async function settings() {
  const raw = await AsyncStorage.getItem(key);
  return raw ? JSON.parse(raw) : {};
}
export async function loadTiming(): Promise<BatchConfig> {
  const c = (await settings()).batchConfig;
  if (
    !c ||
    !Number.isInteger(c.batchSize) ||
    c.batchSize < 1 ||
    c.batchSize > 10 ||
    !Number.isInteger(c.messageDelay / 1000) ||
    c.messageDelay < 1000 ||
    c.messageDelay > 10000 ||
    !Number.isInteger(c.batchPause / 1000) ||
    c.batchPause < 1000 ||
    c.batchPause > 30000
  )
    return defaults;
  return c;
}
export async function saveTiming(batchConfig: BatchConfig) {
  await AsyncStorage.setItem(
    key,
    JSON.stringify({ ...(await settings()), batchConfig }),
  );
}
export function nextWait(c: BatchConfig, completed: number) {
  return completed % c.batchSize === 0 ? c.batchPause : c.messageDelay;
}
export function preview(c: BatchConfig, count: number) {
  const gaps = Math.max(0, count - 1);
  const pauses = Math.floor(gaps / c.batchSize);
  const seconds =
    ((gaps - pauses) * c.messageDelay + pauses * c.batchPause) / 1000;
  return seconds >= 60
    ? Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's'
    : seconds + 's';
}
export function summary(c: BatchConfig) {
  return c.batchSize === 1
    ? '1 text per batch · ' + c.batchPause / 1000 + 's pause'
    : c.batchSize +
        ' texts · ' +
        c.messageDelay / 1000 +
        's apart · ' +
        c.batchPause / 1000 +
        's batch pause';
}
