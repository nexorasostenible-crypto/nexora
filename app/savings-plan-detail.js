'use client';

import { useState } from 'react';

const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const initialAction = { name: '', rate: '', minutes: '', times: '' };
const positive = value => Number.isFinite(Number(value)) && Number(value) > 0;

export default function SavingsPlanDetail({ service, profile, consumption, days, target, tariff, suggestions }) {
  const [actions, setActions] = useState([initialAction]);
  const [meter, setMeter] = useState({ start: '', current: '', days: '' });
  const energy = service === 'luz';
  const unit = energy ? 'kWh' : 'm³';
  const daily = target / days;
  const goal = consumption - target;
  const estimates = actions.map(action => action.name.trim() && [action.rate, action.minutes, action.times].every(positive)
    ? Number(action.rate) * Number(action.minutes) * Number(action.times) * days / (energy ? 420000 : 7000) : null);
  const total = estimates.reduce((sum, value) => sum + (value ?? 0), 0);
  const checkpoints = Array.from({ length: Math.ceil(days / 7) }, (_, index) => Math.min((index + 1) * 7, days));
  const measured = meter.start !== '' && meter.current !== '' && Number(meter.start) >= 0
    && Number(meter.current) >= Number(meter.start) && positive(meter.days);
  const actualDaily = measured ? (Number(meter.current) - Number(meter.start)) / Number(meter.days) : null;

  function editAction(index, key, value) {
    setActions(current => current.map((action, position) => position === index ? { ...action, [key]: value } : action));
  }

  return <div className="receipt-detail">
    <h3>Cuánto necesitas reducir</h3>
    <p>Pasar de <strong>{number.format(consumption / days)} a {number.format(daily)} {unit} por día</strong> supone ahorrar {number.format(goal)} {unit} durante {days} días.</p>
    <h3>Qué cambiar en {profile === 'Hogar' ? 'tu hogar' : profile === 'Emprendimiento' ? 'tu negocio' : 'tu organización'}</h3>
    <ol>{suggestions.map(action => <li key={action}>{action}</li>)}</ol>
    <details open>
      <summary>Calcula cuánto aporta cada cambio</summary>
      <p>{energy ? 'Usa los vatios (W) medidos o indicados en el equipo. La potencia de la etiqueta da una aproximación y puede sobreestimar el ahorro de equipos que funcionan por ciclos.' : 'Mide cuántos litros salen en un minuto. Estima cuántos minutos evitarías en cada uso.'}</p>
      {actions.map((action, index) => <fieldset key={index}>
        <legend>Acción {index + 1}</legend>
        <label className="receipt-label">{energy ? 'Equipo o cambio' : 'Punto de agua o cambio'}
          <input value={action.name} maxLength={100} placeholder={energy ? 'Ej. Aire acondicionado' : 'Ej. Ducha'} onChange={event => editAction(index, 'name', event.target.value)} />
        </label>
        <div className="receipt-input-grid">
          {[[ 'rate', energy ? 'Potencia (W)' : 'Caudal (L/min)' ], ['minutes', 'Minutos menos por uso'], ['times', 'Veces por semana']].map(([key,label]) => <label className="receipt-label" key={key}>{label}
            <input type="number" min="0" step="any" value={action[key]} onChange={event => editAction(index, key, event.target.value)} />
          </label>)}
        </div>
        {estimates[index] !== null && <p>Aporte estimado en {days} días <strong>{number.format(estimates[index])} {unit}</strong></p>}
      </fieldset>)}
      {actions.length < 3 && <button className="secondary" onClick={() => setActions(current => [...current, initialAction])}>Añadir otro cambio</button>}
      {total > 0 && <p><strong>{number.format(total)} {unit} de ahorro estimado</strong>{tariff !== '' ? ' (' + money.format(total * Number(tariff)) + ' en consumo)' : ''}. {total >= goal ? 'Tus cambios cubrirían la meta.' : 'Aún faltaría reducir ' + number.format(goal - total) + ' ' + unit + ' para llegar a la meta.'} Suma solo cambios que no se superpongan.</p>}
    </details>
    <details open>
      <summary>Seguimiento con el medidor</summary>
      <p>Anota la lectura inicial. Los valores de la tabla son el consumo acumulado desde esa lectura.</p>
      <table className="receipt-checkpoints"><thead><tr><th scope="col">Día</th><th scope="col">Meta acumulada ({unit})</th></tr></thead>
        <tbody>{checkpoints.map(day => <tr key={day}><td>{day}</td><td>{number.format(daily * day)}</td></tr>)}</tbody>
      </table>
      <div className="receipt-input-grid">
        {[[ 'start', 'Lectura inicial' ], ['current', 'Lectura actual'], ['days', 'Días entre lecturas']].map(([key,label]) => <label className="receipt-label" key={key}>{label}
          <input type="number" min="0" step="any" value={meter[key]} onChange={event => setMeter(current => ({...current, [key]:event.target.value}))} />
        </label>)}
      </div>
      {measured && <p>Tu ritmo es de <strong>{number.format(actualDaily)} {unit}/día</strong>. {actualDaily <= daily ? 'Vas dentro de la meta.' : 'Vas ' + number.format(actualDaily - daily) + ' ' + unit + '/día por encima de la meta. Revisa primero qué cambio puedes aplicar más días a la semana.'}</p>}
    </details>
  </div>;
}
