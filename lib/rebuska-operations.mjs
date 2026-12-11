import { localities } from './rebuska-territory.mjs';
import { cardForRecyclerAccount, creditVerified, intakeActions, memberByCode, pointsAction } from './rebuska-points.mjs';

export const roles = {
  citizen: 'Ciudadano',
  recycler: 'Reciclador',
  collection: 'Centro de acopio',
  buyer: 'Empresa transformadora',
  entrepreneur: 'Emprendedor o empresa generadora',
  logistics: 'Aliado logístico',
  operator: 'Operador de punto REBUSKA',
  admin: 'Administrador',
};
export const plastics = ['PET', 'PEAD', 'PP', 'PEBD', 'Mixto'];
export const statuses = {
  available: 'Disponible', scheduled: 'Recuperación programada', active: 'En proceso',
  recovered: 'Recuperado', unavailable: 'No disponible',
};
export const communityKinds = {
  need: { title: 'Solicitud de material', action: 'Puedo aportar material' },
  offer: { title: 'Material disponible para donar', action: 'Solicitar retiro' },
  support: { title: 'Solicitud de apoyo logístico', action: 'Puedo apoyar' },
};
export function canTakeCommunity(role, kind) {
  const permissions = {
    need: ['citizen', 'entrepreneur', 'collection', 'recycler', 'operator'],
    offer: ['citizen', 'recycler', 'collection', 'buyer'],
    support: ['logistics', 'collection', 'operator'],
  };
  return permissions[kind]?.includes(role) ?? false;
}
const collectors = ['recycler', 'collection'];
export const actorRole = (actor) => String(actor ?? '').split(':')[0];
export const isCollector = (role) => collectors.includes(actorRole(role)) || /^RB-[A-F0-9]{12}$/.test(role);
export const actorName = (role) => roles[actorRole(role)] ?? 'Reciclador registrado';
export const initialOperations = { reports: [], lots: [], requests: [], community: [], notices: [] };

const fail = (message) => { throw new Error(message); };
const required = (value, name) => {
  const text = String(value ?? '').trim();
  return text && text.length <= 600 ? text : fail('Revisa el campo «' + name + '».');
};
const number = (value, minimum, maximum = 100000000) => {
  const amount = Number(value);
  if (value === '' || value == null || !Number.isFinite(amount) || amount < minimum || amount > maximum) {
    fail('Revisa las cantidades y los valores indicados.');
  }
  return Math.round(amount * 100) / 100;
};
const one = (value, values) => values.includes(value) ? value : fail('Selecciona una opción válida.');
const nextId = () => crypto.randomUUID();
const round = (value) => Math.round(value * 100) / 100;
export const total = (items, value) => round(items.reduce((sum, item) => sum + value(item), 0));
export const reserved = (state, lotId) => state.lots.find(lot => lot.id === lotId)?.reservedKg ?? total(state.requests.flatMap((request) => request.pledges), (pledge) => pledge.lotId === lotId ? (pledge.verifiedKg ?? pledge.kg) : 0);
export const net = (request, pledge) => round((pledge.verifiedKg ?? pledge.kg) * request.price - pledge.transport - (pledge.discount ?? 0));
export const progress = (request) => request.totals ?? ({
  committed: total(request.pledges, (pledge) => pledge.kg),
  verified: total(request.pledges, (pledge) => pledge.verifiedKg ?? 0),
});
export const expired = (deadline, today = new Date()) => deadline < today.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

function publicQuestion(value) {
  const text = required(value, 'pregunta o respuesta');
  if (text.length > 300 || /@|https?:|(?:\d[ .()-]?){7,}/i.test(text)) {
    fail('Usa hasta 300 caracteres y evita datos de contacto.');
  }
  return text;
}

function photo(value) {
  if (!value) return '';
  if (typeof value !== 'string' || !/^data:image\/(jpeg|webp|png);base64,[a-z\d+/=]+$/i.test(value) || value.length > 260000) fail('Selecciona una imagen de plástico válida.');
  return value;
}

