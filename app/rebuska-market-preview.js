'use client';

import { useState } from 'react';
import { ArrowRight, BottleWine, Boxes, Factory, Package, Search } from 'lucide-react';

const materials = [
  { id: 'PET', title: 'Botellas transparentes', summary: 'Envases de bebidas y botellas separadas por color.', offer: 'Una organización reúne botellas vacías y registra el peso disponible.', request: 'Una transformadora solicita PET limpio y clasificado por color.', Icon: BottleWine },
  { id: 'PEAD', title: 'Envases rígidos', summary: 'Bidones, canecas y envases rígidos sin residuos.', offer: 'Un centro de acopio prepara un lote de envases rígidos de PEAD.', request: 'Una empresa solicita PEAD separado de otros plásticos.', Icon: Package },
  { id: 'PP', title: 'Tapas y recipientes', summary: 'Tapas y piezas de polipropileno identificadas.', offer: 'Un comercio reúne tapas de PP y detalla el lugar de recogida.', request: 'Una transformadora solicita PP clasificado y sin contaminación.', Icon: Boxes },
];

const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export default function MarketPreview({ query }) {
  const [selected, setSelected] = useState('');
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const rows = materials.filter(item => (!selected || item.id === selected) &&
    terms.every(term => normalize([item.id, item.title, item.summary, item.offer, item.request].join(' ')).includes(term)));

  return <>
    <section className="rb-market-hero">
      <div className="rb-market-hero-copy">
        <span className="rb-path-icon"><Factory size={24} aria-hidden="true" /></span>
        <h1>Mercado del plástico</h1>
        <p>Conecta el plástico recuperado en Cartagena con empresas que pueden volver a utilizarlo como materia prima.</p>
        <div className="rb-actions">
          <a className="rb-primary" href="/cuenta?modo=solicitud">Participar en el mercado <ArrowRight size={18} aria-hidden="true" /></a>
          <a className="rb-secondary" href="/cuenta">Iniciar sesión</a>
        </div>
      </div>
      <img src="/rebuska/plastico-industria.webp" alt="Fardos de botellas clasificadas y preparadas para su aprovechamiento" width="820" height="820" />
    </section>
    <section className="rb-section rb-market-examples" aria-labelledby="rb-market-examples-title">
      <div>
        <h2 id="rb-market-examples-title">Explora los materiales</h2>
        <p>Estos ejemplos muestran qué se puede ofrecer y solicitar. Las ofertas vigentes se consultan con una cuenta aprobada.</p>
      </div>
      <div className="rb-market-filters" aria-label="Filtrar materiales">
        {[['','Todos'], ...materials.map(item => [item.id,item.id])].map(([id, label]) =>
          <button className="rb-secondary" key={label} type="button" aria-pressed={selected === id} onClick={() => setSelected(id)}>{label}</button>)}
      </div>
      {query && <p role="status">Resultados de ejemplo para «{query}».</p>}
      {rows.length ? <div className="rb-market-card-grid">{rows.map(({ id, title, summary, offer, request, Icon }) => <article className="rb-market-material rb-card" key={id} data-material={id}>
        <div className="rb-between"><span className="rb-path-icon"><Icon size={24} aria-hidden="true" /></span><strong className="rb-tag">{id}</strong></div>
        <h3>{title}</h3>
        <p>{summary}</p>
        <dl><dt>Ejemplo de oferta</dt><dd>{offer}</dd><dt>Ejemplo de solicitud</dt><dd>{request}</dd></dl>
      </article>)}</div> : <div className="rb-empty"><Search size={18} aria-hidden="true" /> Ningún ejemplo coincide. Prueba con PET, PEAD, PP o «botellas».</div>}
    </section>
  </>;
}
