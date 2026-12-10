import { accessClients, accessResponse, validAccessInput } from '../../../lib/access-server';

export const runtime = 'nodejs';
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const invalid = () => accessResponse({ error: 'Revisa el correo y la contraseña.' }, 401);

export async function POST(request) {
  const clients = accessClients();
  if (!clients) return accessResponse({ error: 'El acceso todavía no está configurado.' }, 503);

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const pin = body?.pin;
  if (!validAccessInput(email, pin)) return accessResponse({ error: 'Revisa el formato del correo y de la contraseña.' }, 400);

  const { admin, auth, adminEmail, password, fingerprint } = clients;
  if (body.action === 'entrar') {
    const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
    const { data: allowed, error: attemptError } = await admin.rpc('limit_nexora_pin', {
      p_account: fingerprint('account', email), p_network: ip ? fingerprint('network', ip) : null,
    });
    if (attemptError) return accessResponse({ error: 'El acceso no pudo verificarse. Intenta más tarde.' }, 503);
    if (!allowed) return accessResponse({ error: 'Demasiados intentos. Espera 15 minutos para volver a probar.' }, 429);

    const { data, error } = await auth.auth.signInWithPassword({ email, password: password(email, pin) });
    if (error || !data.session) return invalid();
    if (body.organizationId && (email === adminEmail || data.user?.app_metadata?.nexora_role !== 'organization' ||
      data.user?.app_metadata?.nexora_organization !== body.organizationId)) {
      return accessResponse({error:'Usa las credenciales asignadas a este portal.'}, 403);
    }
    const role = email === adminEmail ? 'admin' : 'organization';
    return accessResponse({ role, session: {
      access_token: data.session.access_token, refresh_token: data.session.refresh_token,
    } });
  }

  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return accessResponse({ error: 'Inicia sesión como administradora para continuar.' }, 401);
  const { data: identity, error: authError } = await auth.auth.getUser(token);
  const verifiedEmail = identity.user?.email?.toLowerCase();
  if (body.action === 'restablecer') {
    const user = identity.user;
    if (authError || verifiedEmail !== email || !user?.email_confirmed_at ||
      (email !== adminEmail && user.app_metadata?.nexora_role !== 'organization')) {
      return accessResponse({ error: 'Abre el enlace de recuperación que recibiste por correo.' }, 403);
    }
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: password(email, pin) });
    return error ? accessResponse({ error: 'No se pudo cambiar la contraseña.' }, 503) : accessResponse({ ok: true });
  }
  if (authError || verifiedEmail !== adminEmail) {
    return accessResponse({ error: 'Esta acción corresponde a la cuenta de administración.' }, 403);
  }

  if (body.action === 'pin-administracion' && email === adminEmail) {
    const { error } = await admin.auth.admin.updateUserById(identity.user.id, { password: password(email, pin) });
    return error ? accessResponse({ error: 'No se pudo configurar tu PIN.' }, 503) : accessResponse({ ok: true });
  }

  if (body.action !== 'pin-organizacion' || !uuid.test(body.organizationId || '') || email === adminEmail) {
    return accessResponse({ error: 'Elige una organización y un correo diferente al de administración.' }, 400);
  }

  const organizationId = body.organizationId;
  const ownerId = identity.user.id;
  const { data: reserved, error: reserveError } = await admin.rpc('reserve_nexora_portal', {
    p_owner: ownerId, p_organization: organizationId, p_email: email,
  });
  if (reserveError || !reserved) {
    return accessResponse({ error: 'Respalda primero la ficha en línea y verifica que el correo no pertenezca a otro portal.' }, 409);
  }

  const { data: memberId, error: lookupError } = await admin.rpc('resolve_nexora_portal_user', {
    p_owner: ownerId, p_organization: organizationId, p_email: email,
  });
  if (lookupError) return accessResponse({ error: 'No se pudo verificar la cuenta del portal.' }, 503);
  if (memberId) {
    const { error } = await admin.auth.admin.updateUserById(memberId, { password: password(email, pin) });
    return error ? accessResponse({ error: 'No se pudo cambiar el PIN.' }, 503) : accessResponse({ ok: true });
  }

  const { error: creationError } = await admin.auth.admin.createUser({
    email, password: password(email, pin), email_confirm: true,
    app_metadata: { nexora_role: 'organization', nexora_organization: organizationId },
  });
  return creationError
    ? accessResponse({ error: 'No se pudo crear la cuenta con ese correo. Comprueba si ya está registrado.' }, 409)
    : accessResponse({ ok: true });
}
