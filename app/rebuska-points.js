'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { canRedeem, memberByCode, pointsBalance, pointsData } from '../lib/rebuska-points.mjs';
import { statuses } from '../lib/rebuska-operations.mjs';

export function printPointDocument(title, rows, image) {
  const paper = window.open('', '_blank', 'popup,width=720,height=760');
  if (!paper) {
    window.alert('Habilita las ventanas emergentes para imprimir este documento.');
    return;
  }
  paper.opener = null;
  const doc = paper.document;
  doc.title = title + ' · REBUSKA';
  const style = doc.createElement('style');
  style.textContent = 'body{font:16px system-ui;margin:24px;color:#17342a}article{border:1px solid #618577;border-radius:10px;padding:20px;max-width:580px}img{width:104px}p{margin:8px 0}button{margin-top:14px}@media print{button{display:none}body{margin:0}article{break-inside:avoid}}';
  doc.head.append(style);
  const card = doc.createElement('article');
  const heading = doc.createElement('h1');
  heading.textContent = title;
  card.append(heading);
  for (const row of rows) {
    const line = doc.createElement('p');
    line.textContent = row;
    card.append(line);
  }
  if (image) {
    const qr = doc.createElement('img');
    qr.src = image;
    qr.alt = 'Identificador QR de la tarjeta';
    card.append(qr);
  }
  const footer = doc.createElement('p');
  footer.textContent = 'REBUSKA Puntos · Demostración del hackatón';
  card.append(footer);
  const print = doc.createElement('button');
  print.textContent = 'Imprimir';
  print.onclick = () => paper.print();
  doc.body.append(card, print);
}

function PointForm({ children, label, onSubmit }) {
  const [busy, setBusy] = useState(false);
  return <form className="rb-form" onSubmit={async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      if (await onSubmit(Object.fromEntries(new FormData(form)))) form.reset();
    } finally { setBusy(false); }
  }}>{children}<button className="rb-primary" disabled={busy}>{busy ? 'Guardando…' : label}</button></form>;
}

function PrintCard({ member }) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(member.code, { width: 220, margin: 4, errorCorrectionLevel: 'M' }).then(data => {
      if (active) setQr(data);
    }).catch(() => { if (active) setQr(''); });
    return () => { active = false; };
  }, [member.code]);
  return <div className="rb-point-card">
    <div><strong>Tarjeta de beneficios</strong><p>{member.name}</p><code>{member.code}</code></div>
    {qr && <img src={qr} alt={'QR de la tarjeta ' + member.code} width="104" height="104" />}
    <button className="rb-secondary" type="button" disabled={!qr} onClick={() => printPointDocument(
      'Tarjeta de beneficios', [member.name, member.code, 'Preséntala en el punto de atención. Recupera. Gana. Transforma.'], qr
    )}>Imprimir tarjeta</button>
  </div>;
}

function CatalogAdmin({ rewards, mutate }) {
  return <details className="rb-details"><summary>Patrocinadores, presupuesto e inventario de prueba</summary>
    <PointForm label="Agregar recompensa" onSubmit={fields => mutate('pointCatalog', fields)}>
      <div className="rb-fields">
        <label>Recompensa<input name="name" required maxLength={120} /></label>
        <label>Patrocinador de prueba<input name="sponsor" required maxLength={120} /></label>
        <label>Precio en puntos<input name="cost" type="number" min="1" required /></label>
        <label>Costo unitario simulado (COP)<input name="unitCost" type="number" min="1" required /></label>
        <label>Unidades disponibles<input name="stock" type="number" min="0" required /></label>
        <label>Presupuesto disponible de prueba (COP)<input name="budget" type="number" min="0" required /></label>
      </div>
    </PointForm>
    {rewards.map(reward => <details className="rb-details" key={reward.id}><summary>{reward.name} · {reward.sponsor}</summary>
      <PointForm label="Actualizar disponibilidad" onSubmit={fields => mutate('pointBudget', { ...fields, rewardId: reward.id })}>
        <label>Unidades disponibles<input name="stock" type="number" min="0" required defaultValue={reward.stock} /></label>
        <label>Presupuesto disponible de prueba (COP)<input name="budget" type="number" min="0" required defaultValue={reward.budget} /></label>
      </PointForm>
    </details>)}
  </details>;
}

