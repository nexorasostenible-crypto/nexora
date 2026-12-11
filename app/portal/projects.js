'use client';

import { useRef, useState } from 'react';
import { BarChart3, Calculator, CheckCircle2, Globe, Handshake, Mail, MessageCircle, Phone, Plus, Send, Sparkles } from 'lucide-react';
import { needDetails } from './needs';
import WeeklyPlan, { planSections, projectWeeks, weeklyProgress } from './weekly-plan';
import { getSupabase } from '../../lib/supabase';

const forms = {
  Generar: {action:'plan', label:'Guardar plan', fields:[['title','Nombre de la idea'],['description','Pasos del plan','textarea']]},
  Conectar: {action:'ally', label:'Registrar aliado', fields:[['title','Nombre del aliado'],['status','Estado','select'],['description','Cómo puede ayudarte','textarea']]},
  Simular: {action:'simulation', label:'Calcular y guardar simulación', fields:[['volume','Material disponible al mes (kg)','number',.01,1000000],['rate','Porcentaje que se puede recuperar','number',0,100],['price','Beneficio por kg (COP)','number',0,10000000],['cost','Costos mensuales (COP)','number',0,1000000000]]},
  Monitorear: {action:'progress', label:'Registrar avance', fields:[['title','¿Qué mediste?'],['actual','Cantidad alcanzada (kg)','number',0,1000000],['target','Meta (kg)','number',.01,1000000],['description','Observaciones','textarea']]},
};
const number = new Intl.NumberFormat('es-CO',{maximumFractionDigits:2});
const pesos = new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
const isExample = project => project?.challenge?.startsWith('Ejemplo · ');
const title = project => project?.challenge?.replace(/^Ejemplo · /,'');

function PlanContent({text}) {
  const blocks = planSections(text).filter(block => !block.week);
  if (!blocks.length) return null;
  if (blocks.length === 1 && !blocks[0].heading) return <p className="member-plan-steps">{text}</p>;
  return <div className="member-plan-grid">{blocks.map(({heading,body},index) => <section
    className={index === 0 ? 'member-plan-block member-plan-lead' : 'member-plan-block'} key={index}>
    {heading && <h4>{heading}</h4>}
    <p className="member-plan-steps">{body}</p>
  </section>)}</div>;
}

