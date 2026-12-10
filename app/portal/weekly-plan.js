'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChartNoAxesColumnIncreasing, ClipboardCheck } from 'lucide-react';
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

export default function WeeklyPlan({project, weeks, onSaved}) {
  const [selected,setSelected] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const editor = useRef(null);
  useEffect(() => {
    if (selected !== null) editor.current?.scrollIntoView({block:'nearest'});
  }, [selected]);
  const relevant = new Set(weeks.map(week=>week.week));
  const progress = project.progress || [];
  const recorded = progress.filter(item=>relevant.has(item.week));
  const sample = recorded.length === 0 && project.challenge?.startsWith('Ejemplo · ')
    ? progress.find(item=>item.verification === 'dato de demostración' && item.unit === 'kg') : null;
  const latest = new Map();
  for (const item of recorded) if (!latest.has(item.week)) latest.set(item.week,item);
  if (sample) latest.set(weeks[0].week,{...sample,weekStatus:'En curso'});
  const target = Number(recorded[0]?.target ?? sample?.target ?? project.simulations?.at(-1)?.estimate?.recovered ?? 0);
  const total = [...latest.values()].reduce((sum,item)=>sum+Number(item.actual),0);
  const complete = [...latest.values()].filter(item=>item.weekStatus==='Completada').length;
  const ceiling = Math.max(1,...[...latest.values()].map(item=>Number(item.actual)));
  const activeWeek = weeks.find(item=>item.week===selected);
  const actualEntry = recorded.find(item=>item.week===selected);

  function select(week) {
    setError('');
    setSelected(week);
  }

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const {data,error:failure} = await getSupabase().rpc('save_nexora_portal_project',{
        p_action:'progress',p_project:project.initiativeId,
        p_data:{...fields,title:'Material recuperado · Semana ' + selected,week:selected},
      });
      if (failure || !data) throw new Error('No se pudo guardar el avance. Revisa los valores e inténtalo otra vez.');
      await onSaved(data);
      setSelected(null);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="weekly-board" aria-label="Avance por semana">
    <div className="weekly-metrics">
      <div><ClipboardCheck size={20} aria-hidden="true"/><span>Semanas completadas</span><strong>{complete} de {weeks.length}</strong></div>
      <div><ChartNoAxesColumnIncreasing size={20} aria-hidden="true"/><span>{sample ? 'Recuperado en el ejemplo' : 'Recuperado acumulado'}</span><strong>{format.format(total)} kg</strong></div>
      <div><CalendarDays size={20} aria-hidden="true"/><span>Meta del plan</span><strong>{target > 0 ? format.format(target) + ' kg' : 'Por definir'}</strong></div>
    </div>
    <figure className="weekly-chart">
      <figcaption><h4>Material recuperado por semana</h4><p>{sample ? format.format(sample.actual) + ' kg de demostración. Al guardar un registro semanal, el gráfico usará las mediciones registradas.' : 'Cada barra muestra la última medición guardada de esa semana.'}</p></figcaption>
      {weeks.map(({week}) => {
        const item = latest.get(week);
        return <div className="weekly-chart-row" key={week}>
          <span>Semana {week}</span>
          <div className="weekly-track" aria-hidden="true">{item && <i style={{width:(Number(item.actual)/ceiling*100)+'%'}}/>}</div>
          <strong>{item ? format.format(item.actual) + ' kg' : 'Sin registro'}</strong>
        </div>;
      })}
    </figure>
    <h4>Ruta de trabajo</h4>
    <div className="weekly-cards">
      {weeks.map(({week,heading,body}) => {
        const item = latest.get(week);
        return <article className="weekly-card" key={week}>
          <div className="weekly-card-head"><span>Semana {week}</span><strong data-state={item?.weekStatus || 'Pendiente'}>{item?.weekStatus || 'Pendiente'}</strong></div>
          <h5>{heading.replace(/^Semana\s+\d+\s*[·:–-]?\s*/i,'') || 'Actividad de la semana'}</h5>
          <details><summary>Ver actividades</summary><p>{body}</p></details>
          {item?.notes && <p>{item.notes}</p>}
          <button type="button" className="secondary" disabled={busy} aria-expanded={selected===week}
            onClick={()=>select(selected===week ? null : week)}>{item && !sample ? 'Actualizar avance' : 'Registrar avance'}</button>
        </article>;
      })}
    </div>
    {activeWeek && <form ref={editor} key={selected} className="fields weekly-form" onSubmit={save}>
      <h4>Registrar avance de la semana {selected}</h4>
      <div className="weekly-form-fields">
        <label>Estado<select name="weekStatus" defaultValue={actualEntry?.weekStatus || 'En curso'}>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
        <label>Kilos recuperados esta semana<input name="actual" type="number" min="0" max="1000000" step="any" required defaultValue={actualEntry?.actual ?? ''}/></label>
        <label>Meta total del plan (kg)<input name="target" type="number" min=".01" max="1000000" step="any" required defaultValue={target > 0 ? target : ''}/></label>
      </div>
      <label>Observaciones<textarea name="description" maxLength={1000} defaultValue={actualEntry?.notes || ''}/></label>
      {error && <p role="alert">{error}</p>}
      <div className="project-actions"><button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar avance semanal'}</button>
        <button type="button" className="secondary" onClick={()=>select(null)} disabled={busy}>Cancelar</button></div>
    </form>}
  </section>;
}
