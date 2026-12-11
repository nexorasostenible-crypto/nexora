import { CreditCard, Gift } from 'lucide-react';
import { canRedeem, pointRates, pointsBalance, pointsData } from '../lib/rebuska-points.mjs';

const points = new Intl.NumberFormat('es-CO');
const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' });
const rules = [
  ['Por cada kilo verificado en la entrega', pointRates.kg],
  ['Por recuperar un punto reportado', pointRates.recovery],
  ['Por lote con clasificación confirmada', pointRates.sorting],
  ['Por acopio colaborativo verificado', pointRates.pool],
  ['Por jornada ambiental validada', pointRates.event],
];

export default function RecyclerBenefits({ state }) {
  const data = pointsData(state);
  const card = data.members[0];
  const balance = card ? pointsBalance(state, card.code) : null;
  const available = data.rewards.filter(canRedeem);
  const ledger = card ? data.ledger.filter(entry => entry.code === card.code) : [];

  return <section className="rb-section rb-recycler-benefits" aria-labelledby="rb-recycler-benefits">
    <div className="rb-between"><h2 id="rb-recycler-benefits">REBUSKA Puntos</h2></div>
    <section className="rb-card rb-points-wallet">
      <CreditCard size={23} aria-hidden="true" />
      <div><h3>Mi saldo</h3>
        {card ? <><p className="rb-wallet-balance">{points.format(balance)} puntos</p><small>Tarjeta {card.code}</small></> :
          <p>Si ya tienes tarjeta, preséntala en un punto REBUSKA y pide que la vinculen al correo de tu cuenta. También puedes consultar tu saldo allí con el QR.</p>}
      </div>
    </section>
    <section className="rb-section">
      <h3>Recompensas disponibles</h3>
      {!available.length ? <p className="rb-empty">Por ahora no hay recompensas disponibles para canje.</p> :
        <div className="rb-grid">{available.map(reward => <article className="rb-card" key={reward.id}>
          <Gift size={22} aria-hidden="true" />
          <h3>{reward.name}</h3><p>{points.format(reward.cost)} puntos · {reward.stock} disponibles</p>
          <small>Patrocina {reward.sponsor}</small>
          {card && <p>{balance >= reward.cost ? 'Puedes canjearla en tu punto REBUSKA.' : 'Te faltan ' + points.format(reward.cost - balance) + ' puntos.'}</p>}
        </article>)}</div>}
    </section>
    {card && <section className="rb-section">
      <h3>Movimientos de mi tarjeta</h3>
      {!ledger.length ? <p className="rb-empty">Tu tarjeta todavía no tiene movimientos.</p> :
        <ul className="rb-wallet-ledger">{ledger.map(item => <li key={item.id}>
          <span>{item.concept} <small>{date.format(new Date(item.date))}</small></span>
          <strong>{item.points > 0 ? '+' : ''}{points.format(item.points)} puntos</strong>
        </li>)}</ul>}
    </section>}
    <details className="rb-details"><summary>Cómo ganas puntos</summary>
      <ul>{rules.map(([label, value]) => <li key={label}>{label} · <strong>{value} puntos</strong></li>)}</ul>
      <p>El canje se confirma presencialmente con tu tarjeta.</p>
    </details>
  </section>;
}
