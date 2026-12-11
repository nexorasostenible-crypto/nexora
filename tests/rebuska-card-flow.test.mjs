import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { initialOperations, transact } from '../lib/rebuska-operations.mjs';
import { pointsBalance, pointsData } from '../lib/rebuska-points.mjs';

const operator = 'operator:11111111-1111-4111-8111-111111111111';
const recyclerId = '22222222-2222-4222-8222-222222222222';
const recycler = 'recycler:' + recyclerId;
const buyer = 'buyer:33333333-3333-4333-8333-333333333333';
const logistics = 'logistics:44444444-4444-4444-8444-444444444444';
const camera = 'data:image/png;base64,AAAA';
const lot = { material: 'PET', operation: 'Donación', description: 'Botellas limpias' };

test('la tarjeta vinculada reúne recuperación presencial y aporte en línea en un solo saldo', () => {
  let state = transact(initialOperations, operator, 'pointEnroll', { name: 'María de prueba', consent: 'on' });
  const { code } = pointsData(state).members[0];
  state = transact(state, operator, 'pointLinkAccount', { accountId: recyclerId, code, confirm: 'on' });
  state = transact(state, 'citizen:demo', 'report', {
    lat: 10.40, lng: -75.50, location: 'Punto de prueba en Cartagena',
    access: 'Seguro desde espacio público', photo: camera, material: 'PET', kg: 3,
  });
  const reportId = state.reports[0].id;
  state = transact(state, operator, 'reserve', { reportId, asCard: code });
  assert.equal(state.reports[0].assignee, code);
  assert.throws(() => transact(state, recycler, 'start', { reportId }));
  state = transact(state, operator, 'start', { reportId, asCard: code });
  state = transact(state, operator, 'recover', { ...lot, kg: 3, reportId, asCard: code });
  state = transact(state, recycler, 'lot', { ...lot, kg: 2 });
  assert.equal(state.reports[0].status, 'recovered');

  state = transact(state, buyer, 'request', {
    material: 'PET', operation: 'Donación', kg: 5, deadline: '2099-12-30',
    quality: 'PET sin contaminantes', cleaning: 'Limpio', destination: 'Planta de prueba', transport: 'Traslado local',
  });
  const requestId = state.requests[0].id;
  state = transact(state, operator, 'pledge', {
    asCard: code, requestId, lotId: state.lots.find(item => item.actor === code).id, kg: 3, transport: 0,
  });
  state = transact(state, recycler, 'pledge', {
    requestId, lotId: state.lots.find(item => item.actor === recycler).id, kg: 2, transport: 0,
  });
  state = transact(state, logistics, 'delivery', { requestId, date: '2099-12-29', transport: 'Prueba de recogida' });
  for (const pledge of state.requests[0].pledges) {
    state = transact(state, buyer, 'verify', {
      requestId, pledgeId: pledge.id, kg: pledge.kg, quality: 'Aceptado', discount: 0,
      classified: pledge.actor === code ? 'on' : '',
    });
  }

  assert.equal(state.requests[0].status, 'complete');
  assert.equal(pointsBalance(state, code), 130);
  assert.equal(pointsData(state).ledger.length, 4);
  assert.ok(pointsData(state).ledger.every(item => item.code === code && !item.reference.startsWith('acopio:')));
  const pending = state.notices.filter(notice => [recycler, code].includes(notice.to));
  assert.ok(pending.some(notice => notice.to === code && !notice.read));
  state = transact(state, recycler, 'read');
  assert.ok(state.notices.filter(notice => [recycler, code].includes(notice.to)).every(notice => notice.read));
});
