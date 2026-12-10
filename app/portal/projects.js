'use client';

import { useState } from 'react';
import WeeklyPlan, { planSections, projectWeeks, weeklyProgress } from './weekly-plan';
import { getSupabase } from '../../lib/supabase';

const forms = {
  Buscar: {action:'need', label:'Registrar necesidad', fields:[['title','¿Qué quieres resolver?'],['description','Describe la situación','textarea']]},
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

function ProjectSummary({project,weeks,onSelect}) {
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
  const plan = Boolean(project.actionPlan || project.solution?.detail);
  const purpose = planSections(project.actionPlan || project.solution?.detail || '').find(section=>/^Propósito/i.test(section.heading || ''));
  const date = activity?.date ? new Date(activity.date.length===10 ? activity.date+'T12:00:00Z' : activity.date) : null;
  return <section className="project-summary">
    <h2>Resumen del espacio</h2>
    {isExample(project) && <span className="member-example">Proyecto de ejemplo</span>}
    <div className="summary-grid">
      <article className="member-project-card summary-progress">
        <h3>{project.solution?.title || title(project)}</h3>
        {(purpose?.body || project.summary) && <p>{purpose?.body || project.summary}</p>}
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
            <button className="primary" onClick={()=>onSelect('Monitorear',{week:nextWeek.week,edit:true})}>Registrar avance</button>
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

export function ProjectContent({tab, project, onSelect, onSaved, weekRoute}) {
  const weeks = projectWeeks(project);
  const general = (project?.progress || []).filter(item=>!item.week);
  const demo = isExample(project);
  const status = demo && <p className="member-example">Proyecto de ejemplo · aliados y mediciones simulados</p>;
  if (tab === 'Mi ecosistema') return <ProjectSummary project={project} weeks={weeks} onSelect={onSelect} />;
  return <>
    <h2>{{Buscar:'Necesidades',Generar:'Ideas y plan',Conectar:'Aliados',Simular:'Simulaciones',Monitorear:'Seguimiento'}[tab]}</h2>
    {status}
    {tab === 'Buscar' && (project ? <article className="member-project-card"><h3>{title(project)}</h3>{project.summary && <p>{project.summary}</p>}</article> : <p>Registra la primera necesidad en el formulario de abajo.</p>)}
    {tab === 'Generar' && (project?.actionPlan || project?.solution?.detail ? <article className="member-project-card"><h3>{project.solution?.title || 'Plan de acción'}</h3>{weeks.length > 0 && <WeeklyPlan key={project.initiativeId} project={project} weeks={weeks} onSaved={onSaved} initialWeek={weekRoute?.week} openEditor={weekRoute?.edit} />}{weeks.length > 0 ? <details className="member-project-action"><summary>Ver detalles del plan</summary><PlanContent text={project.actionPlan || project.solution.detail} /></details> : <PlanContent text={project.actionPlan || project.solution.detail} />}</article> : <p>Escribe los pasos que seguirá tu organización.</p>)}
    {tab === 'Conectar' && (project?.connections?.length ? <div className="member-project-list">{project.connections.map(item => <article className="member-project-card" key={item.id}>
      <h3>{item.organization}</h3><p><strong>{item.status}</strong></p>{item.notes && <p>{item.notes}</p>}
    </article>)}</div> : <p>Registra a una persona u organización que pueda ayudarte.</p>)}
    {tab === 'Simular' && (project?.simulations?.length ? <div className="member-project-list">{project.simulations.map(item => <article className="member-project-card" key={item.id}>
      <h3>{number.format(item.estimate.recovered)} {item.scenario?.unit || 'kg'} recuperados al mes</h3>
      <p>Beneficio neto estimado <strong>{pesos.format(item.estimate.net)} al mes</strong></p>
      {item.scenario && <small>Supuesto de recuperación: {number.format(item.scenario.rate)} % del material disponible.</small>}
    </article>)}</div> : <p>Calcula cuánto material podrías recuperar y cuál sería el beneficio después de costos.</p>)}
    {tab === 'Monitorear' && weeks.length > 0 && <WeeklyPlan key={project.initiativeId} project={project} weeks={weeks} onSaved={onSaved} initialWeek={weekRoute?.week} openEditor={weekRoute?.edit} />}
    {tab === 'Monitorear' && (general.length > 0 ? <details className="member-project-action" open={weeks.length === 0}><summary>Mediciones generales</summary><div className="member-project-list">{general.map(item => <article className="member-project-card" key={item.id}>
      <h3>{item.indicator || item.initiative || 'Avance registrado'}</h3>
      <p><strong>{number.format(item.actual)} de {number.format(item.target)} {item.unit || 'kg'}</strong> · {item.date ? new Date(item.date).toLocaleDateString('es-CO',{timeZone:'America/Bogota'}) : ''}</p>
      {Number(item.target) > 0 && <progress max={Number(item.target)} value={Math.min(Number(item.target),Number(item.actual))} aria-label="Avance hacia la meta" />}
      {item.notes && <p>{item.notes}</p>}
    </article>)}</div></details> : weeks.length === 0 && <p>Registra una medición para ver cuánto falta para alcanzar la meta.</p>)}
  </>;
}

export function ProjectAction({tab, project, onSaved}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const form = forms[tab];
  if (!form || (tab !== 'Buscar' && !project)) return null;

  async function save(event) {
    event.preventDefault();
    const element = event.currentTarget;
    setError('');
    setBusy(true);
    try {
      const {data,error:failure} = await getSupabase().rpc('save_nexora_portal_project',{
        p_action:form.action,p_data:Object.fromEntries(new FormData(element)),p_project:tab === 'Buscar' ? null : project.initiativeId,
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
  return <details className="member-project-action">
    <summary>{tab === 'Generar' && project?.actionPlan ? 'Editar plan' : tab === 'Monitorear' && projectWeeks(project).length ? 'Registrar medición general' : form.label}</summary>
    <form className="fields" onSubmit={save}>
      {form.fields.map(([name,label,kind,min,max]) => <label key={name}>{label}
        {kind === 'textarea' ? <textarea name={name} maxLength={tab==='Generar'?2000:1000} required={tab==='Generar'} defaultValue={tab==='Generar' ? project.actionPlan || project.solution?.detail || '' : ''} />
          : kind === 'select' ? <select name={name}><option>Por contactar</option><option>En conversación</option><option>Confirmado</option></select>
          : <input name={name} type={kind || 'text'} required min={min} max={max} step={kind==='number'?'any':undefined} maxLength={tab==='Buscar'?200:180} defaultValue={tab==='Generar' ? project.solution?.title || '' : ''} />}
      </label>)}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Guardando…' : form.label}</button>
    </form>
  </details>;
}
