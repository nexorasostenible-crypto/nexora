import { ArrowRight, BriefcaseBusiness, ClipboardList, CreditCard, Factory, MapPin, Package, ShieldCheck, Truck } from 'lucide-react';

const actions = {
  map: ['Explorar el mapa', MapPin],
  report: ['Reportar plástico', MapPin],
  market: ['Consultar el mercado', Package],
  publish: ['Publicar plástico disponible', Package],
  request: ['Publicar solicitud de compra', Factory],
};

export const workspaces = {
  admin: { title: 'Administración general', intro: 'Autoriza cuentas, gestiona el programa de puntos y supervisa las operaciones.', Icon: ShieldCheck, tabs: [['accounts','Accesos y perfiles'],['points','Catálogo de puntos'],['records','Operaciones']], actions: ['map','market'] },
  operator: { title: 'Punto de atención', intro: 'Inscribe recicladores, consulta sus tarjetas y registra operaciones en su nombre.', Icon: CreditCard, tabs: [['points','Atención y tarjetas'],['records','Operaciones de la tarjeta']], actions: ['map','market'] },
  citizen: { title: 'Mis reportes', intro: 'Ubica y reporta plástico para que un equipo pueda organizar su recuperación.', Icon: MapPin, tabs: [['records','Mis reportes']], actions: ['report','map'] },
  recycler: { title: 'Espacio del reciclador', intro: 'Encuentra lugares de recuperación, registra material y aporta a solicitudes industriales.', Icon: Package, tabs: [['records','Mi actividad']], actions: ['map','report','publish','market'] },
  entrepreneur: { title: 'Excedentes de mi actividad', intro: 'Publica el plástico que genera tu actividad y consulta la demanda de las empresas transformadoras.', Icon: BriefcaseBusiness, tabs: [['records','Mis lotes y aportes']], actions: ['publish','market'] },
  buyer: { title: 'Compras industriales', intro: 'Solicita plástico, revisa los aportes de cada lote y verifica la recepción.', Icon: Factory, tabs: [['records','Solicitudes y recepciones']], actions: ['request','market'] },
  collection: { title: 'Centro de acopio', intro: 'Registra material, organiza recuperaciones y aporta kilos a los pedidos industriales.', Icon: Package, tabs: [['records','Material y acopios']], actions: ['map','publish','market'] },
  logistics: { title: 'Coordinación logística', intro: 'Consulta los acopios que completaron su meta y programa las entregas.', Icon: Truck, tabs: [['records','Acopios y entregas']], actions: ['market','map'] },
};

export function WorkspaceHeader({ layout, area, onArea, onAction }) {
  const { title, intro, Icon, tabs } = layout;
  return <>
    <section className="rb-workspace-head">
      <div className="rb-workspace-heading"><span className="rb-path-icon"><Icon size={24} aria-hidden="true" /></span>
        <div><h1>{title}</h1><p>{intro}</p></div>
      </div>
      <div className="rb-actions">{layout.actions.map((key, index) => {
        const [label, ActionIcon] = actions[key];
        return <button type="button" className={index === 0 ? 'rb-primary' : 'rb-secondary'} onClick={() => onAction(key)} key={key}>
          <ActionIcon size={17} aria-hidden="true" />{label}
        </button>;
      })}</div>
    </section>
    {tabs.length > 1 && <nav className="rb-workspace-tabs" aria-label="Secciones del perfil">
      {tabs.map(([key, label]) => <button type="button" key={key} onClick={() => onArea(key)} aria-current={area === key ? 'page' : undefined}>{label}<ArrowRight size={15} aria-hidden="true" /></button>)}
    </nav>}
  </>;
}

export function AccessGate({ heading }) {
  return <section className="rb-card rb-access-gate">
    <span className="rb-path-icon"><ClipboardList size={21} aria-hidden="true" /></span>
    <h1>{heading}</h1>
    <p>Entra con tu cuenta aprobada para usar las herramientas asignadas a tu perfil.</p>
    <div className="rb-actions"><a className="rb-primary" href="/cuenta">Iniciar sesión</a><a className="rb-secondary" href="/cuenta?modo=solicitud">Solicitar cuenta</a></div>
  </section>;
}
