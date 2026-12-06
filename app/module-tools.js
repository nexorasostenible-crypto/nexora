'use client';

import { useState } from 'react';
import { Activity, ArrowRight, BarChart3, Droplets, Handshake, Layers3, Leaf, Recycle, Search, Zap } from 'lucide-react';

const moduleInfo = {
  Buscar: [Search, 'Encuentra oportunidades en lo que hoy se desperdicia.', 'buscar'],
  Generar: [Layers3, 'Elige una idea y conviértela en un plan que puedas poner en práctica.', 'generar'],
  Conectar: [Handshake, 'Encuentra quién puede ayudarte y organiza tus contactos y acuerdos.', 'conectar'],
  Simular: [BarChart3, 'Compara qué podrías aprovechar, ahorrar o recuperar antes de decidir.', 'simular'],
  Monitorear: [Activity, 'Registra lo que lograste y mira cuánto falta para cumplir tu meta.', 'monitorear'],
};

const topics = [
  [Leaf, 'Restos de comida', 'En mi espacio sobran restos de comida. Quiero saber cómo puedo separarlos y aprovecharlos.'],
  [Recycle, 'Empaques y materiales', 'En mi espacio usamos empaques de plástico y cartón. Quiero reducir lo que desechamos.'],
  [Droplets, 'Consumo de agua', 'En mi espacio gastamos mucha agua. Quiero identificar dónde se pierde y cómo reducir el consumo.'],
  [Zap, 'Calor y energía', 'En mi espacio se pierde calor de los equipos. Quiero explorar cómo volver a aprovecharlo.'],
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
          <tr><th scope="row">Material aprovechado</th>{compared.map(item => <td key={item.id}>{amounts.format(item.estimate.recovered)} kg</td>)}</tr>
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
    <div><span>Último registro</span><strong>{amounts.format(latest.actual)} kg</strong></div>
    <div><span>Meta de ese registro</span><strong>{amounts.format(latest.target)} kg</strong></div>
    <div><span>Avance frente a la meta</span><strong>{percent} %</strong><progress aria-label="Porcentaje de la meta" value={Math.min(percent, 100)} max={100} /></div>
  </section>;
}