function ProjectSummary({project,weeks,onSelect,canSave}) {
  if (!project) return <section>
    <h2>Resumen del espacio</h2>
    <p>Registra la primera necesidad para poner en marcha tu proyecto.</p>
    <button className="primary" onClick={()=>onSelect('Buscar')}>Registrar necesidad</button>
  </section>;
  const {sample,target,total,complete,nextWeek} = weeklyProgress(project,weeks);
  const activity = (project.progress || []).find(item=>item.verification!=='dato de demostración');
  const measurement = weeks.length ? null : activity;
  const goal = weeks.length ? target : Number(measurement?.target ?? 0);
  const amount = weeks.length ? total : Number(measurement?.actual ?? 0);
  const unit = measurement?.unit || 'kg';
  const {description} = needDetails(project.summary);
  const plan = Boolean(project.actionPlan || project.solution?.detail);
  const purpose = planSections(project.actionPlan || project.solution?.detail || '').find(section=>/^Propósito/i.test(section.heading || ''));
  const date = activity?.date ? new Date(activity.date.length===10 ? activity.date+'T12:00:00Z' : activity.date) : null;
  return <section className="project-summary">
    <h2>Resumen del espacio</h2>
    {isExample(project) && <span className="member-example">Proyecto de ejemplo</span>}
    <div className="summary-grid">
      <article className="member-project-card summary-progress">
        <h3>{project.solution?.title || title(project)}</h3>
        {(purpose?.body || description) && <p>{purpose?.body || description}</p>}
        {goal > 0 && <div className="summary-goal">
          <div><strong>{number.format(amount)} de {number.format(goal)} {unit}</strong><span>{number.format(amount/goal*100)} % de la meta</span></div>
          <progress max={goal} value={Math.min(amount,goal)} aria-label="Avance hacia la meta" />
          {sample && <small>Dato de ejemplo</small>}
        </div>}
        {weeks.length > 0 && <p>{complete} de {weeks.length} semanas completadas</p>}
        <button className="secondary" onClick={()=>onSelect('Monitorear')}>Ver seguimiento</button>
      </article>
      <article className="member-project-card summary-next">
        <h3>Próximo paso</h3>
        {nextWeek ? <>
          <h4>{nextWeek.heading}</h4>
          {nextWeek.body && <p>{nextWeek.body.split(/\n+|(?<=\.)\s+/)[0]}</p>}
          <div className="project-actions">
            {canSave && <button className="primary" onClick={()=>onSelect('Monitorear',{week:nextWeek.week,edit:true})}>Registrar avance</button>}
            <button className="secondary" onClick={()=>onSelect('Generar',{week:nextWeek.week})}>Ver actividades</button>
          </div>
        </> : weeks.length ? <>
          <p>Completaste todas las semanas. Revisa los resultados del proyecto.</p>
          <button className="primary" onClick={()=>onSelect('Monitorear')}>Revisar resultados</button>
        </> : <>
          <p>{plan ? 'Registra un avance para medir cómo va tu proyecto.' : 'Define los pasos que seguirá tu organización.'}</p>
          <button className="primary" onClick={()=>onSelect(plan ? 'Monitorear' : 'Generar')}>{plan ? 'Ir a seguimiento' : 'Preparar el plan'}</button>
        </>}
      </article>
    </div>
    <div className="summary-activity">
      <strong>Última actividad</strong>
      <span>{activity ? activity.indicator || activity.initiative || 'Avance registrado' : 'Todavía no hay avances registrados.'}</span>
      {date && Number.isFinite(date.getTime()) && <time dateTime={activity.date}>{date.toLocaleDateString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium'})}</time>}
    </div>
  </section>;
}

const allyStages = [
  {label:'Por contactar',tone:'copper',Icon:Send},
  {label:'En conversación',tone:'gold',Icon:MessageCircle},
  {label:'Confirmado',tone:'green',Icon:CheckCircle2},
];

const contactSeparator = '\n\nCanales del aliado\n';

function allyContact(notes = '') {
  const value = notes || '';
  const at = value.lastIndexOf(contactSeparator);
  if (at < 0) return {notes:value};
  try {
    const {website,email,phone} = JSON.parse(value.slice(at + contactSeparator.length));
    return {
      notes:value.slice(0,at),
      website:typeof website === 'string' && /^https?:\/\/[^\s]+$/i.test(website) ? website : '',
      email:typeof email === 'string' && /^[\w.!+'-]+@[\w.-]+\.[a-z]{2,}$/i.test(email) ? email : '',
      phone:typeof phone === 'string' && /^\+?[0-9]{7,15}$/.test(phone) ? phone : '',
    };
  } catch {
    return {notes:value};
  }
}

function AlliesPanel({project,onSelect}) {
  const [stage,setStage] = useState('');
  const allies = project?.connections || [];
  const filters = [{label:'Todos',value:'',count:allies.length}, ...allyStages.map(({label})=>({
    label,value:label,count:allies.filter(item=>item.status===label).length,
  }))];
  const visible = allies.filter(item=>!stage || item.status===stage);

  return <section className="allies-panel">
    <style>{`
      .allies-panel {display:grid;gap:.85rem}
      .allies-panel h2,.allies-panel p {margin:0}
      .allies-head {display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.6rem}
      .allies-head p {margin-top:.3rem}
      .allies-filters {display:flex;flex-wrap:wrap;gap:.45rem}
      .allies-filters button {display:inline-flex;align-items:center;gap:.5rem;border-radius:999px;padding:.43rem .75rem}
      .allies-filters button[aria-pressed=true] {background:#4b3324;color:#ffe6d2;border-color:#ce986e}
      .allies-filters small {font-variant-numeric:tabular-nums}
      .allies-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:.75rem}
      .ally-card {border-top:2px solid #9d6c4e;overflow-wrap:anywhere}
      .ally-card-top {display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.45rem;margin-bottom:.65rem}
      .ally-icon {display:grid;place-items:center;width:2.45rem;aspect-ratio:1;border-radius:.65rem;background:#3b2b20;color:#f4c29b}
      .ally-state {display:inline-flex;align-items:center;gap:.32rem;padding:.25rem .6rem;border-radius:999px;background:#3b2b20;color:#f4c29b;font-size:.82rem}
      .ally-state[data-tone=gold] {background:#39311b;color:#f1d68d}
      .ally-state[data-tone=green] {background:#283624;color:#d1e7b0}
      .ally-contact {display:flex;align-items:center;flex-wrap:wrap;gap:.4rem;margin-top:.75rem}
      .ally-contact a {display:inline-flex;align-items:center;gap:.35rem;border-radius:999px;padding:.35rem .65rem;text-decoration:none}
      .ally-contact small {color:#dfc9b6}
      .ally-card p {white-space:pre-wrap}
      .ally-editor>summary.primary {color:#21130c;font-weight:750;display:inline-flex;align-items:center;gap:.45rem;list-style:none;user-select:none}
      .ally-editor>summary::-webkit-details-marker {display:none}
      .ally-editor .fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:.75rem}
      .ally-editor .fields label {display:grid;gap:.35rem}
      .ally-editor .fields label:has(textarea),.ally-editor .fields>p {grid-column:1/-1}
      .ally-editor .fields button {justify-self:start}
      @media(max-width:640px) {.ally-editor .fields {grid-template-columns:1fr}}
    `}</style>
    <div className="allies-head">
      <div><h2>Aliados</h2><p>Organiza quién puede apoyar el proyecto y en qué va cada contacto.</p></div>
      {project?.challenge?.startsWith('Ejemplo · ') && <span className="member-example">Proyecto de ejemplo</span>}
    </div>
    {allies.length > 0 && <div className="allies-filters" role="group" aria-label="Filtrar aliados por estado">
      {filters.map(({label,value,count})=><button type="button" className="secondary" key={label}
        aria-pressed={stage===value} onClick={()=>setStage(value)}>{label} <small>{count}</small></button>)}
    </div>}
    {visible.length > 0 ? <div className="allies-grid">{visible.map(item=>{
      const state = allyStages.find(option=>option.label===item.status);
      const Icon = state?.Icon || Handshake;
      const contact = allyContact(item.notes);
      const example = project.challenge?.startsWith('Ejemplo · ');
      const school = example && item.organization === 'Comité ambiental escolar (ejemplo)';
      const recycling = example && item.organization === 'Asociación de recicladores del sector (por identificar)';
      return <article className="member-project-card ally-card" key={item.id}>
        <div className="ally-card-top">
          <span className="ally-icon"><Handshake size={21} aria-hidden="true" /></span>
          {item.status && <span className="ally-state" data-tone={state?.tone}><Icon size={14} aria-hidden="true" />{item.status}</span>}
        </div>
        <h3>{item.organization}</h3>
        {contact.notes && <p>{contact.notes}</p>}
        <div className="ally-contact">
          {contact.website && <a className="secondary" href={contact.website} target="_blank" rel="noreferrer"><Globe size={15} aria-hidden="true" />Sitio web</a>}
          {contact.email && <a className="secondary" href={'mailto:'+contact.email}><Mail size={15} aria-hidden="true" />Correo</a>}
          {contact.phone && <a className="secondary" href={'tel:'+contact.phone}><Phone size={15} aria-hidden="true" />Llamar</a>}
          {recycling && <a className="secondary" href="https://cartagena.gov.co/sites/default/files/transparencia/documentos/2026-11/ACTA_AUDIENCIA_ASIGNACION_RIESGOS_IAT-2026.pdf#page=4" target="_blank" rel="noreferrer"><Globe size={15} aria-hidden="true" />Consultar listado distrital</a>}
          {!contact.website && !contact.email && !contact.phone && !recycling && <small>{school ? 'Contacto interno sugerido: coordinación académica.' : 'Datos de contacto pendientes.'}</small>}
        </div>
      </article>;
    })}</div> : project
      ? <p role="status">{allies.length ? 'No hay aliados en este estado.' : 'Añade una persona, equipo u organización que pueda ayudar al proyecto.'}</p>
      : <div><p>Registra una necesidad para empezar a vincular aliados.</p><button type="button" className="secondary" onClick={()=>onSelect('Buscar')}>Ir a necesidades</button></div>}
  </section>;
}

const simulationHints = {
  volume:'Cuánto material tienes disponible en un mes.',
  rate:'De cada 100 kg, cuántos esperas recuperar.',
  price:'Valor estimado que recibirías por cada kilo recuperado.',
  cost:'Incluye gastos mensuales como transporte o bolsas.',
};

function SimulationPanel({project,onSelect}) {
  const simulations = project?.simulations || [];
  const [selected,setSelected] = useState(null);
  const item = simulations.find(entry=>entry.id===selected) || simulations.at(-1);
  const rate = Number(item?.scenario?.rate);
  const hasRate = item?.scenario?.rate != null && Number.isFinite(rate) && rate >= 0 && rate <= 100;
  const net = Number(item?.estimate?.net);
  return <section className="simulation-panel" aria-labelledby="simulation-title">
    <style>{`
      .simulation-panel {display:grid;gap:.75rem}
      .simulation-panel h2,.simulation-panel p {margin:0}
      .simulation-heading {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem}
      .simulation-heading p {margin-top:.35rem}
      .simulation-heading label {display:grid;gap:.25rem;min-width:min(100%,13rem)}
      .simulation-result {display:grid;gap:1rem;border-top:2px solid #a27451}
      .simulation-result h3 {display:flex;align-items:center;gap:.5rem;margin:0}
      .simulation-result h3 svg {color:var(--shine)}
      .simulation-metrics {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem}
      .simulation-metrics>div {display:grid;gap:.25rem;padding:.7rem .85rem;border:1px solid #65604a;border-radius:.65rem;background:#181b15}
      .simulation-metrics strong {font-size:clamp(1.35rem,3vw,2rem);color:#d3e6a8;overflow-wrap:anywhere}
      .simulation-metrics strong[data-loss=true] {color:#ffc99f}
      .simulation-bar {display:grid;gap:.3rem}
      .simulation-bar>div {display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap}
      .simulation-bar progress {max-width:none;margin:0}
      .simulation-editor>summary.primary {color:#21130c;font-weight:750;list-style:none}
      .simulation-editor>summary::-webkit-details-marker {display:none}
      .simulation-editor .fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.85rem;align-items:start}
      .simulation-editor label {display:grid;gap:.35rem}
      .simulation-assistant {display:grid;gap:.6rem;margin-top:.85rem;padding:.85rem;border:1px solid #655744;border-radius:.7rem;background:#25251c}
      .simulation-assistant textarea {min-height:4.75rem}
      .simulation-assistant button {justify-self:start;display:inline-flex;align-items:center;gap:.45rem}
      .simulation-suggestion dl {display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:.55rem}
      .simulation-suggestion dd {margin:0;font-weight:700;color:#d3e6a8}
      .simulation-editor label small {color:#dfcdbb}
      .simulation-editor .fields>p {grid-column:1/-1}
      .simulation-editor .fields button {justify-self:start}
      @media(max-width:600px) {.simulation-metrics,.simulation-editor .fields {grid-template-columns:1fr}}
    `}</style>
    <div className="simulation-heading">
      <div><h2 id="simulation-title">Simulaciones</h2><p>Estima cuánto material puedes recuperar y cuánto te quedaría al mes.</p></div>
      {simulations.length > 1 && <label>Escenario guardado<select value={item?.id ?? ''} onChange={event=>setSelected(event.target.value)}>
        {simulations.map((entry,index)=><option value={entry.id} key={entry.id}>Escenario {index+1} · {number.format(entry.estimate.recovered)} {entry.scenario?.unit || 'kg'}</option>)}
      </select></label>}
    </div>
    {item ? <article className="member-project-card simulation-result">
      <h3><BarChart3 size={21} aria-hidden="true" />Proyección mensual</h3>
      <div className="simulation-metrics">
        <div><span>Material recuperado</span><strong>{number.format(item.estimate.recovered)} {item.scenario?.unit || 'kg'}</strong></div>
        <div><span>Beneficio después de gastos</span><strong data-loss={net<0}>{pesos.format(net)}</strong><small>COP al mes</small></div>
      </div>
      {hasRate && <div className="simulation-bar">
        <div><span>Del material disponible</span><strong>{number.format(rate)} % se recuperaría</strong></div>
        <progress max={100} value={rate} aria-label="Porcentaje de material que se recuperaría" />
      </div>}
      <small>{isExample(project) ? 'Proyecto de ejemplo · valores estimados' : 'Proyección basada en los datos del escenario.'}</small>
    </article> : project ? <p>Prueba un escenario con los datos de tu organización.</p>
      : <div><p>Primero registra una necesidad para vincular la simulación a un proyecto.</p><button className="secondary" onClick={()=>onSelect('Buscar')}>Ir a necesidades</button></div>}
  </section>;
}

export function ProjectContent({tab, project, onSelect, onSaved, weekRoute}) {
  const weeks = projectWeeks(project);
  const general = (project?.progress || []).filter(item=>!item.week);
  const demo = isExample(project);
  const status = demo && <p className="member-example">Proyecto de ejemplo · aliados y mediciones simulados</p>;
  if (tab === 'Mi ecosistema') return <ProjectSummary project={project} weeks={weeks} onSelect={onSelect} canSave={Boolean(onSaved)} />;
  if (tab === 'Simular') return <SimulationPanel key={project?.initiativeId} project={project} onSelect={onSelect} />;
  if (tab === 'Conectar') return <AlliesPanel key={project?.initiativeId} project={project} onSelect={onSelect} />;
  return <>
    <h2>{{Buscar:'Necesidades',Generar:'Ideas y plan',Conectar:'Aliados',Simular:'Simulaciones',Monitorear:'Seguimiento'}[tab]}</h2>
    {status}
    {tab === 'Generar' && (project?.actionPlan || project?.solution?.detail ? <article className="member-project-card"><h3>{project.solution?.title || 'Plan de acción'}</h3>{weeks.length > 0 && <WeeklyPlan key={project.initiativeId} project={project} weeks={weeks} onSaved={onSaved} initialWeek={weekRoute?.week} openEditor={weekRoute?.edit} />}{weeks.length > 0 ? <details className="member-project-action"><summary>Ver detalles del plan</summary><PlanContent text={project.actionPlan || project.solution.detail} /></details> : <PlanContent text={project.actionPlan || project.solution.detail} />}</article> : <p>Escribe los pasos que seguirá tu organización.</p>)}
    {tab === 'Monitorear' && weeks.length > 0 && <WeeklyPlan key={project.initiativeId} project={project} weeks={weeks} onSaved={onSaved} initialWeek={weekRoute?.week} openEditor={weekRoute?.edit} />}
    {tab === 'Monitorear' && (general.length > 0 ? <details className="member-project-action" open={weeks.length === 0}><summary>Mediciones generales</summary><div className="member-project-list">{general.map(item => <article className="member-project-card" key={item.id}>
      <h3>{item.indicator || item.initiative || 'Avance registrado'}</h3>
      <p><strong>{number.format(item.actual)} de {number.format(item.target)} {item.unit || 'kg'}</strong> · {item.date ? new Date(item.date).toLocaleDateString('es-CO',{timeZone:'America/Bogota'}) : ''}</p>
      {Number(item.target) > 0 && <progress max={Number(item.target)} value={Math.min(Number(item.target),Number(item.actual))} aria-label="Avance hacia la meta" />}
      {item.notes && <p>{item.notes}</p>}
    </article>)}</div></details> : weeks.length === 0 && <p>Registra una medición para ver cuánto falta para alcanzar la meta.</p>)}
  </>;
}

function SimulationAssistant({formRef}) {
  const [text,setText] = useState('');
  const [suggestion,setSuggestion] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');

  async function suggest() {
    setBusy(true);
    setSuggestion(null);
    setMessage('');
    try {
      const {data} = await getSupabase().auth.getSession();
      if (!data.session) throw new Error('Inicia sesión para usar la IA.');
      const response = await fetch('/api/simulacion',{
        method:'POST',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},
        body:JSON.stringify({text}),
        signal:AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSuggestion(result);
    } catch (error) {
      setMessage(error.name === 'TimeoutError' ? 'La IA tardó demasiado. Inténtalo de nuevo.' : error.message || 'No pudimos generar una sugerencia.');
    } finally {
      setBusy(false);
    }
  }

  function apply(values, example = false) {
    for (const [name,value] of Object.entries(values)) {
      const input = formRef.current?.elements.namedItem(name);
      if (input && Number.isFinite(value)) input.value = String(value);
    }
    setMessage(example ? 'Cifras de ejemplo cargadas. Con estos supuestos se recuperarían 60 kg y quedarían $40.000 COP al mes. Puedes editarlas antes de guardar.' : 'Cifras copiadas. Revísalas y completa lo que falte antes de guardar.');
    setSuggestion(null);
  }

  const hasValues = suggestion && Object.values(suggestion.values).some(Number.isFinite);
  return <div className="simulation-assistant">
    <label>Cuéntale a la IA qué sabes del proyecto
      <textarea maxLength={800} value={text} disabled={busy} onChange={event=>{setText(event.target.value);setSuggestion(null);setMessage('');}}
        placeholder="Ej. Tenemos 20 kg de papel por semana. Creemos recuperar la mitad. Nos ofrecen $500 por kilo y gastamos $10.000 al mes en transporte." />
    </label>
    <button type="button" className="secondary" onClick={suggest} disabled={busy || !text.trim()}><Sparkles size={17} aria-hidden="true" /> {busy ? 'Preparando sugerencia…' : 'Sugerir con IA'}</button>
    <button type="button" className="secondary" disabled={busy} onClick={()=>apply({volume:100,rate:60,price:1000,cost:20000},true)}>Cargar cifras de ejemplo</button>
    {suggestion && <div className="simulation-suggestion" role="status">
      {suggestion.source === 'guide' && <strong>Guía de REBUSKA mientras la IA está fuera de servicio</strong>}
      <p>{suggestion.explanation}</p>
      {hasValues && <>
        <dl>{[['volume','Material al mes','kg'],['rate','Recuperación','%'],['price','Valor por kg','COP'],['cost','Gastos al mes','COP']].map(([key,label,unit])=>
          <div key={key}><dt>{label}</dt><dd>{Number.isFinite(suggestion.values[key]) ? number.format(suggestion.values[key])+' '+unit : 'Por completar'}</dd></div>)}</dl>
        <button type="button" className="secondary" onClick={()=>apply(suggestion.values)}>Usar estas cifras</button>
      </>}
    </div>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export function ProjectAction({tab, project, onSaved}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const form = forms[tab];
  const formRef = useRef(null);
  if (!form || !project) return null;

  async function save(event) {
    event.preventDefault();
    const element = event.currentTarget;
    setError('');
    const fields = Object.fromEntries(new FormData(element));
    if (tab === 'Conectar') {
      const {website,email,phone,...ally} = fields;
      const contact = {website:website.trim(),email:email.trim(),phone:phone.replace(/[\s()-]/g,'')};
      const checked = allyContact(contactSeparator + JSON.stringify(contact));
      if (Object.keys(contact).some(key=>contact[key] && !checked[key])) {
        setError('Revisa el sitio web, el correo o el teléfono. Usa https:// para el sitio y solo números con el prefijo opcional + para el teléfono.');
        return;
      }
      ally.description = ally.description.trim();
      if (Object.values(contact).some(Boolean)) ally.description += contactSeparator + JSON.stringify(contact);
      if (ally.description.length > 1000) {
        setError('Acorta la descripción o el enlace para guardar los datos de contacto.');
        return;
      }
      for (const key of ['website','email','phone']) delete fields[key];
      fields.description = ally.description;
    }
    setBusy(true);
    try {
      const {data,error:failure} = await getSupabase().rpc('save_nexora_portal_project',{
        p_action:form.action,p_data:fields,p_project:project.initiativeId,
      });
      if (failure || !data) throw new Error('No pudimos guardar. Revisa los datos y vuelve a intentar.');
      if (tab !== 'Generar') element.reset();
      await onSaved(data);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  return <details className={tab === 'Conectar' ? 'member-project-action ally-editor' : tab === 'Simular' ? 'member-project-action simulation-editor' : 'member-project-action'}>
    <summary className={['Conectar','Simular'].includes(tab) ? 'primary' : undefined}>{tab === 'Conectar' ? <><Plus size={17} aria-hidden="true" />Añadir aliado</> : tab === 'Simular' ? <><Calculator size={17} aria-hidden="true" />Nueva simulación</> : tab === 'Generar' && project?.actionPlan ? 'Editar plan' : tab === 'Monitorear' && projectWeeks(project).length ? 'Registrar medición general' : form.label}</summary>
    {tab === 'Simular' && <SimulationAssistant formRef={formRef} />}
    <form ref={formRef} className="fields" onSubmit={save}>
      {form.fields.map(([name,label,kind,min,max]) => <label key={name}>{label}
        {kind === 'textarea' ? <textarea placeholder={tab === 'Conectar' ? 'Ej. Coordinar la recolección y confirmar los horarios de entrega' : undefined} name={name} maxLength={tab==='Generar'?2000:1000} required={tab==='Generar'} defaultValue={tab==='Generar' ? project.actionPlan || project.solution?.detail || '' : ''} />
          : kind === 'select' ? <select name={name}><option>Por contactar</option><option>En conversación</option><option>Confirmado</option></select>
          : <input name={name} type={kind || 'text'} required min={min} max={max} step={kind==='number'?'any':undefined} maxLength={180} defaultValue={tab==='Generar' ? project.solution?.title || '' : ''} />}
        {tab === 'Simular' && <small>{simulationHints[name]}</small>}
      </label>)}
      {tab === 'Conectar' && <>
        <label>Sitio web (opcional)<input name="website" type="url" maxLength={240} placeholder="https://…" /></label>
        <label>Correo (opcional)<input name="email" type="email" maxLength={120} /></label>
        <label>Teléfono (opcional)<input name="phone" type="tel" maxLength={25} placeholder="+57…" /></label>
      </>}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Guardando…' : tab === 'Conectar' ? 'Guardar aliado' : form.label}</button>
    </form>
  </details>;
}
