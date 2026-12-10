import { useEffect, useRef } from 'react';
import { X, Activity, BarChart3, ClipboardList, Ellipsis, Handshake, LayoutDashboard, Lightbulb } from 'lucide-react';
import AchievementBadges from './achievement-badges';

export const portalSections = [
  ['Mi ecosistema', 'Resumen'],
  ['Buscar', 'Necesidades'],
  ['Generar', 'Ideas y plan'],
  ['Conectar', 'Aliados'],
  ['Simular', 'Simulaciones'],
  ['Monitorear', 'Seguimiento'],
];

const portalMobile = [
  ['Mi ecosistema',LayoutDashboard,'Resumen'],
  ['Buscar',ClipboardList,'Necesidades'],
  ['Generar',Lightbulb,'Plan'],
  ['Conectar',Handshake,'Aliados'],
  ['Simular',BarChart3,'Simular'],
  ['Monitorear',Activity,'Seguimiento'],
];

export function BottomNavigation({items, more = [], current, onSelect, label}) {
  const moreRef = useRef(null);
  useEffect(() => {
    function dismiss(event) { const menu = moreRef.current; if (menu?.open && !menu.contains(event.target)) menu.open = false; }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  function button([key,Icon,title = key], inMenu = false) {
    return <button key={key} type="button" aria-current={current === key ? 'page' : undefined}
      onClick={event=>{
        if (inMenu) event.currentTarget.closest('details').open = false;
        onSelect(key,event.currentTarget);
      }}><Icon size={21} aria-hidden="true" /><span>{title}</span></button>;
  }
  return <nav className="nx-bottom-nav" aria-label={label}>
    {items.map(item=>button(item))}
    {more.length > 0 && <details ref={moreRef} className="nx-bottom-more" onKeyDown={event=>{
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary').focus();
      }
    }}>
      <summary data-active={more.some(([key])=>key===current)}><Ellipsis size={21} aria-hidden="true" /><span>Más</span></summary>
      <div className="nx-bottom-menu"><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"4px 8px"}}><span>Más opciones</span><button type="button" aria-label="Cerrar menú" onClick={()=>{moreRef.current.open=false;moreRef.current.querySelector("summary").focus();}} style={{width:"36px",minHeight:"36px",padding:0,display:"grid",placeItems:"center"}}><X size={20}/></button></div>{more.map(item=>button(item,true))}</div>
    </details>}
  </nav>;
}

export function PortalNavigation({ current, onSelect, mobile = false }) {
  return <><nav className={"portal-navigation" + (mobile ? " has-mobile-nav" : "")} aria-label="Módulos del portal">
    {portalSections.map(([key, label]) => <button key={key} type="button"
      className={current === key ? 'active' : ''} aria-current={current === key ? 'page' : undefined}
      onClick={() => onSelect(key)}>{label}</button>)}
  </nav>
    {mobile && <BottomNavigation items={portalMobile} current={current} label="Módulos del ecosistema" onSelect={(key,button)=>{
      const section = button.closest('.member-content');
      onSelect(key);
      requestAnimationFrame(()=>section?.scrollIntoView({block:'start'}));
    }} />}
  </>;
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
