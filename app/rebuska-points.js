'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import CardQRReader from './rebuska-qr-reader';
import { BenefitsCard, cardArtwork } from './rebuska-benefits-card';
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
  footer.textContent = 'REBUSKA Puntos';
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

function printBenefitsCard(member, qr) {
  const paper = window.open('', '_blank', 'popup,width=640,height=550');
  if (!paper) { window.alert('Habilita las ventanas emergentes para imprimir la tarjeta.'); return; }
  paper.opener = null;
  const doc = paper.document;
  doc.title = 'Tarjeta REBUSKA Puntos';
  const node = (tag, text, className) => {
    const element = doc.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const style = node('style', 'body{font:16px system-ui;margin:20px;color:#12362c}article{width:420px;max-width:100%;border:1px solid #72917d;border-radius:12px;overflow:hidden;break-inside:avoid}header{position:relative;background:#063a2c;color:white;overflow:hidden;height:96px}header img{width:100%;height:100%;object-fit:cover}header div{position:absolute;inset:0;display:grid;align-content:center;gap:4px;padding:10px 14px;background:linear-gradient(90deg,#063a2cee,transparent 80%)}section{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;gap:8px}section div{display:grid;gap:4px;overflow-wrap:anywhere}section img{width:70px;height:70px;flex:none}footer{padding:5px 14px;background:#deeee3;font-size:11px;font-weight:700}button{margin-top:14px}@media print{body{margin:0}article{width:85.6mm;print-color-adjust:exact;-webkit-print-color-adjust:exact}header{height:65px}section{padding:6px 10px}section img{width:54px;height:54px}section div,header span{font-size:11px}button{display:none}}');
  doc.head.append(style);
  const article = node('article');
  const header = node('header');
  const artwork = node('img');
  artwork.src = new URL(cardArtwork, window.location.origin).href;
  artwork.alt = '';
  const brand = node('div');
  brand.append(node('strong', 'REBUSKA Puntos'), node('span', 'Tarjeta de beneficios'));
  header.append(artwork, brand);
  const holder = node('section');
  const name = node('div');
  name.append(node('span', 'Reciclador'), node('strong', member.name), node('code', member.code));
  const qrImage = node('img');
  qrImage.src = qr;
  qrImage.alt = 'QR identificador de la tarjeta';
  holder.append(name, qrImage);
  article.append(header, holder, node('footer', 'Lo que tienes vale. · Cartagena de Indias'));
  const button = node('button', 'Imprimir tarjeta');
  button.onclick = () => paper.print();
  doc.body.append(article, button);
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
    <BenefitsCard name={member.name} code={member.code} qr={qr} />
    <div className="rb-actions">
      <button className="rb-primary" type="button" disabled={!qr} onClick={() => printBenefitsCard(member, qr)}>Imprimir tarjeta</button>
      {qr && <a className="rb-secondary" href={qr} download={member.code + '.png'}>Descargar QR</a>}
    </div>
  </div>;
}

function CatalogAdmin({ rewards, mutate }) {
  return <details className="rb-details"><summary>Catálogo, patrocinadores e inventario</summary>
    <PointForm label="Agregar recompensa" onSubmit={fields => mutate('pointCatalog', fields)}>
      <div className="rb-fields">
        <label>Recompensa<input name="name" required maxLength={120} /></label>
        <label>Patrocinador<input name="sponsor" required maxLength={120} /></label>
        <label>Precio en puntos<input name="cost" type="number" min="1" required /></label>
        <label>Costo unitario (COP)<input name="unitCost" type="number" min="1" required /></label>
        <label>Unidades disponibles<input name="stock" type="number" min="0" required /></label>
        <label>Presupuesto disponible (COP)<input name="budget" type="number" min="0" required /></label>
      </div>
    </PointForm>
    {rewards.map(reward => <details className="rb-details" key={reward.id}><summary>{reward.name} · {reward.sponsor}</summary>
      <PointForm label="Actualizar disponibilidad" onSubmit={fields => mutate('pointBudget', { ...fields, rewardId: reward.id })}>
        <label>Unidades disponibles<input name="stock" type="number" min="0" required defaultValue={reward.stock} /></label>
        <label>Presupuesto disponible (COP)<input name="budget" type="number" min="0" required defaultValue={reward.budget} /></label>
      </PointForm>
    </details>)}
  </details>;
}

export default function RebuskaPoints({ area, state, actor, operatorId, activeCode, setActiveCode, mutate, go }) {
  const data = pointsData(state);
  const member = memberByCode(state, activeCode);
  const [lookup, setLookup] = useState('');
  const [draftName, setDraftName] = useState('');
  const [error, setError] = useState('');
  const operator = actor === 'operator';
  const adminCards = actor === 'admin' && area === 'cards';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const daily = state.reports.filter(report => new Date(report.date).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }) === today);
  const balance = member ? pointsBalance(state, member.code) : 0;
  const entries = data.ledger.filter(entry => entry.code === member?.code);
  const [receipt, setReceipt] = useState(null);
  function consult(code) {
    const found = memberByCode(state, code);
    if (!found || (!adminCards && found.operator !== operatorId)) {
      setError('Tarjeta inexistente o fuera de este punto de atención.');
      setActiveCode('');
      return;
    }
    setLookup(found.code);
    setError('');
    setActiveCode(found.code);
    setReceipt(null);
  }

  return <section className="rb-section" aria-label="REBUSKA Puntos">
    <div><h2>{adminCards ? 'Emisión y consulta de tarjetas' : 'REBUSKA Puntos'}</h2><p>{adminCards ? 'Emite una tarjeta con QR y asígnala al punto que atenderá al reciclador. Puedes consultar y reimprimir tarjetas existentes.' : 'Atención presencial y recompensas patrocinadas. Los puntos son adicionales al pago por el plástico.'}</p></div>
    {actor === 'admin' && !adminCards && <>
      <CatalogAdmin rewards={data.rewards} mutate={mutate} />
      <p>{data.members.length} tarjetas emitidas · {data.ledger.filter(entry => entry.points > 0).reduce((sum, entry) => sum + entry.points, 0)} puntos acreditados · {data.ledger.filter(entry => entry.points < 0).length} canjes registrados.</p>
    </>}
    {(operator || adminCards) && <>
      {operator && <div className="rb-actions">
        <button type="button" className="rb-secondary" onClick={() => go('Mapa de recuperación')}>Consultar oportunidades</button>
        <button type="button" className="rb-secondary" onClick={() => printPointDocument('Reportes de recuperación · ' + today,
          daily.length ? daily.map(report => report.location + ' · ' + (report.material || 'Tipo sin identificar') + ' · ' + (report.kg == null ? 'Peso por estimar' : '≈ ' + report.kg + ' kg') + ' · ' + statuses[report.status] + ' · ' + report.access) : ['Sin reportes de recuperación de hoy.']
        )}>Imprimir reportes del día</button>
      </div>}
      <section className="rb-card rb-card-issuer" aria-labelledby="rb-issue-title">
        <div className="rb-card-issuer-entry">
          <h3 id="rb-issue-title">Generar tarjeta con QR</h3>
          <PointForm label="Emitir tarjeta" onSubmit={async fields => {
            const result = await mutate('pointEnroll', fields);
            if (result) {
              const issued = pointsData(result).members.at(-1);
              setActiveCode(issued.code);
              setReceipt(null);
              setDraftName('');
            }
            return result;
          }}>
            {adminCards && <label>Correo del operador a cargo<input name="operatorEmail" type="email" required maxLength={254} /></label>}
            <label>Nombre del reciclador<input name="name" value={draftName} onChange={event => setDraftName(event.target.value)} required minLength={2} maxLength={120} /></label>
            <label className="rb-consent"><input type="checkbox" name="consent" required /> La persona autorizó el registro de su tarjeta, puntos y canjes.</label>
          </PointForm>
        </div>
        <div className="rb-card-issuer-preview">
          <h3>Vista previa de la tarjeta</h3>
          <BenefitsCard name={draftName.trim() || 'Nombre del reciclador'} code="Pendiente de emisión" draft />
          <small>El QR único se genera al emitir la tarjeta.</small>
        </div>
      </section>
      <div className="rb-card">
        <h3>Consultar identificación del reciclador</h3>
        <CardQRReader onRead={consult} />
        <form className="rb-form" onSubmit={event => { event.preventDefault(); consult(lookup); }}>
          <label>Código de la tarjeta<input value={lookup} onChange={event => setLookup(event.target.value)} placeholder="RB-XXXXXXXXXXXX" required autoComplete="off" /></label>
          <button className="rb-secondary">Consultar por código</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
      {member && <div className="rb-card" key={member.code}>
        <h3>Perfil del reciclador</h3>
        <PrintCard member={member} />
        <h3>Saldo disponible: {balance} puntos</h3>
        {operator && (member.linked ? <p>Tarjeta vinculada a la cuenta del reciclador.</p> : <details className="rb-details"><summary>Vincular cuenta para consultar el saldo</summary>
          <PointForm label="Vincular tarjeta" onSubmit={fields => mutate('pointLinkAccount', { ...fields, code: member.code })}>
            <label>Correo registrado del reciclador<input name="recyclerEmail" type="email" required maxLength={254} /></label>
            <label className="rb-consent"><input name="confirm" type="checkbox" required /> El titular presentó su tarjeta y autorizó vincularla a ese correo.</label>
          </PointForm>
        </details>)}
        {operator && <>
        <div className="rb-actions">
          <button className="rb-secondary" type="button" onClick={() => go('Mercado del plástico')}>Gestionar material y acopios</button>
          <button className="rb-secondary" type="button" onClick={() => { setActiveCode(''); setReceipt(null); }}>Cerrar atención</button>
        </div>
        <details className="rb-details"><summary>Validar participación en jornada ambiental</summary>
          <PointForm label="Acreditar jornada" onSubmit={fields => mutate('pointEvent', { ...fields, code: member.code })}>
            <label>Referencia única de la jornada<input name="reference" required maxLength={120} /></label>
          </PointForm>
        </details>
        <div className="rb-grid">{!data.rewards.length && <p>Aún no hay recompensas financiadas disponibles.</p>}{data.rewards.map(reward => <article className="rb-card" key={reward.id}>
          <h3>{reward.name}</h3><p>{reward.cost} puntos · {reward.sponsor}</p>
          <small>{canRedeem(reward) ? reward.stock + ' unidades disponibles' : 'Sin disponibilidad'}</small>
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
        </>}
      </div>}
    </>}
  </section>;
}

function Redemption({ reward, member, mutate, onReceipt }) {
  const [reference, setReference] = useState('');
  useEffect(() => { setReference(crypto.randomUUID()); }, []);
  return <PointForm label="Registrar canje" onSubmit={async fields => {
    if (!reference) return false;
    const result = await mutate('pointRedeem', { ...fields, rewardId: reward.id, code: member.code, reference });
    if (result) { onReceipt(pointsData(result).ledger.find(entry => entry.reference === reference)); setReference(crypto.randomUUID()); }
    return result;
  }}>
    <label className="rb-consent"><input type="checkbox" name="confirm" required /> La persona presentó la tarjeta y autorizó este canje.</label>
  </PointForm>;
}

function printEntry(member, entry) {
  printPointDocument('Comprobante de ' + (entry.points > 0 ? 'acumulación' : 'canje'), [
    member.code, entry.concept, entry.points + ' puntos', entry.date.slice(0, 10), 'Referencia: ' + entry.id,
  ]);
}
