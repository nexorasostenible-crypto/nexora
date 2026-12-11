'use client';

import { useState } from 'react';
import { roles } from '../lib/rebuska-operations.mjs';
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

const roleTasks = {
  citizen: { records: ['Consultar el mapa de recuperación', 'Reportar plástico con foto y ubicación', 'Seguir el estado de mis reportes'] },
  recycler: { records: ['Consultar y programar puntos de recuperación', 'Registrar plástico recuperado o material disponible', 'Aportar a un pedido y consultar el peso verificado y el pago registrado'] },
  entrepreneur: { records: ['Publicar excedentes de plástico para venta o donación', 'Indicar tipo, cantidad y lugar de recogida', 'Consultar solicitudes industriales y revisar mis aportes'] },
  buyer: { records: ['Publicar solicitudes de compra con cantidad y requisitos', 'Revisar los aportes que completan el pedido', 'Confirmar peso y calidad y anotar el pago realizado'] },
  collection: { records: ['Registrar lotes recibidos o recuperados', 'Consultar puntos de recuperación y programar una recolección', 'Reunir aportes para solicitudes industriales'] },
  logistics: { records: ['Consultar acopios que alcanzaron el peso solicitado', 'Programar fecha y condiciones de transporte', 'Consultar el estado de las entregas'] },
  operator: {
    points: ['Inscribir presencialmente a un reciclador con su consentimiento', 'Emitir o imprimir su tarjeta QR y buscarla por código', 'Consultar el saldo, registrar canjes e imprimir comprobantes'],
    records: ['Seleccionar una tarjeta para identificar a la persona atendida', 'Registrar material y aportes en su nombre', 'Consultar sus operaciones y anotar pagos cuando corresponda'],
  },
  admin: {
    accounts: ['Revisar solicitudes de cuenta', 'Aprobar o rechazar accesos', 'Asignar perfiles a cuentas confirmadas'],
    points: ['Registrar recompensas y patrocinadores', 'Actualizar el presupuesto y el inventario disponible', 'Consultar indicadores del programa de puntos'],
    records: ['Consultar reportes, lotes y solicitudes registradas', 'Revisar el avance del acopio y los resultados de las entregas'],
  },
};

export function ProfileGuide() {
  const [role, setRole] = useState('citizen');
  const [tab, setTab] = useState('records');
  const layout = workspaces[role];
  const area = roleTasks[role][tab] ? tab : layout.tabs[0][0];
  const { Icon } = layout;
  return <section className="rb-section rb-profile-guide" id="perfiles" aria-labelledby="rb-profiles-title">
    <h2 id="rb-profiles-title">Explora los perfiles de REBUSKA</h2>
    <p>Elige un perfil para ver las secciones y acciones que tendrá al entrar. Esta vista previa usa ejemplos de navegación y los datos de las operaciones permanecen privados.</p>
    <div className="rb-profile-guide-grid">
      <div className="rb-profile-options" aria-label="Perfiles de REBUSKA">
        {['citizen','recycler','entrepreneur','buyer','collection','logistics','operator','admin'].map(key => <button type="button"
          className="rb-secondary" key={key} aria-pressed={role === key}
          onClick={() => { setRole(key); setTab(workspaces[key].tabs[0][0]); }}>
          {roles[key]}<ArrowRight size={16} aria-hidden="true" />
        </button>)}
      </div>
      <article className="rb-card rb-profile-demo">
        <span className="rb-path-icon"><Icon size={23} aria-hidden="true" /></span>
        <h3>{layout.title}</h3><p>{layout.intro}</p>
        {layout.tabs.length > 1 && <nav className="rb-workspace-tabs" aria-label="Secciones de ejemplo">
          {layout.tabs.map(([key,label]) => <button type="button" key={key} onClick={() => setTab(key)} aria-current={area === key ? 'page' : undefined}>{label}</button>)}
        </nav>}
        <ul>{roleTasks[role][area].map(task => <li key={task}>{task}</li>)}</ul>
        {role === 'recycler' && <small>Si no tienes correo o celular, el operador puede atenderte con tu tarjeta física. <a href="/#rebuska-puntos">Cómo funciona la tarjeta</a></small>}
        {role !== 'admin' && <a className="rb-primary" href={'/cuenta?modo=solicitud&destino=operaciones&perfil=' + role}>Solicitar este perfil <ArrowRight size={16} aria-hidden="true" /></a>}
      </article>
    </div>
  </section>;
}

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
  const map = heading === 'Mapa de recuperación';
  const destination = map ? 'mapa' : 'operaciones';
  const Icon = map ? MapPin : ClipboardList;
  return <>
    <section className="rb-market-hero rb-access-hero">
      <div className="rb-market-hero-copy">
        <span className="rb-path-icon"><Icon size={24} aria-hidden="true" /></span>
        <h1>{heading}</h1>
        <p>{map ? 'Entra con tu cuenta aprobada para localizar los puntos habilitados de recuperación y consultar el estado de cada reporte.' : 'Consulta tus reportes, lotes y entregas en un solo lugar. Cuando entres, verás las herramientas de tu perfil.'}</p>
        <div className="rb-actions">
          <a className="rb-primary" href={'/cuenta?destino=' + destination}>Iniciar sesión <ArrowRight size={17} aria-hidden="true" /></a>
          <a className="rb-secondary" href={'/cuenta?modo=solicitud&destino=' + destination}>Solicitar cuenta</a>
        </div>
      </div>
      <img src={map ? '/rebuska/plastico-playa.webp' : '/rebuska/plastico-recuperado.webp'}
        alt={map ? 'Recolección de botellas de plástico en una playa' : 'Botellas y tapas separadas en un centro de acopio'}
        width="960" height="600" />
    </section>
    {!map && <ProfileGuide />}
  </>;
}
