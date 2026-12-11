import { accessClients, accessResponse } from '../../../lib/access-server';
import { impact, progress, reserved, transact } from '../../../lib/rebuska-operations.mjs';

import { rebuskaWorkspaceRole } from '../../../lib/rebuska-registration.mjs';
import { communityDraft } from '../../../lib/rebuska-community-draft.mjs';

const draftCooldown = new Map();

export const runtime = 'nodejs';
const roles = ['citizen', 'recycler', 'collection', 'buyer', 'logistics', 'operator', 'entrepreneur'];

async function identity(request) {
  const clients = accessClients();
  if (!clients) return { response: accessResponse({ error: 'El acceso no está configurado.' }, 503) };
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return { response: accessResponse({ error: 'Inicia sesión para acceder a REBUSKA.' }, 401) };
  const { data, error } = await clients.auth.auth.getUser(token);
  if (error || !data.user?.email_confirmed_at) return { response: accessResponse({ error: 'Verifica tu sesión y tu correo.' }, 401) };
  const { id, email } = data.user;
  const administrator = email?.trim().toLowerCase() === clients.adminEmail;
  const assigned = await clients.admin.from('rebuska_roles').select('role,operator_enabled').eq('user_id', id).maybeSingle();
  if (assigned.error) return { response: accessResponse({ error: 'No se pudieron verificar los permisos.' }, 503) };
  const approved = await clients.admin.from('rebuska_account_requests').select('requested_role').eq('email', email.toLowerCase()).eq('status', 'approved').maybeSingle();
  if (approved.error) return { response: accessResponse({ error: 'No se pudo consultar el perfil.' }, 503) };
  const workspace = new URL(request.url).searchParams.get('espacio');
  const preferred = workspace === 'preferido';
  const base = rebuskaWorkspaceRole(assigned.data?.role, approved.data?.requested_role, assigned.data?.operator_enabled, preferred ? 'cuenta' : workspace, administrator);
  const canOperate = base.canOperate;
  const role = preferred && canOperate && data.user.app_metadata?.rebuska_default_workspace === 'punto' ? 'operator' : base.role;
  if (workspace === 'punto' && !canOperate) return { response: accessResponse({ error: 'Tu cuenta no tiene permiso para atender en el punto REBUSKA.' }, 403) };
  return { db: clients.admin, role, canOperate, actor: role + ':' + id, id, adminEmail: clients.adminEmail };
}

async function read(db) {
  return db.from('rebuska_workspace').select('revision,data').eq('id', true).single();
}

function visible(state, { actor, role }) {
  const admin = role === 'admin';
  const members = state.points.members.filter(member => admin || member.operator === actor);
  const mine = new Set([actor, ...members.map(member => member.code)]);
  const reportActor = (value) => mine.has(value) || admin ? value : null;
  const community = (state.community ?? [])
    .filter(post => admin || post.status === 'open' || post.owner === actor || post.responder === actor)
    .map(({ owner, responder, meeting, reply, proposalKg, questions = [], ...post }) => {
      const own = owner === actor;
      const joined = responder === actor;
      return {
        ...post, own, joined,
        questions: questions.map(({ actor: author, ...question }) => ({ ...question, mine: author === actor })),
        ...((own || joined) ? { meeting, reply, proposalKg } : {}),
      };
    });
  if (role === 'citizen') return {
    community,
    reports: state.reports.map(report => ({ ...report, actor: reportActor(report.actor), assignee: reportActor(report.assignee) })),
    lots: [],
    requests: [],
    notices: state.notices.filter(notice => notice.to === actor),
    points: { members: [], ledger: [], rewards: [] },
  };
  return {
    community,
    reports: state.reports.map(report => ({ ...report, actor: reportActor(report.actor), assignee: reportActor(report.assignee) })),
    lots: state.lots.map(lot => ({ ...lot, actor: reportActor(lot.actor), reservedKg: reserved(state, lot.id) })),
    requests: state.requests.map(request => ({
      ...request,
      actor: reportActor(request.actor),
      totals: progress(request),
      participants: new Set(request.pledges.map(pledge => pledge.actor)).size,
      delivery: admin || request.actor === actor || role === 'logistics' || request.pledges.some(pledge => mine.has(pledge.actor)) ? request.delivery : undefined,
      pledges: request.pledges.filter(pledge => admin || request.actor === actor || mine.has(pledge.actor)),
    })),
    notices: state.notices.filter(notice => mine.has(notice.to)),
    points: {
      members,
      ledger: state.points.ledger.filter(entry => admin || mine.has(entry.code)),
      rewards: state.points.rewards.map(reward => admin ? reward : {
        id: reward.id, name: reward.name, sponsor: reward.sponsor, cost: reward.cost, stock: reward.stock,
        funded: reward.budget >= reward.unitCost,
      }),
    },
    indicators: impact(state),
  };
}

