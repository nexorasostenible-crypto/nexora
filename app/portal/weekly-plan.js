'use client';

import { useState } from 'react';
import { getSupabase } from '../../lib/supabase';

const format = new Intl.NumberFormat('es-CO', {maximumFractionDigits:2});
const statuses = ['Pendiente','En curso','Completada'];

export function planSections(text = '') {
  return text.trim().split(/(?=^##\s+)/m).filter(Boolean).map(block => {
    const [first,...lines] = block.trim().split('\n');
    if (!first.startsWith('## ')) return {body:block.trim()};
    const heading = first.slice(3);
    const match = heading.match(/^Semana\s+(\d{1,2})\b/i);
    const week = Number(match?.[1]);
    return {heading,body:lines.join('\n').trim(),week:week >= 1 && week <= 52 ? week : undefined};
  });
}

export function projectWeeks(project) {
  const sections = planSections(project?.actionPlan || project?.solution?.detail || '');
  const firstByWeek = new Map();
  for (const section of sections) if (section.week && !firstByWeek.has(section.week)) firstByWeek.set(section.week,section);
  return [...firstByWeek.values()].sort((a,b)=>a.week-b.week);
}

export function weeklyProgress(project,weeks) {
  const relevant = new Set(weeks.map(week=>week.week));
  const progress = project.progress || [];
  const recorded = progress.filter(item=>relevant.has(item.week));
  const sample = recorded.length === 0 && project.challenge?.startsWith('Ejemplo · ')
    ? progress.find(item=>item.verification === 'dato de demostración' && item.unit === 'kg') : null;
  const latest = new Map();
  for (const item of recorded) if (!latest.has(item.week)) latest.set(item.week,item);
  if (sample && weeks.length) latest.set(weeks[0].week,{...sample,weekStatus:'En curso'});
  const target = Number(recorded[0]?.target ?? sample?.target ?? project.simulations?.at(-1)?.estimate?.recovered ?? 0);
  const total = [...latest.values()].reduce((sum,item)=>sum+Number(item.actual),0);
  const complete = [...latest.values()].filter(item=>item.weekStatus==='Completada').length;
  const nextWeek = weeks.find(item=>latest.get(item.week)?.weekStatus==='En curso')
    || weeks.find(item=>latest.get(item.week)?.weekStatus!=='Completada');
  return {recorded,sample,latest,target,total,complete,nextWeek};
}

