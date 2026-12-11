import { accessClients, accessResponse } from '../../../../lib/access-server';

export const runtime = 'nodejs';
const profiles = ['citizen','recycler','entrepreneur','operator','buyer','collection','logistics'];

async function administrator(clients, request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return false;
  const result = await clients.auth.auth.getUser(token);
  return result.data.user?.email_confirmed_at && result.data.user.email?.toLowerCase() === clients.adminEmail;
}

export async function GET(request) {
  const clients = accessClients();
  if (!clients || !await administrator(clients, request)) return accessResponse({ error: 'Acceso de administración requerido.' }, 403);
  const result = await clients.admin.from('rebuska_account_requests').select('email,name,requested_role,status,created_at').order('created_at', { ascending: false }).limit(100);
  return result.error ? accessResponse({ error: 'No se pudieron cargar las solicitudes.' }, 503) : accessResponse({ requests: result.data });
}

export async function POST(request) {
  const clients = accessClients();
  if (!clients) return accessResponse({ error: 'El acceso no está disponible.' }, 503);
  if (Number(request.headers.get('content-length')) > 2500) return accessResponse({ error: 'Solicitud demasiado grande.' }, 413);
  const raw = await request.text();
  if (raw.length > 2500) return accessResponse({ error: 'Solicitud demasiado grande.' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return accessResponse({ error: 'Solicitud inválida.' }, 400); }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return accessResponse({ error: 'Escribe un correo válido.' }, 400);
  if (body.action === 'review') {
    if (!['approved','rejected'].includes(body.status) || !await administrator(clients, request)) return accessResponse({ error: 'Acceso de administración requerido.' }, 403);
    const result = await clients.admin.from('rebuska_account_requests').update({ status: body.status }).eq('email', email).eq('status', 'pending').select('email');
    if (result.error || !result.data.length) return accessResponse({ error: 'La solicitud ya se revisó o no está disponible.' }, 409);
    return accessResponse({ ok: true });
  }
  if (body.action !== 'request' || !profiles.includes(body.role) || body.consent !== true || typeof body.name !== 'string' ||
      body.name.trim().length < 2 || body.name.trim().length > 100) {
    return accessResponse({ error: 'Completa los datos y confirma el consentimiento.' }, 400);
  }
  const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  const rate = await clients.admin.rpc('limit_nexora_pin', {
    p_account: clients.fingerprint('rebuska-request', email),
    p_network: ip ? clients.fingerprint('rebuska-request-network', ip) : null,
  });
  if (rate.error) return accessResponse({ error: 'No se pudo registrar tu solicitud. Inténtalo más tarde.' }, 503);
  if (!rate.data) return accessResponse({ error: 'Inténtalo más tarde.' }, 429);
  const result = await clients.admin.from('rebuska_account_requests').upsert({
    email, name: body.name.trim(), requested_role: body.role,
  }, { onConflict: 'email', ignoreDuplicates: true });
  if (result.error) return accessResponse({ error: 'No se pudo guardar tu solicitud.' }, 503);
  return accessResponse({ ok: true });
}
