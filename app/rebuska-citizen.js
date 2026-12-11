'use client';

import { useState } from 'react';
import { ArrowRight, Bell, MapPin, ShieldAlert } from 'lucide-react';
import { statuses } from '../lib/rebuska-operations.mjs';
import { localities } from '../lib/rebuska-territory.mjs';

const groups = [
  { key: 'all', title: 'Enviados', accepts: () => true },
  { key: 'pending', title: 'Por atender', accepts: report => report.status === 'available' },
  { key: 'working', title: 'En recuperación', accepts: report => ['scheduled','active'].includes(report.status) },
  { key: 'recovered', title: 'Recuperados', accepts: report => report.status === 'recovered' },
  { key: 'unavailable', title: 'No disponibles', accepts: report => report.status === 'unavailable' },
];

export default function CitizenReports({ reports, notices, area, onReport, onFocus, onRead }) {
  const [filter, setFilter] = useState('all');
  const selected = groups.find(group => group.key === filter);
  const shown = reports.filter(selected.accepts);
  if (area === 'updates') return <section className="rb-section rb-citizen-updates" aria-label="Novedades de mis reportes">
    <div className="rb-between"><h2>Novedades de mis reportes</h2>
      {notices.some(notice => !notice.read) && <button type="button" className="rb-secondary" onClick={onRead}>Marcar como leídas</button>}
    </div>
    {!notices.length && <p className="rb-empty">Aquí podrás consultar las novedades que se registren sobre tus reportes.</p>}
    {notices.map(notice => <article key={notice.id} className="rb-card rb-citizen-update">
      <Bell size={18} aria-hidden="true" />
      <div><p>{notice.message}</p><small>{notice.date.slice(0, 10)}{!notice.read ? ' · Sin leer' : ''}</small></div>
    </article>)}
  </section>;

  return <section className="rb-section" aria-labelledby="rb-citizen-report-title">
    <h2 id="rb-citizen-report-title">Seguimiento de mis reportes</h2>
    <div className="rb-citizen-statuses" role="group" aria-label="Filtrar mis reportes por estado">
      {groups.map(group => <button type="button" key={group.key} className="rb-citizen-status"
        aria-pressed={filter === group.key} onClick={() => setFilter(group.key)}>
        <strong>{reports.filter(group.accepts).length}</strong><span>{group.title}</span>
      </button>)}
    </div>
    {!reports.length ? <div className="rb-card rb-citizen-empty">
      <span className="rb-path-icon"><MapPin size={23} aria-hidden="true" /></span>
      <h3>Todavía no has enviado reportes</h3>
      <p>Cuando detectes plástico acumulado, envía una foto y marca la ubicación.</p>
      <button className="rb-primary" type="button" onClick={onReport}>Crear mi primer reporte <ArrowRight size={16} aria-hidden="true" /></button>
    </div> : !shown.length ? <p className="rb-empty">Todavía no tienes reportes en este estado.</p> :
      <div className="rb-grid">{shown.map(report => <article className="rb-card" key={report.id}>
        {report.photo && <img className="rb-card-photo" src={report.photo} alt={'Plástico reportado en ' + report.location} />}
        <div className="rb-between"><h3>{report.location}</h3><span className="rb-tag" data-state={report.status}>{statuses[report.status]}</span></div>
        <p>{report.description}</p>
        <small>{report.date.slice(0, 10)} · {localities[report.locality]?.title ?? 'Localidad por identificar'}</small>
        <button className="rb-secondary" type="button" onClick={() => onFocus(report)}><MapPin size={16} aria-hidden="true" /> Ver mi reporte en el mapa</button>
      </article>)}</div>}
    <div className="rb-citizen-safety"><ShieldAlert size={19} aria-hidden="true" /><p>Reporta desde un sitio seguro. Si el punto está en el agua o el acceso es peligroso, indícalo en el formulario.</p></div>
  </section>;
}
