'use client';

import { useState } from 'react';
import { Handshake, Search } from 'lucide-react';
import { findPartners } from '../lib/partner-catalog.mjs';

const statuses = ['Por contactar', 'Contactado', 'En evaluación', 'Acuerdo activo', 'Cerrado'];
const blank = { organization: '', role: '', location: '', contact: '', status: statuses[0], agreement: '', followUp: '', aspect: '', control: '', evidence: '' };
const basics = [
  ['organization', 'Organización', 150, true],
  ['role', '¿Cómo podría ayudarte?', 180],
  ['location', 'Municipio o zona', 150],
  ['contact', 'Nombre, correo o teléfono de contacto del aliado', 240],
];
const environmentalFields = [
  ['aspect', '¿Qué efecto tendría la colaboración en el ambiente?', 'Ej. Generación de residuos y riesgo de contaminación durante el transporte.'],
  ['control', '¿Cómo evitarías daños y qué requisitos debes revisar?', 'Ej. Separación en origen, condiciones de transporte y permisos aplicables.'],
  ['evidence', '¿Qué dato guardarías para demostrar el avance?', 'Ej. Registro de entregas y kg aprovechados al mes.'],
];

export default function Connections({ initiative = {}, drafts = {}, updateDraft, saveConnection, catalogOnly = false }) {
  const [editing, setEditing] = useState('new');
  const [filter, setFilter] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogLocation, setCatalogLocation] = useState('');
  const [browseAll, setBrowseAll] = useState(false);
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');
  const [environmentOpen, setEnvironmentOpen] = useState(false);
  const connections = initiative.connections || [];
  const suggestions = findPartners(initiative, { query: catalogQuery, location: catalogLocation, all: catalogOnly || browseAll });
  const catalogSaved = new Set(connections.map(item => item.catalogId).filter(Boolean));
  const existing = connections.find(item => item.id === editing);
  const draft = { ...blank, ...existing, ...drafts[editing] };
  const query = filter.trim().toLocaleLowerCase('es');
  const matching = connections.filter(item =>
    (!status || item.status === status) &&
    [item.organization, item.role, item.location].some(value => value?.toLocaleLowerCase('es').includes(query)),
  );

  function submit(event) {
    event.preventDefault();
    const cleaned = Object.fromEntries(Object.keys(blank).map(key => [key, draft[key].trim()]));
    if (!cleaned.organization) {
      setNotice('Escribe el nombre de la organización.');
      return;
    }
    const connection = { ...existing, ...cleaned, id: existing?.id || crypto.randomUUID() };
    saveConnection(connection, editing);
    setEditing('new');
    setNotice('Puedes volver a ver este aliado en tu proyecto desde Mi ecosistema.');
  }

  return <div className="connections">
    <section id="partner-catalog">
      <h2>Portafolio de aliados</h2>
      <p>REBUSKA busca coincidencias en un directorio inicial, con cobertura principalmente en Cartagena. Puedes consultar la fuente de cada opción y confirmar si puede ayudarte.</p>
      <div className="fields">
        <label>Buscar en el portafolio<input value={catalogQuery} onChange={event => setCatalogQuery(event.target.value)} placeholder="Nombre o tipo de ayuda" /></label>
        <label>Ciudad o zona<input value={catalogLocation} onChange={event => setCatalogLocation(event.target.value)} placeholder="Ej. Cartagena" /></label>
      </div>
      {!catalogOnly && <div className="connection-actions">
        <button type="button" className="secondary" aria-pressed={!browseAll} onClick={() => setBrowseAll(false)}>Sugeridos para mi reto</button>
        <button type="button" className="secondary" aria-pressed={browseAll} onClick={() => setBrowseAll(true)}>Ver todos</button>
      </div>}
      {suggestions.length === 0 && <p>No encontramos aliados para esos filtros en el portafolio. Puedes cambiar la búsqueda o registrar uno por tu cuenta.</p>}
      {suggestions.length > 0 && <div className="result-grid">{suggestions.map(partner => <article key={partner.id}>
        <div className="mode">{partner.score > 0 ? 'Relacionado con tu reto' : partner.categories.length === 0 ? 'Orientación empresarial' : 'Del portafolio'}</div>
        <h3>{partner.name}</h3>
        <p>{partner.location} · {partner.role}</p>
        <p>{partner.evidence}</p>
        <p><strong>Qué preguntar.</strong> {partner.next}</p>
        <p><a href={partner.url} target="_blank" rel="noreferrer">Consultar fuente · {partner.source}</a></p>
        {!catalogOnly && <button type="button" className="secondary" disabled={catalogSaved.has(partner.id)} onClick={() => {
          if (catalogSaved.has(partner.id)) return;
          saveConnection({
            ...blank, id: crypto.randomUUID(), catalogId: partner.id, sourceUrl: partner.url,
            sourceLabel: partner.source, organization: partner.name, location: partner.location,
            role: partner.role, agreement: partner.next,
          });
          setNotice(`${partner.name} se agregó a los aliados del proyecto.`);
        }}>{catalogSaved.has(partner.id) ? 'Ya está en tu proyecto' : 'Agregar a mi proyecto'}</button>}
      </article>)}</div>}
    </section>

    {!catalogOnly && <>
    <section>
      <h2>Otros tipos de aliados que puedes buscar</h2>
      <p>Elige un tipo de aliado para empezar. Después puedes anotar el nombre de una organización de tu zona.</p>
      <div className="connection-profiles">{initiative.result.partners.map((partner, index) =>
        <button type="button" className="secondary" key={index} onClick={() => {
          setEditing('new');
          updateDraft('new', { role: partner });
          setNotice(`Rol sugerido: ${partner}.`);
        }}><Handshake size={16} aria-hidden="true" />{partner}</button>)}</div>
    </section>

    <section>
      <h2 id="connection-form">{existing ? 'Editar aliado' : 'Registrar aliado'}</h2>
      <form onSubmit={submit}>
        <div className="fields">
          {basics.map(([key, label, maxLength, required]) => <label key={key}>{label}
            <input value={draft[key]} maxLength={maxLength} required={required}
              onChange={event => updateDraft(editing, { [key]: event.target.value })} />
          </label>)}
          <label>Estado de la relación<select value={draft.status} onChange={event => updateDraft(editing, { status: event.target.value })}>
            {statuses.map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>Próximo seguimiento<input type="date" value={draft.followUp} onChange={event => updateDraft(editing, { followUp: event.target.value })} /></label>
          <label className="connection-wide">¿Qué acordaron o qué harás después?<textarea value={draft.agreement} maxLength={2500}
            onChange={event => updateDraft(editing, { agreement: event.target.value })} /></label>
        </div>
        <details className="environment-review" open={environmentOpen}
          onToggle={event => setEnvironmentOpen(event.currentTarget.open)}>
          <summary>Cómo cuidar el ambiente en esta colaboración</summary>
          <p>Puedes usar estas preguntas para orientar el trabajo de tu empresa según ISO 14001:2026. Es una norma que ayuda a las organizaciones a planear, medir y mejorar cómo cuidan el ambiente.</p>
          <div className="fields">{environmentalFields.map(([key, label, placeholder]) => <label key={key}>{label}
            <textarea value={draft[key]} placeholder={placeholder} maxLength={1500} onChange={event => updateDraft(editing, { [key]: event.target.value })} />
          </label>)}</div>
          <a href="https://www.iso.org/news/2026/04/iso-14001-2026-published" target="_blank" rel="noreferrer">Referencia oficial de ISO</a>
        </details>
        <div className="connection-actions">
          <button className="primary">{existing ? 'Guardar cambios' : 'Guardar aliado'}</button>
          {existing && <button className="secondary" type="button" onClick={() => setEditing('new')}>Volver al nuevo registro</button>}
        </div>
      </form>
      {notice && <p role="status">{notice}</p>}
    </section>

    <section>
      <h2 id="saved-partners">Aliados de esta iniciativa</h2>
      {connections.length > 0 ? <>
        <div className="fields">
          <label>Buscar aliado<span className="connection-filter"><Search size={17} aria-hidden="true" /><input value={filter} onChange={event => setFilter(event.target.value)} placeholder="Organización, rol o municipio" /></span></label>
          <label>Filtrar por estado<select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Todos</option>{statuses.map(value => <option key={value}>{value}</option>)}
          </select></label>
        </div>
        {matching.length === 0 && <p>No hay coincidencias con los filtros.</p>}
        <div className="result-grid">{matching.map(item => <article key={item.id}>
          <div className="mode">{item.status}</div>
          <h3>{item.organization}</h3>
          {(item.role || item.location) && <p>{[item.role, item.location].filter(Boolean).join(' · ')}</p>}
          {item.contact && <p>{item.contact}</p>}
          {item.sourceUrl && <p><a href={item.sourceUrl} target="_blank" rel="noreferrer">Consultar fuente · {item.sourceLabel}</a></p>}
          {item.agreement && <p>{item.agreement}</p>}
          {item.followUp && <p>Próximo seguimiento: <time dateTime={item.followUp}>{item.followUp}</time></p>}
          {environmentalFields.some(([key]) => item[key]) && <details><summary>Revisión ambiental registrada</summary>
            <dl>{environmentalFields.filter(([key]) => item[key]).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{item[key]}</dd></div>)}</dl>
          </details>}
          <button className="secondary" type="button" onClick={() => {
            setEditing(item.id);
            setNotice('');
            document.getElementById('connection-form')?.scrollIntoView({ block: 'start' });
          }}>Editar aliado</button>
        </article>)}</div>
      </> : <p>Los aliados que registres aparecerán aquí.</p>}
    </section>
    </>}
  </div>;
}