function output(row, user) {
  return accessResponse({ state: visible(row, user), role: user.role, actor: user.actor, canOperate: user.canOperate });
}

export async function GET(request) {
  const user = await identity(request);
  if (user.response) return user.response;
  const { data, error } = await read(user.db);
  return error ? accessResponse({ error: 'No se pudieron cargar las operaciones.' }, 503) : output(data.data, user);
}

export async function POST(request) {
  const user = await identity(request);
  if (user.response) return user.response;
  if (Number(request.headers.get('content-length')) > 350000) return accessResponse({ error: 'La solicitud es demasiado grande.' }, 413);
  const raw = await request.text();
  if (raw.length > 350000) return accessResponse({ error: 'La solicitud es demasiado grande.' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return accessResponse({ error: 'Solicitud inválida.' }, 400); }
  if (typeof body?.action !== 'string' || !body.fields || typeof body.fields !== 'object' || Array.isArray(body.fields)) {
    return accessResponse({ error: 'Solicitud inválida.' }, 400);
  }

  if (body.action === 'communityDraft') {
    if (!['citizen', 'recycler'].includes(user.role)) return accessResponse({ error: 'Función disponible para cuentas personales.' }, 403);
    const now = Date.now();
    for (const [id, expires] of draftCooldown) if (expires <= now) draftCooldown.delete(id);
    if (draftCooldown.has(user.id) || draftCooldown.size >= 500) {
      return accessResponse({ error: 'Espera unos segundos para pedir otro borrador.' }, 429);
    }
    draftCooldown.set(user.id, now + 20_000);
    const { status, ...result } = await communityDraft(body.fields, process.env.GEMINI_API_KEY);
    return accessResponse(result, status);
  }

  if (body.action === 'assignRole') {
    if (user.role !== 'admin' || !['operator_revoke', ...roles].includes(body.fields.role) || typeof body.fields.email !== 'string' || body.fields.email.length > 254) {
      return accessResponse({ error: 'La asignación requiere permisos de administrador y un perfil válido.' }, 403);
    }
    const email = body.fields.email.trim().toLowerCase();
    if (email === user.adminEmail) return accessResponse({ error: 'Este correo corresponde a Administración general. Usa otra cuenta confirmada para asignar el perfil operativo.' }, 422);
    const { data, error } = ['operator', 'operator_revoke'].includes(body.fields.role)
      ? await user.db.rpc('rebuska_set_operator', { account_email: email, allow_operator: body.fields.role === 'operator' })
      : await user.db.rpc('rebuska_assign_role', { account_email: email, account_role: body.fields.role });
    if (error) return accessResponse({ error: 'No se pudo guardar el perfil en el servidor. Inténtalo de nuevo.' }, 503);
    if (!data) return accessResponse({ error: 'El correo aún no tiene una cuenta confirmada. Si solicitó acceso, revisa su solicitud y espera a que confirme el registro.' }, 422);
    return GET(request);
  }

  let fields = body.fields;
  if (body.action === 'pointEnroll' && user.role === 'admin') {
    const email = typeof fields.operatorEmail === 'string' ? fields.operatorEmail.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return accessResponse({ error: 'Indica el correo del operador que atenderá esta tarjeta.' }, 422);
    }
    const found = await user.db.rpc('rebuska_resolve_operator', { account_email: email });
    if (found.error) return accessResponse({ error: 'No se pudo verificar el operador.' }, 503);
    if (!found.data) return accessResponse({ error: 'El correo debe pertenecer a un operador autorizado con cuenta confirmada.' }, 422);
    fields = { ...fields, operator: 'operator:' + found.data };
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await read(user.db);
    if (row.error) return accessResponse({ error: 'No se pudo cargar la operación.' }, 503);
    let next;
    try { next = transact(row.data.data, user.actor, body.action, fields); }
    catch (error) { return accessResponse({ error: error.message }, 422); }
    const saved = await user.db.from('rebuska_workspace').update({
      data: next, revision: row.data.revision + 1,
    }).eq('id', true).eq('revision', row.data.revision).select('revision');
    if (saved.error) return accessResponse({ error: 'No se pudo guardar la operación.' }, 503);
    if (saved.data.length) return output(next, user);
  }
  return accessResponse({ error: 'Otra operación actualizó el registro. Inténtalo de nuevo.' }, 409);
}
