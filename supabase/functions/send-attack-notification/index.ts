// Supabase Edge Function: send-attack-notification
// Triggered on new row insertion in harbor_events (or via Database Webhook)
// Sends FCM push notification to defender if they are offline (inactive) and past cooldown.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const FIREBASE_SERVER_KEY_OR_OAUTH = Deno.env.get('FIREBASE_SERVER_KEY') ?? '';

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

serve(async (req) => {
  try {
    const payload = await req.json();
    const event = payload.record || payload;

    // Only process attack events
    const attackTypes = ['ATTACK', 'HARBOR_ATTACK', 'BOMBING', 'RAID'];
    if (!attackTypes.includes(event.type)) {
      return new Response(JSON.stringify({ status: 'ignored', reason: 'Not an attack event' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const targetId = event.target_id; // Defender user ID
    const attackerName = event.data?.attackerName || event.attacker_name || 'قبطان مجهول';

    if (!targetId) {
      return new Response(JSON.stringify({ status: 'error', reason: 'Missing target_id' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 1. Fetch defender user record from Supabase
    const { data: defender, error: fetchErr } = await supabaseAdmin
      .from('users')
      .select('id, name, fcm_token, last_active_at, last_notification_sent_at')
      .eq('id', targetId)
      .maybeSingle();

    if (fetchErr || !defender || !defender.fcm_token) {
      return new Response(JSON.stringify({ status: 'skipped', reason: 'Defender not found or no FCM token' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. Check if player is currently active in-app (e.g. active within last 2 minutes)
    const now = new Date();
    const lastActive = defender.last_active_at ? new Date(defender.last_active_at) : new Date(0);
    const diffMinutesActive = (now.getTime() - lastActive.getTime()) / 1000 / 60;

    if (diffMinutesActive < 2.5) {
      // Player is active in-app, in-app banner will handle it. Skip external push.
      return new Response(JSON.stringify({ status: 'skipped', reason: 'Player is active in-app' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 3. Check anti-spam / cooldown (e.g. at least 3 minutes since last notification)
    const lastNotif = defender.last_notification_sent_at ? new Date(defender.last_notification_sent_at) : new Date(0);
    const diffMinutesNotif = (now.getTime() - lastNotif.getTime()) / 1000 / 60;

    if (diffMinutesNotif < 3.0) {
      return new Response(JSON.stringify({ status: 'skipped', reason: 'Cooldown active for defender' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 4. Send FCM Push Notification via FCM HTTP v1 API
    const messageTitle = "⚠️ هجوم بحري خطير!";
    const messageBody = `القبطان ${attackerName} يهاجم سفينتك الآن في ملوك الأعماق!`;

    // Call FCM HTTP v1 endpoint
    const fcmRes = await fetch(`https://fcm.googleapis.com/v1/projects/kingofdeep/messages:send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${FIREBASE_SERVER_KEY_OR_OAUTH}`
      },
      body: JSON.stringify({
        message: {
          token: defender.fcm_token,
          notification: {
            title: messageTitle,
            body: messageBody
          },
          data: {
            eventId: event.id || '',
            type: event.type,
            attackerName: attackerName
          }
        }
      })
    });

    if (!fcmRes.ok) {
      const errText = await fcmRes.text();
      console.error('[FCM Edge Function Error]:', errText);
      return new Response(JSON.stringify({ status: 'error', fcmError: errText }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 5. Update last_notification_sent_at to enforce cooldown
    await supabaseAdmin
      .from('users')
      .update({ last_notification_sent_at: now.toISOString() })
      .eq('id', targetId);

    return new Response(JSON.stringify({ status: 'success', sentTo: targetId }), {
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (err: any) {
    return new Response(JSON.stringify({ status: 'error', message: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