export function transact(previous, actor, action, fields = {}) {
  const role = actorRole(actor);
  if (!Object.hasOwn(roles, role)) fail('Tu cuenta no tiene un perfil autorizado.');
  const state = structuredClone(previous);
  const now = new Date().toISOString();
  if (action.startsWith('point')) return pointsAction(state, actor, action, fields, now);
  const operator = role === 'operator';
  if (operator && !action.startsWith('community')) {
    const member = memberByCode(state, fields.asCard);
    if (member?.operator !== actor || ![...intakeActions, 'payment', 'read'].includes(action)) fail('Selecciona una tarjeta del punto de atención.');
    actor = member.code;
  }
  const permission = (condition) => { if (!condition) fail('Este perfil no puede realizar esa acción.'); };
  const report = state.reports.find((item) => item.id === fields.reportId);
  const request = state.requests.find((item) => item.id === fields.requestId);
  const lot = state.lots.find((item) => item.id === fields.lotId);
  const pledge = request?.pledges.find((item) => item.id === fields.pledgeId);
  const alert = (to, message) => state.notices.unshift({ id: nextId(), to, message, date: now, read: false });
  state.community ??= [];
  const post = state.community.find(item => item.id === fields.postId);
  switch (action) {
    case 'communityPublish': {
      permission(['citizen', 'recycler'].includes(role));
      const kind = one(fields.kind, Object.keys(communityKinds));
      if (fields.photos != null && (!Array.isArray(fields.photos) || fields.photos.length > 3)) fail('Adjunta hasta tres fotos.');
      const photos = (fields.photos ?? []).map(photo).filter(Boolean);
      if (photos.reduce((length, image) => length + image.length, 0) > 285000) fail('Las fotos superan el tamaño permitido.');
      state.community.unshift({
        id: nextId(), owner: actor, kind, status: 'open', responder: null, date: now,
        title: required(fields.title, 'título'), zone: required(fields.zone, 'sector'),
        description: required(fields.description, 'detalle'),
        material: kind === 'support' ? '' : one(fields.material, plastics),
        kg: kind === 'support' ? null : number(fields.kg, 0.01),
        meeting: required(fields.meeting, 'instrucciones de coordinación'),
        budgetCop: kind === 'offer' || fields.budgetCop == null || fields.budgetCop === '' ? null : number(fields.budgetCop, 0),
        photo: photos.length ? photos[0] : photo(fields.photo),
        ...(photos.length ? { photos: photos.slice(1) } : {}),
      });
      break;
    }
    case 'communityAsk': {
      permission(post?.status === 'open' && post.owner !== actor);
      const questions = post.questions ??= [];
      if (questions.length >= 30 || questions.some(question => question.actor === actor && !question.answer)) {
        fail('Ya hay una pregunta pendiente o se alcanzó el límite de preguntas.');
      }
      questions.push({ id: nextId(), actor, text: publicQuestion(fields.text), date: now });
      alert(post.owner, 'Nueva pregunta sobre «' + post.title + '».');
      break;
    }
    case 'communityAnswer': {
      permission(post?.owner === actor && ['open', 'coordinating'].includes(post.status));
      const question = post.questions?.find(question => question.id === fields.questionId);
      if (!question || question.answer) fail('Esta pregunta ya fue respondida o no está disponible.');
      question.answer = publicQuestion(fields.text);
      alert(question.actor, 'Respondieron tu pregunta sobre «' + post.title + '».');
      break;
    }
    case 'communityTake':
      permission(post && post.owner !== actor && canTakeCommunity(role, post.kind));
      if (post.status !== 'open') fail('Esta publicación ya está coordinada o cerrada.');
      post.reply = required(fields.reply, 'mensaje de coordinación');
      if (post.kind === 'need' && fields.proposalKg != null) post.proposalKg = number(fields.proposalKg, 0.01, post.kg);
      post.responder = actor;
      post.responderRole = role;
      post.status = 'coordinating';
      alert(post.owner, roles[role] + ' respondió a «' + post.title + '». Revisa Solicitudes y aliados.');
      break;
    case 'communityRelease':
      permission(post?.responder === actor && post.status === 'coordinating');
      post.status = 'open';
      post.responder = null;
      delete post.responderRole;
      delete post.reply;
      delete post.proposalKg;
      alert(post.owner, 'La coordinación de «' + post.title + '» se liberó y vuelve a estar disponible.');
      break;
    case 'communityCancel':
      permission(post?.owner === actor && post.status === 'coordinating');
      post.status = 'closed';
      alert(post.responder, 'Se canceló la coordinación de «' + post.title + '».');
      break;
    case 'communityClose':
      permission(post?.owner === actor && ['open', 'coordinating'].includes(post.status));
      post.status = post.status === 'coordinating' ? 'completed' : 'closed';
      if (post.responder) alert(post.responder, 'Se confirmó el cierre de «' + post.title + '».');
      break;
    case 'report':
      permission(role === 'citizen' || isCollector(actor));
      state.reports.unshift({
        id: nextId(), actor, date: now, status: 'available', assignee: null,
        lat: numberCoordinate(fields.lat, 10, 11), lng: numberCoordinate(fields.lng, -76, -74),
        location: required(fields.location, 'lugar'), locality: one(fields.locality || '', ['', ...Object.keys(localities)]), description: role === 'citizen' && !String(fields.description ?? '').trim() ? '' : required(fields.description, 'descripción'),
        material: one(fields.material ?? '', ['', ...plastics]),
        kg: role === 'citizen' && (fields.kg === '' || fields.kg == null) ? null : number(fields.kg, 0.01),
        access: one(fields.access, ['Seguro desde espacio público', 'Peligroso', 'Inaccesible']),
        photo: photo(requiredPhoto(fields.photo)),
      });
      break;
    case 'reserve':
      permission(isCollector(actor));
      if (!report || report.status !== 'available' || report.access !== 'Seguro desde espacio público') fail('El punto no está disponible para recuperación.');
      report.assignee = actor;
      report.status = 'scheduled';
      alert(report.actor, 'Un reciclador programó la recuperación del reporte: ' + report.location);
      break;
    case 'start':
      permission(isCollector(actor) && report?.assignee === actor);
      if (report.status !== 'scheduled') fail('El reporte debe estar programado.');
      report.status = 'active';
      break;
    case 'unsafe':
      permission(report && (report.actor === actor || report.assignee === actor || role === 'admin'));
      if (!report || !['available','scheduled','active'].includes(report.status)) fail('Este reporte ya está cerrado.');
      report.access = one(fields.access, ['Peligroso', 'Inaccesible']);
      report.status = 'unavailable';
      if (report.assignee) alert(report.assignee, 'Punto marcado como no disponible: ' + report.location);
      break;
    case 'recover':
    case 'lot': {
      permission(isCollector(actor) || (action === 'lot' && role === 'entrepreneur'));
      if (action === 'recover' && (!report || report.assignee !== actor || report.status !== 'active' || report.access !== 'Seguro desde espacio público')) fail('El reporte debe estar en proceso y tener acceso disponible.');
      const operation = one(fields.operation, ['Venta', 'Donación']);
      state.lots.unshift({
        id: nextId(), actor, date: now, reportId: report?.id ?? null,
        material: one(fields.material, plastics), kg: number(fields.kg, 0.01), operation,
        price: operation === 'Donación' ? 0 : number(fields.price, 1),
        description: required(fields.description, 'características'), pickup: String(fields.pickup ?? '').trim().slice(0,180), photo: photo(fields.photo),
      });
      if (report) {
        report.status = 'recovered';
        alert(report.actor, 'Se registró el plástico recuperado en ' + report.location);
      }
      break;
    }
    case 'request': {
      permission(role === 'buyer');
      const deadline = required(fields.deadline, 'fecha límite');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || expired(deadline)) fail('Selecciona una fecha límite vigente.');
      const operation = one(fields.operation, ['Venta', 'Donación']);
      state.requests.unshift({
        id: nextId(), actor, date: now, deadline, operation, status: 'open', pledges: [],
        material: one(fields.material, plastics), kg: number(fields.kg, 0.01),
        price: operation === 'Donación' ? 0 : number(fields.price, 1),
        quality: required(fields.quality, 'calidad'), cleaning: required(fields.cleaning, 'limpieza'),
        destination: required(fields.destination, 'entrega'), transport: required(fields.transport, 'transporte'),
      });
      break;
    }
    case 'pledge': {
      permission((isCollector(actor) || role === 'entrepreneur') && lot?.actor === actor);
      if (!request || request.status !== 'open' || expired(request.deadline) || request.material !== lot.material || request.operation !== lot.operation || lot.price > request.price) fail('El lote no coincide con la solicitud, el precio o la modalidad.');
      const kg = number(fields.kg, 0.01);
      if (kg > round(lot.kg - reserved(state, lot.id)) || kg > round(request.kg - progress(request).committed)) fail('La cantidad excede el saldo del lote o de la solicitud.');
      request.pledges.push({ id: nextId(), actor, lotId: lot.id, kg, transport: number(fields.transport, 0), verifiedKg: null, paid: 0 });
      alert(request.actor, 'Nuevo aporte comprometido: ' + kg + ' kg de ' + request.material + '.');
      break;
    }
    case 'delivery': {
      permission(request && (request.actor === actor || role === 'logistics'));
      if (request.status !== 'open' || progress(request).committed !== request.kg) fail('Completa primero la cantidad solicitada.');
      request.delivery = { date: required(fields.date, 'fecha de entrega'), transport: required(fields.transport, 'transporte') };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(request.delivery.date) || expired(request.delivery.date)) fail('Selecciona una fecha de entrega vigente.');
      request.status = 'delivery';
      for (const participant of new Set(request.pledges.map((item) => item.actor))) alert(participant, 'Se programó la entrega de ' + request.material + '.');
      break;
    }
    case 'verify':
      permission(request?.actor === actor && Boolean(pledge));
      if (request.status !== 'delivery' || pledge.verifiedKg !== null) fail('Ya se verificó este aporte o aún no se ha programado.');
      pledge.verifiedKg = number(fields.kg, 0, pledge.kg);
      pledge.quality = required(fields.quality, 'verificación de calidad');
      pledge.classified = fields.classified === 'on';
      pledge.discount = number(fields.discount, 0, round(pledge.verifiedKg * request.price));
      creditVerified(state, request, pledge, now);
      alert(pledge.actor, 'Se verificó tu aporte de ' + pledge.verifiedKg + ' kg.');
      if (request.pledges.every((item) => item.verifiedKg !== null)) {
        request.status = progress(request).verified === request.kg ? 'complete' : 'partial';
      }
      break;
    case 'payment':
      permission((request?.actor === actor || (operator && pledge?.actor === actor)) && pledge?.verifiedKg != null && request.operation === 'Venta');
      pledge.paid = number(fields.paid, 0, round(pledge.verifiedKg * request.price - pledge.discount));
      alert(pledge.actor, 'Se registró un pago para tu aporte.');
      break;
    case 'read': {
      const linkedCode = cardForRecyclerAccount(state, actor)?.code;
      state.notices = state.notices.map(notice => notice.to === actor || (linkedCode && notice.to === linkedCode) ? { ...notice, read: true } : notice);
      break;
    }
    default:
      fail('Acción desconocida.');
  }
  return state;
}

