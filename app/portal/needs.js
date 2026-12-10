'use client';

import {useEffect, useRef, useState} from 'react';
import {ArrowRight, ClipboardList, Plus, Search} from 'lucide-react';
import {getSupabase} from '../../lib/supabase';

const categories = ['Residuos y materiales','Agua','Energía','Compras y proveedores','Otra'];
const priorities = ['Alta','Media','Baja'];
const normalize = value => (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export function needDetails(text = '') {
  const parsed = (text || '').match(/^(.*?)\n\nFicha de la necesidad\nTema: ([^\n]+)\nPrioridad: ([^\n]+)\nResultado esperado: ([\s\S]+)$/s);
  if (!parsed || !categories.includes(parsed[2]) || !priorities.includes(parsed[3])) return {description:text};
  return {description:parsed[1],category:parsed[2],priority:parsed[3],goal:parsed[4] === 'Por definir' ? '' : parsed[4]};
}

export default function NeedsPanel({projects, onOpenPlan, onSaved, openRequest}) {
  const [query,setQuery] = useState('');
  const [status,setStatus] = useState('all');
  const [editing,setEditing] = useState(Boolean(openRequest));
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const titleInput = useRef(null);
  const launch = useRef(null);

  useEffect(()=>{
    if (openRequest) setEditing(true);
  },[openRequest]);

  useEffect(()=>{
    if (editing) titleInput.current?.focus();
  },[editing,openRequest]);

  const items = projects.map(project=>({
    ...project,...needDetails(project.summary),
    example:project.challenge?.startsWith('Ejemplo · '),
    title:project.challenge?.replace(/^Ejemplo · /,''),
    planned:Boolean(project.actionPlan || project.solution?.detail),
  }));
  const search = normalize(query.trim());
  const visible = items.filter(item=>
    normalize([item.title,item.description,item.category,item.goal].filter(Boolean).join(' ')).includes(search)
    && (status === 'all' || item.planned === (status === 'planned'))
  );

  function close() {
    setEditing(false);
    setError('');
    launch.current?.focus();
  }

  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = fields.get('title').trim();
    const situation = fields.get('situation').trim();
    const category = fields.get('category');
    const priority = fields.get('priority');
    const goal = fields.get('goal').trim();
    if (!title || !situation) {
      setError('Escribe un título y describe qué está pasando.');
      return;
    }
    const description = [situation,'','Ficha de la necesidad','Tema: '+category,'Prioridad: '+priority,'Resultado esperado: '+(goal || 'Por definir')].join('\n');
    setBusy(true);
    setError('');
    try {
      const {data,error:failure} = await getSupabase().rpc('save_nexora_portal_project',{
        p_action:'need', p_project:null, p_data:{title,description},
      });
      if (failure || !data) throw new Error('No se pudo registrar la necesidad. Inténtalo de nuevo.');
      await onSaved(data);
      setQuery('');
      setStatus('all');
      close();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="needs-panel" aria-labelledby="needs-title">
    <style>{`
      .needs-panel {display:grid;gap:.85rem}
      .needs-panel h2,.needs-panel h3,.needs-panel p {margin:0}
      .needs-heading,.needs-filters,.need-tags {display:flex;align-items:center;flex-wrap:wrap;gap:.65rem}
      .needs-heading {justify-content:space-between}
      .needs-heading p {margin-top:.35rem}
      .needs-panel button {display:inline-flex;align-items:center;gap:.4rem}
      .needs-filters label {display:grid;flex:0 1 12rem;gap:.3rem}
      .needs-filters label:first-child {flex:1 1 15rem}
      .needs-filters span {display:flex;align-items:center;gap:.35rem}
      .needs-list {display:grid;gap:.65rem}
      .need-row {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:.85rem}
      .need-row h3 {display:flex;align-items:center;gap:.45rem;margin:.35rem 0;overflow-wrap:anywhere}
      .need-row svg {flex:none;color:var(--shine)}
      .need-row p {white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:.45rem}
      .need-tags {gap:.35rem}
      .need-tags span {font-size:.79rem;border:1px solid var(--line);border-radius:999px;padding:.2rem .55rem}
      .need-tags .has-plan {color:#d3e5aa}
      .need-tags .high-priority {color:#ffd0a8}
      .needs-form {display:grid;gap:.8rem}
      .needs-form label {display:grid;gap:.35rem}
      .needs-form .needs-fields {display:grid;grid-template-columns:1fr 1fr;gap:.7rem}
      .needs-form textarea {min-height:5rem}
      @media(max-width:640px) {.needs-panel .need-row,.needs-form .needs-fields {grid-template-columns:1fr}}
    `}</style>
    <div className="needs-heading">
      <div><h2 id="needs-title">Necesidades</h2><p>Identifica qué quieres mejorar y conviértelo en un plan de acción.</p></div>
      {onSaved && <button ref={launch} className="primary" type="button" aria-expanded={editing} onClick={()=>editing ? titleInput.current?.focus() : setEditing(true)}><Plus size={17} aria-hidden="true" />Nueva necesidad</button>}
    </div>
    {onSaved && editing && <form className="member-project-card needs-form" onSubmit={save}>
      <h3>Registrar una necesidad</h3>
      <label>¿Qué quieres resolver?<input ref={titleInput} name="title" required maxLength={180} placeholder="Ej. Reducir el desperdicio de papel" /></label>
      <div className="needs-fields">
        <label>Tema<select name="category" defaultValue="Otra">{categories.map(value=><option key={value}>{value}</option>)}</select></label>
        <label>Prioridad<select name="priority" defaultValue="Media">{priorities.map(value=><option key={value}>{value}</option>)}</select></label>
      </div>
      <label>¿Qué está pasando?<textarea name="situation" required maxLength={600} placeholder="Cuenta dónde ocurre y a quién afecta. Si sabes cuánto se desperdicia, inclúyelo." /></label>
      <label>¿Qué te gustaría lograr? (opcional)<input name="goal" maxLength={220} placeholder="Ej. Separar el papel limpio de dos salones cada viernes" /></label>
      {error && <p role="alert">{error}</p>}
      <div className="project-actions">
        <button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar necesidad'}</button>
        <button className="secondary" type="button" onClick={close} disabled={busy}>Cancelar</button>
      </div>
    </form>}
    {items.length > 1 && <div className="needs-filters">
      <label><span><Search size={16} aria-hidden="true" />Buscar necesidad</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Busca por tema o palabra" /></label>
      <label>Estado del plan<select value={status} onChange={event=>setStatus(event.target.value)}><option value="all">Todos</option><option value="planned">Con plan</option><option value="pending">Por planear</option></select></label>
    </div>}
    {visible.length > 0 ? <div className="needs-list">{visible.map(item=><article className="member-project-card need-row" key={item.initiativeId}>
      <div>
        <div className="need-tags">
          {item.category && <span>{item.category}</span>}
          {item.priority && <span className={item.priority === 'Alta' ? 'high-priority' : undefined}>Prioridad {item.priority.toLowerCase()}</span>}
          <span className={item.planned ? 'has-plan' : undefined}>{item.planned ? 'Con plan' : 'Por planear'}</span>
          {item.example && <span>Ejemplo</span>}
        </div>
        <h3><ClipboardList size={20} aria-hidden="true" />{item.title}</h3>
        {item.description && <p>{item.description}</p>}
        {item.goal && <p><strong>Resultado esperado</strong> · {item.goal}</p>}
      </div>
      <button type="button" className="secondary" onClick={()=>onOpenPlan(item.initiativeId)}>{item.planned ? 'Ver ideas y plan' : 'Preparar el plan'}<ArrowRight size={16} aria-hidden="true" /></button>
    </article>)}</div> : <p>{items.length ? 'No hay necesidades que coincidan con la búsqueda o el filtro.' : 'Cuando registres una necesidad, aparecerá aquí.'}</p>}
  </section>;
}
