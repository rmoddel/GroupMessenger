import { getAppSettings } from '../src/services/settings';

describe('settings', () => {
  it('returns default batch config values for new settings', async () => {
    const settings = await getAppSettings();
    expect(settings.batchSize).toBe(5);
    expect(settings.messageDelay).toBe(2000);
    expect(settings.batchPause).toBe(3000);
    expect(settings.twilioEnabled).toBe(false);
  });
});