export default function WeeklyPlan({project, weeks, onSaved, initialWeek, openEditor = false}) {
  const [selected,setSelected] = useState(initialWeek ?? null);
  const [editing,setEditing] = useState(openEditor);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const {recorded,sample,latest,target,total,complete,nextWeek} = weeklyProgress(project,weeks);
  const ceiling = Math.max(1,...[...latest.values()].map(item=>Number(item.actual)));
  const activeWeek = weeks.find(item=>item.week===selected)
    || nextWeek
    || weeks[0];
  const actualEntry = recorded.find(item=>item.week===activeWeek.week);
  const activeEntry = latest.get(activeWeek.week);
  const percent = target > 0 ? total / target * 100 : 0;

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const {data,error:failure} = await getSupabase().rpc('save_nexora_portal_project',{
        p_action:'progress',p_project:project.initiativeId,
        p_data:{...fields,title:'Material recuperado · Semana ' + activeWeek.week,week:activeWeek.week},
      });
      if (failure || !data) throw new Error('No se pudo guardar el avance. Revisa los valores e inténtalo otra vez.');
      await onSaved(data);
      setEditing(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="compact-plan" aria-label="Avance por semana">
    <style>{`
      .compact-plan {display:grid;gap:.75rem;margin-block:.75rem}
      .compact-plan .plan-overview {display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.25rem;padding:.65rem .85rem;border:1px solid #655744;border-radius:.75rem;background:#25251c}
      .compact-plan .plan-goal {flex:1 1 14rem;display:flex;align-items:center;flex-wrap:wrap;gap:.25rem .65rem}
      .compact-plan progress {flex:1 1 5rem;max-width:14rem;min-width:4rem;accent-color:#bad187}
      .compact-plan .plan-layout {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:.75rem}
      .compact-plan .plan-panel {margin:0;min-width:0;padding:.8rem;border:1px solid #655744;border-radius:.75rem;background:#1d1e18}
      .compact-plan h4,.compact-plan h5,.compact-plan p {margin:0 0 .45rem}
      .compact-plan .plan-bars {display:flex;gap:.4rem;overflow-x:auto;padding:.2rem .15rem}
      .compact-plan .plan-bar {flex:1 0 4rem;display:grid;grid-template-rows:auto 4rem auto;gap:.3rem;text-align:center;align-items:end;font-size:.76rem}
      .compact-plan .plan-column {height:100%;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid #777661}
      .compact-plan .plan-column i {display:block;width:45%;background:#bad187;border-radius:.3rem .3rem 0 0}
      .compact-plan .plan-weeks {display:flex;flex-wrap:wrap;gap:.35rem;margin-bottom:.7rem}
      .compact-plan .plan-weeks button {padding:.38rem .62rem}
      .compact-plan .plan-weeks button[aria-pressed=true] {border-color:#ecad7c;background:#543c2d;color:#fff2e3}
      .compact-plan .plan-state {color:#e6b58c;font-size:.85rem}
      .compact-plan .weekly-form {margin-top:.6rem}
      .compact-plan .weekly-form-fields {grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))}
      @media(max-width:760px) {.compact-plan .plan-layout {grid-template-columns:minmax(0,1fr)}}
    `}</style>
    <div className="plan-overview">
      <div className="plan-goal">
        <strong>{format.format(total)} {target > 0 ? 'de ' + format.format(target) + ' kg' : 'kg recuperados'}</strong>
        {target > 0 && <><progress aria-label="Avance hacia la meta" max={target} value={Math.min(total,target)}/><span>{format.format(percent)} % de la meta</span></>}
      </div>
      <span>{complete} de {weeks.length} semanas completadas</span>
      {sample && <small>Datos de ejemplo</small>}
    </div>
    <div className="plan-layout">
      <figure className="plan-panel">
        <figcaption><h4>Material recuperado por semana</h4></figcaption>
        <div className="plan-bars">
          {weeks.map(({week}) => {
            const item = latest.get(week);
            return <div className="plan-bar" key={week}>
              <strong>{item ? format.format(item.actual) + ' kg' : 'Sin registro'}</strong>
              <div className="plan-column" aria-hidden="true">{item && <i style={{height:(Number(item.actual)/ceiling*100)+'%'}}/>}</div>
              <span>Semana {week}</span>
            </div>;
          })}
        </div>
      </figure>
      <article className="plan-panel">
        <h4>Ruta de trabajo</h4>
        <div className="plan-weeks" role="group" aria-label="Seleccionar semana">
          {weeks.map(({week}) => <button type="button" className="secondary" key={week} disabled={busy} aria-pressed={week===activeWeek.week}
            onClick={()=>{if(week!==activeWeek.week){setSelected(week);setEditing(false);setError('');}}}>Semana {week}</button>)}
        </div>
        <p className="plan-state">{activeEntry?.weekStatus || 'Pendiente'}</p>
        <h5>{activeWeek.heading.replace(/^Semana\s+\d+\s*[·:–-]?\s*/i,'') || 'Actividad de la semana'}</h5>
        <p className="member-plan-steps">{activeWeek.body}</p>
        {activeEntry?.notes && !sample && <p>{activeEntry.notes}</p>}
        {onSaved && !editing && <button type="button" className="secondary" onClick={()=>{setSelected(activeWeek.week);setEditing(true);}}>
          {actualEntry ? 'Actualizar avance' : 'Registrar avance'}
        </button>}
    {onSaved && editing && <form key={activeWeek.week} className="fields weekly-form" onSubmit={save}>
      <h4>Registrar avance de la semana {activeWeek.week}</h4>
      <div className="weekly-form-fields">
        <label>Estado<select name="weekStatus" defaultValue={actualEntry?.weekStatus || 'En curso'}>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
        <label>Kilos recuperados esta semana<input name="actual" type="number" min="0" max="1000000" step="any" required defaultValue={actualEntry?.actual ?? ''}/></label>
        <label>Meta total del plan (kg)<input name="target" type="number" min=".01" max="1000000" step="any" required defaultValue={target > 0 ? target : ''}/></label>
      </div>
      <label>Observaciones<textarea name="description" maxLength={1000} defaultValue={actualEntry?.notes || ''}/></label>
      {error && <p role="alert">{error}</p>}
      <div className="project-actions"><button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar avance semanal'}</button>
        <button type="button" className="secondary" onClick={()=>{setEditing(false);setError('');}} disabled={busy}>Cancelar</button></div>
    </form>}
    </article></div>
  </section>;
}
