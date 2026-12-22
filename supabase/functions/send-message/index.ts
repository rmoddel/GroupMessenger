import { supabase } from '../_shared/supabase.ts';
import { corsHeaders, jsonResponse } from '../_shared/http.ts';
import { normalizePhoneNumber } from '../_shared/twilio.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const payload = await req.json();
    const workspaceCode = payload?.workspace?.workspaceCode?.trim();
    const accountSid = payload?.workspace?.accountSid?.trim();
    const apiKeySid = payload?.workspace?.apiKeySid?.trim();
    const apiKeySecret = payload?.workspace?.apiKeySecret?.trim();
    const messagingServiceSid = payload?.workspace?.messagingServiceSid?.trim() || '';
    const fromNumber = payload?.workspace?.fromNumber?.trim() || '';
    const workspaceName = payload?.workspace?.workspaceName?.trim() || workspaceCode;
    const recipients = Array.isArray(payload?.recipients) ? payload.recipients : [];
    const body = payload?.body?.trim();
    const groupName = payload?.groupName?.trim() || '';
    const deviceId = payload?.deviceId?.trim() || '';

    if (!workspaceCode || !accountSid || !apiKeySid || !apiKeySecret || !body) {
      return jsonResponse({ error: 'Missing required workspace or message fields' }, 400);
    }

    if (!messagingServiceSid && !fromNumber) {
      return jsonResponse({ error: 'Messaging Service SID or from number is required' }, 400);
    }

    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .upsert({
        workspace_code: workspaceCode,
        name: workspaceName || workspaceCode,
        twilio_account_sid: accountSid,
        twilio_api_key_sid: apiKeySid,
        twilio_api_key_secret: apiKeySecret,
        messaging_service_sid: messagingServiceSid,
        from_number: fromNumber,
      }, {
        onConflict: 'workspace_code',
      })
      .select()
      .single();

    if (workspaceError || !workspace) {
      throw workspaceError || new Error('Failed to upsert workspace');
    }

    const { data: outboundMessage, error: messageError } = await supabase
      .from('outbound_messages')
      .insert({
        workspace_id: workspace.id,
        client_message_id: crypto.randomUUID(),
        group_name: groupName,
        body,
        send_mode: 'twilio',
        created_by_device_id: deviceId,
      })
      .select()
      .single();

    if (messageError || !outboundMessage) {
      throw messageError || new Error('Failed to create outbound message');
    }

    const results = [];
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      const phoneNumber = normalizePhoneNumber(recipient?.phoneNumber || '');
      const contactName = recipient?.name?.trim() || '';

      if (!phoneNumber) {
        failed++;
        results.push({
          phoneNumber,
          name: contactName,
          status: 'failed',
          errorMessage: 'Missing phone number',
        });
        continue;
      }

      const { data: existingState } = await supabase
        .from('subscription_states')
        .select('state')
        .eq('workspace_id', workspace.id)
        .eq('phone_number', phoneNumber)
        .maybeSingle();

      const { data: outboundRecipient, error: recipientInsertError } = await supabase
        .from('outbound_recipients')
        .insert({
          outbound_message_id: outboundMessage.id,
          phone_number: phoneNumber,
          contact_name: contactName,
          status: existingState?.state === 'opted_out' ? 'blocked' : 'queued',
        })
        .select()
        .single();

      if (recipientInsertError || !outboundRecipient) {
        failed++;
        results.push({
          phoneNumber,
          name: contactName,
          status: 'failed',
          errorMessage: 'Failed to create recipient record',
        });
        continue;
      }

      if (existingState?.state === 'opted_out') {
        failed++;
        await supabase
          .from('outbound_recipients')
          .update({
            error_message: 'Recipient is opted out',
            last_status_at: new Date().toISOString(),
          })
          .eq('id', outboundRecipient.id);
        results.push({
          phoneNumber,
          name: contactName,
          status: 'blocked',
          errorMessage: 'Recipient is opted out',
        });
        continue;
      }

      const form = new URLSearchParams();
      form.set('To', phoneNumber);
      form.set('Body', body);

      if (messagingServiceSid) {
        form.set('MessagingServiceSid', messagingServiceSid);
      } else {
        form.set('From', fromNumber);
      }

      const callbackUrl = new URL(`${Deno.env.get('SUPABASE_URL')}/functions/v1/twilio-status-webhook`);
      callbackUrl.searchParams.set('workspaceCode', workspaceCode);
      callbackUrl.searchParams.set('outboundRecipientId', outboundRecipient.id);
      form.set('StatusCallback', callbackUrl.toString());

      const twilioResponse = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${btoa(`${apiKeySid}:${apiKeySecret}`)}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );

      const twilioBody = await twilioResponse.json();

      if (!twilioResponse.ok) {
        failed++;
        await supabase
          .from('outbound_recipients')
          .update({
            status: 'failed',
            error_code: String(twilioBody?.code || ''),
            error_message: twilioBody?.message || 'Twilio request failed',
            last_status_at: new Date().toISOString(),
          })
          .eq('id', outboundRecipient.id);
        results.push({
          phoneNumber,
          name: contactName,
          status: 'failed',
          errorMessage: twilioBody?.message || 'Twilio request failed',
        });
        continue;
      }

      sent++;
      await supabase
        .from('outbound_recipients')
        .update({
          twilio_message_sid: twilioBody.sid,
          status: twilioBody.status || 'queued',
          last_status_at: new Date().toISOString(),
        })
        .eq('id', outboundRecipient.id);

      results.push({
        phoneNumber,
        name: contactName,
        status: twilioBody.status || 'queued',
        twilioMessageSid: twilioBody.sid,
      });
    }

    return jsonResponse({
      messageId: outboundMessage.id,
      sent,
      failed,
      results,
    });
  } catch (error) {
    return jsonResponse({
      error: error instanceof Error ? error.message : 'Unexpected error',
    }, 500);
  }
});
