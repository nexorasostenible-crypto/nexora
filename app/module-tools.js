'use client';

import { useState } from 'react';
import { project } from '../lib/motor.mjs';
import { Activity, ArrowRight, BarChart3, Droplets, Factory, Handshake, Layers3, Leaf, Recycle, Search, Truck, Users, Zap } from 'lucide-react';

const moduleInfo = {
  Buscar: [Search, 'Encuentra oportunidades en lo que hoy se desperdicia.', 'buscar'],
  Generar: [Layers3, 'Elige una idea y conviértela en un plan que puedas poner en práctica.', 'generar'],
  Conectar: [Handshake, 'Encuentra quién puede ayudarte y organiza tus contactos y acuerdos.', 'conectar'],
  Simular: [BarChart3, 'Compara qué podrías aprovechar, ahorrar o recuperar antes de decidir.', 'simular'],
  Monitorear: [Activity, 'Registra lo que lograste y mira cuánto falta para cumplir tu meta.', 'monitorear'],
};

export const topics = [
  [Zap, 'Energía', 'Quiero reducir el consumo de electricidad y aprovechar mejor la energía.'],
  [Recycle, 'Economía circular', 'Quiero encontrar un nuevo uso para los materiales o residuos que se generan.'],
  [Droplets, 'Agua', 'Quiero identificar dónde se pierde agua y cómo podemos ahorrar o reutilizarla.'],
  [Factory, 'Productividad', 'Quiero reducir desperdicios y mejorar un proceso sin aumentar el consumo de recursos.'],
  [Truck, 'Transporte sostenible', 'Quiero organizar mejor las rutas y entregas para reducir el consumo de combustible.'],
  [Users, 'Impacto social', 'Quiero incluir a más personas de mi comunidad en una iniciativa sostenible y medir su participación.'],
];

export function ModuleHeader({ view }) {
  const entry = moduleInfo[view];
  if (!entry) return null;
  const [Icon, description, variant] = entry;
  return <header className={`module-banner module-${variant}`}>
    <div><h1>{view}</h1><p>{description}</p></div>
    <span className="module-illustration" aria-hidden="true"><Icon size={57} strokeWidth={1.15} /></span>
  </header>;
}

export function SearchTopics({ onChoose }) {
  return <section className="panel module-section">
    <h2>Explora por tema</h2>
    <div className="module-option-grid">{topics.map(([Icon, title, prompt]) => <button key={title} type="button" className="module-option" onClick={() => onChoose(prompt)}>
      <span className="module-option-icon"><Icon size={21} aria-hidden="true" /></span><strong>{title}</strong><ArrowRight size={16} aria-hidden="true" />
    </button>)}</div>
  </section>;
}

export function StartGenerating({ onNew, onExample, busy }) {
  return <section className="panel module-section">
    <h2>¿Por dónde quieres empezar?</h2>
    <div className="module-option-grid">
      <button className="module-option" onClick={onNew}><span className="module-option-icon"><Search size={21} /></span>
        <span><strong>Contar mi reto</strong><small>Recibe ideas para tu propio caso.</small></span><ArrowRight size={16} /></button>
      <button className="module-option" disabled={busy} onClick={onExample}><span className="module-option-icon"><Leaf size={21} /></span>
        <span><strong>{busy ? 'Abriendo ejemplo…' : 'Probar con el hotel'}</strong><small>Explora ideas para convertir restos de comida en abono.</small></span><ArrowRight size={16} /></button>
    </div>
  </section>;
}

const amounts = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

const impactInputs = [
  ['volume', 'Material disponible al mes', 2500, 10, 'kg'],
  ['rate', 'Porcentaje que podrías aprovechar', 100, 1, '%'],
  ['saving', 'Valor por cada kilo aprovechado', 2500, 50, 'COP'],
];

