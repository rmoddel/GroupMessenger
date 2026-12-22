import { supabase } from '../_shared/supabase.ts';
import { corsHeaders, noContentResponse } from '../_shared/http.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const outboundRecipientId = url.searchParams.get('outboundRecipientId');
  const form = await req.formData();

  if (outboundRecipientId) {
    await supabase
      .from('outbound_recipients')
      .update({
        twilio_message_sid: String(form.get('MessageSid') || ''),
        status: String(form.get('MessageStatus') || 'unknown'),
        error_code: String(form.get('ErrorCode') || ''),
        error_message: String(form.get('ErrorMessage') || ''),
        last_status_at: new Date().toISOString(),
      })
      .eq('id', outboundRecipientId);
  }

  return noContentResponse();
});
