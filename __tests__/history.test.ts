import { saveMessageRecord, getHistoryForGroup } from '../src/services/history';

describe('history', () => {
  it('saves and retrieves message records for a group', async () => {
    const record = await saveMessageRecord({
      groupId: 'group-1',
      groupName: 'Family',
      body: 'Hello everyone',
      sentAt: Date.now(),
      recipientCount: 5,
      successCount: 4,
      failedCount: 1,
    });

    expect(record.id).toBeDefined();

    const history = await getHistoryForGroup('group-1');
    expect(history).toHaveLength(1);
    expect(history[0].body).toBe('Hello everyone');
  });
});
