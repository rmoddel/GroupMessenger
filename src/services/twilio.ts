import {
  MessageActivity,
  TwilioSendPayload,
  TwilioSendResponse,
  TwilioWorkspaceConfig,
} from '../types';

function getFunctionsBaseUrl(config: TwilioWorkspaceConfig): string {
  const trimmed = config.backendUrl.trim().replace(/\/+$/, '');
  return trimmed.endsWith('/functions/v1') ? trimmed : `${trimmed}/functions/v1`;
}

function getHeaders() {
  return {
    'Content-Type': 'application/json',
  };
}

function buildErrorMessage(status: number, body: string): string {
  if (!body) {
    return `Request failed with status ${status}`;
  }

  try {
    const parsed = JSON.parse(body);
    return parsed.error || parsed.message || `Request failed with status ${status}`;
  } catch {
    return body;
  }
}

export async function sendBulkTwilioMessages(
  payload: TwilioSendPayload,
  cancelToken: { cancelled: boolean }
): Promise<TwilioSendResponse> {
  if (cancelToken.cancelled) {
    throw new Error('Sending cancelled');
  }

  const response = await fetch(`${getFunctionsBaseUrl(payload.workspace)}/send-message`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  const raw = await response.text();
  if (!response.ok) {
    throw new Error(buildErrorMessage(response.status, raw));
  }

  const parsed = JSON.parse(raw) as TwilioSendResponse;
  return {
    messageId: parsed.messageId || '',
    sent: parsed.sent || 0,
    failed: parsed.failed || 0,
    results: Array.isArray(parsed.results) ? parsed.results : [],
  };
}

export async function fetchWorkspaceActivity(
  config: TwilioWorkspaceConfig
): Promise<MessageActivity[]> {
  const query = new URLSearchParams({ workspaceCode: config.workspaceCode });
  const response = await fetch(
    `${getFunctionsBaseUrl(config)}/workspace-activity?${query.toString()}`,
    {
      method: 'GET',
      headers: getHeaders(),
    }
  );

  const raw = await response.text();
  if (!response.ok) {
    throw new Error(buildErrorMessage(response.status, raw));
  }

  const parsed = JSON.parse(raw) as { activity?: MessageActivity[] };
  return Array.isArray(parsed.activity) ? parsed.activity : [];
}