export default function RebuskaPoints({ state, actor, activeCode, setActiveCode, mutate, go }) {
  const data = pointsData(state);
  const member = memberByCode(state, activeCode);
  const [lookup, setLookup] = useState('');
  const [error, setError] = useState('');
  const operator = actor === 'operator';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const daily = state.reports.filter(report => new Date(report.date).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }) === today);
  const balance = member ? pointsBalance(state, member.code) : 0;
  const entries = data.ledger.filter(entry => entry.code === member?.code);
  const [receipt, setReceipt] = useState(null);
  return <section className="rb-section" aria-label="REBUSKA Puntos">
    <div><h2>REBUSKA Puntos</h2><p>Atención presencial y recompensas de demostración. Los puntos son adicionales al pago por el plástico.</p></div>
    {actor === 'admin' && <>
      <CatalogAdmin rewards={data.rewards} mutate={mutate} />
      <p>{data.members.length} tarjetas emitidas · {data.ledger.filter(entry => entry.points > 0).reduce((sum, entry) => sum + entry.points, 0)} puntos acreditados · {data.ledger.filter(entry => entry.points < 0).length} canjes simulados.</p>
    </>}
    {operator && <>
      <div className="rb-actions">
        <button type="button" className="rb-secondary" onClick={() => go('Mapa de recuperación')}>Consultar oportunidades</button>
        <button type="button" className="rb-secondary" onClick={() => printPointDocument('Reportes de recuperación · ' + today,
          daily.length ? daily.map(report => report.location + ' · ' + (report.material || 'Tipo sin identificar') + ' · ≈ ' + report.kg + ' kg · ' + statuses[report.status] + ' · ' + report.access) : ['Sin reportes de recuperación de hoy.']
        )}>Imprimir reportes del día</button>
      </div>
      <details className="rb-details"><summary>Inscribir reciclador presencialmente</summary>
        <PointForm label="Registrar tarjeta" onSubmit={async fields => {
          const result = await mutate('pointEnroll', fields);
          if (result) { setActiveCode(pointsData(result).members.at(-1).code); setReceipt(null); }
          return result;
        }}>
          <p>Usa un nombre de demostración. En la operación presencial bastará el nombre y el consentimiento. La tarjeta solo contiene un identificador y el nombre impreso.</p>
          <label>Nombre para la tarjeta<input name="name" required minLength={2} maxLength={120} /></label>
          <label className="rb-consent"><input type="checkbox" name="consent" required /> La persona autorizó el registro presencial para gestionar su tarjeta, los puntos y los canjes.</label>
        </PointForm>
      </details>
      <form className="rb-form rb-card" onSubmit={event => {
        event.preventDefault();
        const found = memberByCode(state, lookup);
        if (found?.operator !== actor) { setError('Tarjeta inexistente o fuera de este punto de atención.'); setActiveCode(''); return; }
        setError(''); setActiveCode(found.code); setReceipt(null);
      }}>
        <label>Escanear QR con lector o digitar código<input value={lookup} onChange={event => setLookup(event.target.value)} placeholder="RB-XXXXXXXXXXXX" required autoComplete="off" /></label>
        <button className="rb-secondary">Consultar tarjeta</button>
        {error && <p role="alert">{error}</p>}
      </form>
      {member && <div className="rb-card" key={member.code}>
        <PrintCard member={member} />
        <h3>Saldo disponible: {balance} puntos</h3>
        <div className="rb-actions">
          <button className="rb-secondary" type="button" onClick={() => go('Mercado del plástico')}>Gestionar material y acopios</button>
          <button className="rb-secondary" type="button" onClick={() => { setActiveCode(''); setReceipt(null); }}>Cerrar atención</button>
        </div>
        <details className="rb-details"><summary>Validar participación en jornada ambiental</summary>
          <PointForm label="Acreditar jornada" onSubmit={fields => mutate('pointEvent', { ...fields, code: member.code })}>
            <label>Referencia única de la jornada<input name="reference" required maxLength={120} /></label>
          </PointForm>
        </details>
        <div className="rb-grid">{data.rewards.map(reward => <article className="rb-card" key={reward.id}>
          <h3>{reward.name}</h3><p>{reward.cost} puntos · {reward.sponsor}</p>
          <small>{canRedeem(reward) ? reward.stock + ' unidades simuladas' : 'Sin disponibilidad simulada'}</small>
          {canRedeem(reward) && balance >= reward.cost ? <details className="rb-details"><summary>Preparar canje</summary>
            <Redemption reward={reward} member={member} mutate={mutate} onReceipt={setReceipt} />
          </details> : balance < reward.cost && <small>Faltan {reward.cost - balance} puntos.</small>}
        </article>)}</div>
        {receipt && <button className="rb-secondary" type="button" onClick={() => printEntry(member, receipt)}>Imprimir comprobante de canje</button>}
        <h3>Historial de puntos</h3>
        {!entries.length && <p>La tarjeta aún no tiene movimientos.</p>}
        {entries.map(entry => <div className="rb-between rb-inset" key={entry.id}>
          <span>{entry.concept} · {entry.points > 0 ? '+' : ''}{entry.points} puntos · {entry.date.slice(0, 10)}</span>
          <button type="button" className="rb-secondary" onClick={() => printEntry(member, entry)}>Imprimir movimiento</button>
        </div>)}
      </div>}
    </>}
  </section>;
}

function Redemption({ reward, member, mutate, onReceipt }) {
  const [reference, setReference] = useState('');
  useEffect(() => { setReference(crypto.randomUUID()); }, []);
  return <PointForm label="Registrar canje simulado" onSubmit={async fields => {
    if (!reference) return false;
    const result = await mutate('pointRedeem', { ...fields, rewardId: reward.id, code: member.code, reference });
    if (result) { onReceipt(pointsData(result).ledger.find(entry => entry.reference === reference)); setReference(crypto.randomUUID()); }
    return result;
  }}>
    <label className="rb-consent"><input type="checkbox" name="confirm" required /> La persona presentó la tarjeta y autorizó este canje de prueba.</label>
  </PointForm>;
}

function printEntry(member, entry) {
  printPointDocument('Comprobante de ' + (entry.points > 0 ? 'acumulación' : 'canje'), [
    member.code, entry.concept, entry.points + ' puntos', entry.date.slice(0, 10), 'Referencia: ' + entry.id,
  ]);
}
