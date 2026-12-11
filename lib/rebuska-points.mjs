export const pointRates = { kg: 10, recovery: 50, sorting: 30, pool: 40, event: 50 };
export const intakeActions = ['reserve', 'start', 'recover', 'lot', 'pledge'];
const defaultPoints = { members: [], ledger: [], rewards: [] };
export const pointsData = (state) => state.points ?? defaultPoints;
export const memberByCode = (state, code) => pointsData(state).members.find(member => member.code === String(code ?? '').trim().toUpperCase());
export function cardForRecyclerAccount(state, actor) {
  if (typeof actor !== 'string' || !actor.startsWith('recycler:')) return undefined;
  return pointsData(state).members.find(member => member.accountId === actor.slice('recycler:'.length));
}
const memberForPledge = (state, actor) => memberByCode(state, actor) ?? cardForRecyclerAccount(state, actor);
export const pointsBalance = (state, code) => pointsData(state).ledger.filter(entry => entry.code === code).reduce((sum, entry) => sum + entry.points, 0);
export const canRedeem = (reward) => reward.stock > 0 && (reward.funded ?? reward.budget >= reward.unitCost);

export function creditVerified(state, request, pledge, today) {
  const member = memberForPledge(state, pledge.actor);
  if (!pledge.verifiedKg) return;
  if (member) {
    const receipt = (key, amount, concept) => credit(state, member, key, amount, concept, today);
    receipt('peso:' + pledge.id, Math.floor(pledge.verifiedKg * pointRates.kg), 'Peso industrial verificado');
    const lot = state.lots.find(item => item.id === pledge.lotId);
    if (lot?.reportId) receipt('zona:' + lot.reportId, pointRates.recovery, 'Recuperación de punto reportado');
    if (lot && pledge.classified) receipt('clasificacion:' + lot.id, pointRates.sorting, 'Clasificación confirmada');
  }
  const verified = new Map();
  for (const item of request.pledges.filter(item => item.verifiedKg > 0)) {
    const card = memberForPledge(state, item.actor);
    verified.set(card?.code ?? item.actor, card);
  }
  if (verified.size < 2) return;
  for (const card of verified.values()) {
    if (card) credit(state, card, 'acopio:' + request.id, pointRates.pool, 'Acopio colaborativo verificado', today);
  }
}

function credit(state, member, reference, points, concept, date) {
  state.points ??= structuredClone(defaultPoints);
  if (points <= 0 || state.points.ledger.some(entry => entry.code === member.code && entry.reference === reference)) return;
  state.points.ledger.unshift({ id: crypto.randomUUID(), code: member.code, reference, points, concept, date });
}

export function pointsAction(state, role, action, fields, date) {
  const staff = role.split(':')[0];
  state.points ??= structuredClone(defaultPoints);
  const data = state.points;
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const shortText = (value) => String(value ?? '').trim().slice(0, 120);
  const integer = (value, minimum = 0) => {
    const result = Number(value);
    assert(value !== '' && value != null && Number.isSafeInteger(result) && result >= minimum && result <= 1000000000, 'Revisa las cantidades ingresadas.');
    return result;
  };
  if (['pointCatalog', 'pointBudget'].includes(action)) {
    assert(staff === 'admin', 'Solo el administrador puede gestionar el catálogo.');
    if (action === 'pointBudget') {
      const reward = data.rewards.find(item => item.id === fields.rewardId);
      assert(reward, 'Recompensa inexistente.');
      reward.stock = integer(fields.stock);
      reward.budget = integer(fields.budget);
      return state;
    }
    const name = shortText(fields.name);
    const sponsor = shortText(fields.sponsor);
    assert(name && sponsor, 'Indica la recompensa y su patrocinador.');
    data.rewards.push({ id: crypto.randomUUID(), name, sponsor, cost: integer(fields.cost, 1), unitCost: integer(fields.unitCost, 1), stock: integer(fields.stock), budget: integer(fields.budget) });
    return state;
  }
  if (action === 'pointEnroll') {
    assert(staff === 'operator' || staff === 'admin', 'Esta acción requiere un operador o administrador autorizado.');
    const operator = staff === 'admin' ? fields.operator : role;
    assert(typeof operator === 'string' && /^operator:[a-f0-9-]{36}$/i.test(operator), 'Selecciona un operador autorizado.');
    const name = shortText(fields.name);
    assert(name.length >= 2 && fields.consent === 'on', 'Registra el nombre y confirma el consentimiento informado.');
    assert(!data.members.some(member => member.operator === operator && member.name.toLocaleLowerCase('es-CO') === name.toLocaleLowerCase('es-CO')), 'Ya existe una inscripción con ese nombre en este punto. Verifica la tarjeta antes de continuar.');
    let code;
    do { code = 'RB-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase(); }
    while (memberByCode(state, code));
    data.members.push({ code, name, operator, issuedBy: role, date, consentVersion: 'rebuska-puntos-v1' });
    return state;
  }
  assert(staff === 'operator', 'Esta acción requiere el perfil de operador autorizado.');
  const member = memberByCode(state, fields.code);
  assert(member?.operator === role, 'Tarjeta inválida o fuera del alcance de este operador.');
  if (action === 'pointLinkAccount') {
    assert(fields.confirm === 'on', 'Confirma la autorización del titular de la tarjeta.');
    const accountId = fields.accountId;
    assert(typeof accountId === 'string' && /^[a-f0-9-]{36}$/i.test(accountId), 'Selecciona una cuenta confirmada de reciclador.');
    assert(!member.accountId || member.accountId === accountId, 'Esta tarjeta ya está vinculada a otra cuenta.');
    assert(!data.members.some(item => item.code !== member.code && item.accountId === accountId), 'Esta cuenta ya tiene una tarjeta vinculada.');
    member.accountId = accountId;
  } else if (action === 'pointEvent') {
    const reference = shortText(fields.reference).toLowerCase();
    assert(reference, 'Indica la referencia de la jornada ambiental.');
    assert(!data.ledger.some(entry => entry.code === member.code && entry.reference === 'jornada:' + reference), 'Esta jornada ya fue acreditada en la tarjeta.');
    credit(state, member, 'jornada:' + reference, pointRates.event, 'Jornada ambiental validada ', date);
  } else if (action === 'pointRedeem') {
    const reward = data.rewards.find(item => item.id === fields.rewardId);
    const reference = String(fields.reference ?? '');
    assert(/^[\da-f-]{36}$/i.test(reference) && fields.confirm === 'on', 'Confirma la autorización presencial del canje.');
    assert(!data.ledger.some(entry => entry.reference === reference), 'Ese canje ya fue registrado.');
    assert(reward && canRedeem(reward) && pointsBalance(state, member.code) >= reward.cost, 'Saldo, inventario o presupuesto insuficiente.');
    reward.stock -= 1;
    reward.budget -= reward.unitCost;
    data.ledger.unshift({ id: crypto.randomUUID(), code: member.code, reference, rewardId: reward.id, concept: 'Canje: ' + reward.name, points: -reward.cost, date });
  } else {
    throw new Error('Acción de puntos desconocida.');
  }
  return state;
}
