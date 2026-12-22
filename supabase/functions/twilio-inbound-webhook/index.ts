import { supabase } from '../_shared/supabase.ts';
import { corsHeaders, noContentResponse } from '../_shared/http.ts';
import { detectCommand, normalizePhoneNumber } from '../_shared/twilio.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const workspaceCode = url.searchParams.get('workspaceCode');
  if (!workspaceCode) {
    return new Response('workspaceCode is required', { status: 400, headers: corsHeaders });
  }

  const { data: workspace } = await supabase
    .from('workspaces')
    .select('id')
    .eq('workspace_code', workspaceCode)
    .maybeSingle();

  if (!workspace) {
    return new Response('workspace not found', { status: 404, headers: corsHeaders });
  }

  const form = await req.formData();
  const fromNumber = normalizePhoneNumber(String(form.get('From') || ''));
  const toNumber = normalizePhoneNumber(String(form.get('To') || ''));
  const body = String(form.get('Body') || '');
  const normalizedBody = body.trim().toUpperCase();
  const commandType = detectCommand(body);

  await supabase.from('inbound_replies').insert({
    workspace_id: workspace.id,
    from_number: fromNumber,
    to_number: toNumber,
    body,
    normalized_body: normalizedBody,
    twilio_message_sid: String(form.get('MessageSid') || ''),
    command_type: commandType,
  });

  if (commandType === 'STOP' || commandType === 'REMOVE') {
    await supabase.from('subscription_states').upsert({
      workspace_id: workspace.id,
      phone_number: fromNumber,
      state: 'opted_out',
      source: `command:${commandType.toLowerCase()}`,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'workspace_id,phone_number',
    });
  }

  if (commandType === 'START' || commandType === 'JOIN') {
    await supabase.from('subscription_states').upsert({
      workspace_id: workspace.id,
      phone_number: fromNumber,
      state: 'active',
      source: `command:${commandType.toLowerCase()}`,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'workspace_id,phone_number',
    });
  }

  return noContentResponse();
});
