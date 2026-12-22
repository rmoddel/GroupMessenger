import { supabase } from '../_shared/supabase.ts';
import { corsHeaders, jsonResponse } from '../_shared/http.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const workspaceCode = url.searchParams.get('workspaceCode');

  if (!workspaceCode) {
    return jsonResponse({ error: 'workspaceCode is required' }, 400);
  }

  const { data: workspace } = await supabase
    .from('workspaces')
    .select('id')
    .eq('workspace_code', workspaceCode)
    .maybeSingle();

  if (!workspace) {
    return jsonResponse({ activity: [] });
  }

  const [outboundResponse, inboundResponse] = await Promise.all([
    supabase
      .from('outbound_recipients')
      .select(`
        id,
        phone_number,
        contact_name,
        status,
        created_at,
        outbound_messages!inner(group_name, body, workspace_id)
      `)
      .eq('outbound_messages.workspace_id', workspace.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('inbound_replies')
      .select('id, from_number, body, command_type, received_at')
      .eq('workspace_id', workspace.id)
      .order('received_at', { ascending: false })
      .limit(50),
  ]);

  const outboundActivity = (outboundResponse.data || []).map((item: any) => ({
    id: item.id,
    direction: 'outbound',
    phoneNumber: item.phone_number,
    contactName: item.contact_name,
    body: item.outbound_messages?.body || '',
    status: item.status,
    createdAt: item.created_at,
    groupName: item.outbound_messages?.group_name || '',
    commandType: null,
  }));

  const inboundActivity = (inboundResponse.data || []).map((item: any) => ({
    id: item.id,
    direction: 'inbound',
    phoneNumber: item.from_number,
    body: item.body,
    status: item.command_type ? 'command' : 'received',
    createdAt: item.received_at,
    commandType: item.command_type,
  }));

  const activity = [...outboundActivity, ...inboundActivity]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 100);

  return jsonResponse({ activity });
});
