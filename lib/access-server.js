import { createClient } from '@supabase/supabase-js';
import { createHmac } from 'node:crypto';

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export function accessClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.NEXORA_SUPABASE_ACCESS_KEY;
  const adminEmail = process.env.NEXORA_ADMIN_EMAIL?.trim().toLowerCase();
  const pepper = process.env.NEXORA_PIN_PEPPER;
  if (!url || !key || !secret || !adminEmail || !pepper || pepper.length < 32) return null;
  return {
    auth: createClient(url, key, options),
    admin: createClient(url, secret, options),
    adminEmail,
    password: (email, pin) => `Nx!a9-${createHmac('sha256', pepper).update(`password\n${email}\n${pin}`).digest('base64url')}`,
    fingerprint: (kind, value) => createHmac('sha256', pepper).update(`${kind}\n${value}`).digest('hex'),
  };
}

export function accessResponse(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function validAccessInput(email, pin) {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    && typeof pin === 'string' && /^\d{6}$/.test(pin);
}