function numberCoordinate(value, minimum, maximum) {
  const coordinate = Number(value);
  if (value === '' || value == null || !Number.isFinite(coordinate) || coordinate < minimum || coordinate > maximum) fail('Revisa las coordenadas de Cartagena.');
  return coordinate;
}

function requiredPhoto(value) {
  return value || fail('Agrega una foto del plástico.');
}

export function distanceKm(from, to) {
  const rad = Math.PI / 180;
  const a = Math.sin((to.lat - from.lat) * rad / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin((to.lng - from.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function impact(state) {
  const pledges = state.requests.flatMap((request) => request.pledges);
  return {
    recovered: total(state.lots.filter((lot) => lot.reportId), (lot) => lot.kg),
    verified: total(pledges, (pledge) => pledge.verifiedKg ?? 0),
    points: state.reports.filter((report) => report.status === 'recovered').length,
    participants: new Set(pledges.filter((pledge) => pledge.paid > 0).map((pledge) => pledge.actor)).size,
    income: total(pledges, (pledge) => pledge.paid),
    completed: state.requests.filter((request) => request.status === 'complete').length,
    companies: new Set(state.requests.map((request) => request.actor)).size,
    pooled: state.requests.filter((request) => new Set(request.pledges.map((pledge) => pledge.actor)).size > 1).length,
  };
}
