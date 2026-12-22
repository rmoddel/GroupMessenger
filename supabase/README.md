# Supabase Backend

This scaffold supports the Twilio send path without removing the existing Android phone-SMS flow.

## Functions
- `send-message`
- `twilio-status-webhook`
- `twilio-inbound-webhook`
- `workspace-activity`

## Required Secrets
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

## Deploy Notes
1. Create a Supabase project.
2. Apply the SQL migration in `migrations/20260603_twilio_v1.sql`.
3. Deploy the edge functions in `functions/`.
4. In Twilio, configure your Messaging Service or number webhooks:
   - Status callback:
     `https://YOUR_PROJECT.supabase.co/functions/v1/twilio-status-webhook`
   - Inbound message webhook:
     `https://YOUR_PROJECT.supabase.co/functions/v1/twilio-inbound-webhook?workspaceCode=YOUR_WORKSPACE_CODE`

## Current Security Posture
- Prototype-grade.
- The mobile client can submit workspace config in the outbound request.
- Long term, move credential management behind authenticated workspaces and server-managed secrets.
