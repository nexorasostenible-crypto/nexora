import AchievementBadges from './achievement-badges';

export const portalSections = [
  ['Mi ecosistema', 'Resumen'],
  ['Buscar', 'Necesidades'],
  ['Generar', 'Ideas y plan'],
  ['Conectar', 'Aliados'],
  ['Simular', 'Simulaciones'],
  ['Monitorear', 'Seguimiento'],
];

export function PortalNavigation({ current, onSelect }) {
  return <nav className="portal-navigation" aria-label="Módulos del portal">
    {portalSections.map(([key, label]) => <button key={key} type="button"
      className={current === key ? 'active' : ''} aria-current={current === key ? 'page' : undefined}
      onClick={() => onSelect(key)}>{label}</button>)}
  </nav>;
}

export function PortalProgress({ projects, onTrack }) {
  return <section className="portal-overview">
    <h3>Seguimiento de proyectos</h3>
    {projects.length === 0 && <p>Cuando registres una necesidad, podrás abrir su seguimiento aquí.</p>}
    {projects.map(project => {
      const record = project.progress?.[0];
      const percentage = record ? Math.round(record.actual / record.target * 100) : null;
      return <article className="record" key={project.initiativeId}>
        <h4>{project.challenge}</h4>
        {record ? <>
          <p><strong>{record.actual} kg de {record.target} kg</strong> · {percentage} % de la meta</p>
          <progress aria-label="Avance frente a la meta" max={record.target} value={Math.min(record.actual, record.target)} />
          <p>Último registro: {new Date(record.date).toLocaleDateString('es-CO')}</p>
        </> : <p>Todavía no hay avances registrados.</p>}
        <AchievementBadges compact records={project.progress} />
        <button className="secondary" onClick={() => onTrack(project.initiativeId)}>Abrir seguimiento</button>
      </article>;
    })}
  </section>;
}