export function ImpactDemo() {
  const [inputs, setInputs] = useState({ volume: 500, rate: 60, saving: 800 });
  const { recovered, net: gross } = project({ ...inputs, cost: 0, participants: 0 });
  return <section className="panel module-section impact-demo">
    <h2>REBUSKA Impact</h2>
    <p>Mueve los controles y mira cómo cambia el resultado antes de poner en marcha una idea.</p>
    <div className="impact-sliders">{impactInputs.map(([key, label, max, step, unit]) => <div key={key}>
      <label htmlFor={`impact-${key}`}>{label}</label>
      <output>{unit === 'COP' ? pesos.format(inputs[key]) : `${amounts.format(inputs[key])} ${unit}`}</output>
      <input id={`impact-${key}`} type="range" min={0} max={max} step={step} value={inputs[key]}
        onChange={event => setInputs(previous => ({ ...previous, [key]: event.target.valueAsNumber }))} />
    </div>)}</div>
    <div className="result-grid">
      <article><h3>Material aprovechado al año</h3><strong>{amounts.format(recovered * 12)} kg</strong></article>
      <article><h3>Valor estimado al mes</h3><strong>{pesos.format(gross)}</strong></article>
      <article><h3>Valor estimado al año</h3><strong>{pesos.format(gross * 12)}</strong></article>
    </div>
    <p>Ejemplo en pesos colombianos, antes de gastos. La proyección anual supone que mantienes el mismo ritmo cada mes.</p>
  </section>;
}

export function ScenarioHistory({ scenarios = [], onReuse }) {
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  if (!scenarios.length) return null;
  const validChoice = (id, alternate) => scenarios.some(item => item.id === id) ? id : alternate;
  const firstId = validChoice(first, scenarios.at(-2)?.id || scenarios.at(-1).id);
  const secondId = validChoice(second, scenarios.at(-1).id);
  const options = scenarios.map((item, index) => <option value={item.id} key={item.id}>Escenario {index + 1}</option>);
  const compared = scenarios.length > 1 && firstId !== secondId
    ? [firstId, secondId].map(id => scenarios.find(item => item.id === id))
    : [];
  return <section className="module-section">
    <h2>Simulaciones guardadas</h2>
    {scenarios.length > 1 && <>
      <div className="fields">
        <label>Comparar escenario<select value={firstId} onChange={event => setFirst(event.target.value)}>{options}</select></label>
        <label>Con escenario<select value={secondId} onChange={event => setSecond(event.target.value)}>{options}</select></label>
      </div>
      {compared.length ? <div className="module-table-wrap"><table className="module-table">
        <caption>Comparación de estimaciones mensuales</caption>
        <thead><tr><th scope="col">Resultado</th>{compared.map(item => <th scope="col" key={item.id}>Escenario {scenarios.indexOf(item) + 1}</th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">Recurso aprovechado (ver unidad)</th>{compared.map(item => <td key={item.id}>{amounts.format(item.estimate.recovered)} {item.scenario?.unit || 'kg'}</td>)}</tr>
          <tr><th scope="row">Dinero disponible</th>{compared.map(item => <td key={item.id}>{pesos.format(item.estimate.net)}</td>)}</tr>
          <tr><th scope="row">Personas participantes</th>{compared.map(item => <td key={item.id}>{amounts.format(item.estimate.participants)}</td>)}</tr>
        </tbody>
      </table></div> : <p>Elige dos escenarios distintos para compararlos.</p>}
    </>}
    <details><summary>Retomar un escenario</summary><ul className="scenario-reuse">{scenarios.map((item, index) =>
      <li key={item.id}><span>Escenario {index + 1} · {amounts.format(item.estimate.recovered)} kg al mes</span>
        <button className="secondary" type="button" onClick={() => onReuse(item.scenario)}>Cargar números</button>
      </li>)}</ul></details>
  </section>;
}

export function ProgressOverview({ records }) {
  if (!records.length) return null;
  const latest = records[0];
  const percent = Math.round(latest.actual / latest.target * 100);
  return <section className="module-progress" aria-label="Resumen de avances">
    <div><span>Último registro</span><strong>{amounts.format(latest.actual)} {latest.unit || 'kg'}</strong></div>
    <div><span>Meta de ese registro</span><strong>{amounts.format(latest.target)} {latest.unit || 'kg'}</strong></div>
    <div><span>Avance frente a la meta</span><strong>{percent} %</strong><progress aria-label="Porcentaje de la meta" value={Math.min(percent, 100)} max={100} /></div>
  </section>;
}
