export function normalizePhoneNumber(value: string) {
  return value.replace(/[^\d+]/g, '');
}

export function detectCommand(body: string) {
  const normalized = body.trim().toUpperCase();

  if (normalized === 'STOP') return 'STOP';
  if (normalized === 'START') return 'START';
  if (normalized === 'JOIN') return 'JOIN';
  if (normalized === 'REMOVE') return 'REMOVE';
  if (normalized === 'HELP') return 'HELP';

  return null;
}
