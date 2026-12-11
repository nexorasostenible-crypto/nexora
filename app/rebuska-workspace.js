'use client';

import { useState } from 'react';
import { roles } from '../lib/rebuska-operations.mjs';
import { ArrowRight, Check, BriefcaseBusiness, ClipboardList, CreditCard, Factory, MapPin, Package, ShieldCheck, Truck } from 'lucide-react';

const actions = {
  map: ['Explorar el mapa', MapPin],
  report: ['Reportar plástico', MapPin],
  market: ['Consultar el mercado', Package],
  publish: ['Publicar plástico disponible', Package],
  request: ['Publicar solicitud de compra', Factory],
};

export const workspaces = {
  admin: { title: 'Administración general', intro: 'Autoriza cuentas, gestiona el programa de puntos y supervisa las operaciones.', Icon: ShieldCheck, tabs: [['accounts','Accesos y perfiles'],['cards','Tarjetas REBUSKA'],['audit','Auditoría de sesiones'],['points','Catálogo de puntos'],['records','Operaciones']], actions: ['map','market'] },
  operator: { title: 'Punto de atención', intro: 'Inscribe recicladores, consulta sus tarjetas y registra operaciones en su nombre.', Icon: CreditCard, tabs: [['points','Atención y tarjetas'],['records','Operaciones de la tarjeta'],['community','Solicitudes y aliados']], actions: ['map','market'] },
  citizen: { title: 'Mis reportes', intro: 'Ubica y reporta plástico para que un equipo pueda organizar su recuperación.', Icon: MapPin, tabs: [['records','Mis reportes'],['updates','Novedades'],['community','Solicitudes y aliados']], actions: ['report','map'] },
  recycler: { title: 'Espacio del reciclador', intro: 'Encuentra lugares de recuperación, registra material y aporta a solicitudes industriales.', Icon: Package, tabs: [['records','Resumen'],['recoveries','Mis recuperaciones'],['stock','Mi material'],['orders','Mis aportes y entregas'],['benefits','REBUSKA Puntos'],['community','Solicitudes y aliados']], actions: ['map','report','publish','market'] },
  entrepreneur: { title: 'Excedentes de mi actividad', intro: 'Publica el plástico que genera tu actividad y consulta la demanda de las empresas transformadoras.', Icon: BriefcaseBusiness, tabs: [['records','Resumen'],['stock','Mis excedentes'],['orders','Mis aportes'],['community','Solicitudes y aliados']], actions: ['publish','market'] },
  buyer: { title: 'Compras industriales', intro: 'Solicita plástico, revisa los aportes de cada lote y verifica la recepción.', Icon: Factory, tabs: [['records','Resumen'],['orders','Mis solicitudes'],['receipts','Recepción y calidad'],['community','Solicitudes y aliados']], actions: ['request','market'] },
  collection: { title: 'Centro de acopio', intro: 'Registra material, organiza recuperaciones y aporta kilos a los pedidos industriales.', Icon: Package, tabs: [['records','Resumen'],['stock','Lotes de acopio'],['orders','Mis acopios'],['recoveries','Mis recuperaciones'],['community','Solicitudes y aliados']], actions: ['map','publish','market'] },
  logistics: { title: 'Coordinación logística', intro: 'Consulta los acopios que completaron su meta y programa las entregas.', Icon: Truck, tabs: [['records','Resumen'],['queue','Por programar'],['receipts','Entregas programadas'],['community','Solicitudes y aliados']], actions: ['market','map'] },
};

const roleTasks = {
  citizen: { records: ['Consultar el mapa de recuperación', 'Reportar plástico con foto y ubicación', 'Seguir el estado de mis reportes'], updates: ['Ver avisos sobre mis reportes y su recuperación'] },
  recycler: { benefits: ['Consulta el saldo de tu tarjeta vinculada y las recompensas disponibles'], recoveries: ['Consultar puntos de recuperación y su estado'], stock: ['Registrar y consultar kilos disponibles'], orders: ['Consultar compromisos, verificación y pagos'], records: ['Consultar y programar puntos de recuperación', 'Registrar plástico recuperado o material disponible', 'Aportar a un pedido y consultar el peso verificado y el pago registrado'] },
  entrepreneur: { stock: ['Publicar excedentes para venta o donación'], orders: ['Dar seguimiento al aporte de tus lotes'], records: ['Publicar excedentes de plástico para venta o donación', 'Indicar tipo, cantidad y lugar de recogida', 'Consultar solicitudes industriales y revisar mis aportes'] },
  buyer: { orders: ['Publicar pedidos y seguir su avance'], receipts: ['Verificar peso, calidad y pago de material recibido'], records: ['Publicar solicitudes de compra con cantidad y requisitos', 'Revisar los aportes que completan el pedido', 'Confirmar peso y calidad y anotar el pago realizado'] },
  collection: { stock: ['Registrar lotes recibidos y consultar kilos disponibles'], orders: ['Seguir los aportes de tus lotes a cada acopio'], recoveries: ['Consultar los puntos de recuperación de tu organización'], records: ['Registrar lotes recibidos o recuperados', 'Consultar puntos de recuperación y programar una recolección', 'Reunir aportes para solicitudes industriales'] },
  logistics: { queue: ['Programar fecha y punto de encuentro de acopios completos'], receipts: ['Consultar fecha, destino y estado de las entregas'], records: ['Consultar acopios que alcanzaron el peso solicitado', 'Programar fecha y condiciones de transporte', 'Consultar el estado de las entregas'] },
  operator: {
    points: ['Inscribir presencialmente a un reciclador con su consentimiento', 'Emitir o imprimir su tarjeta QR y buscarla por código', 'Consultar el saldo, registrar canjes e imprimir comprobantes'],
    records: ['Seleccionar una tarjeta para identificar a la persona atendida', 'Registrar material y aportes en su nombre', 'Consultar sus operaciones y anotar pagos cuando corresponda'],
  },
  admin: {
    accounts: ['Revisar solicitudes de cuenta', 'Aprobar o rechazar accesos', 'Asignar perfiles a cuentas confirmadas'],
    cards: ['Emitir tarjetas QR con consentimiento y asignarlas a un operador', 'Consultar tarjetas por código y volver a imprimirlas', 'Consultar el saldo de puntos de una tarjeta'],
    points: ['Registrar recompensas y patrocinadores', 'Actualizar el presupuesto y el inventario disponible', 'Consultar indicadores del programa de puntos'],
    records: ['Consultar reportes, lotes y solicitudes registradas', 'Revisar el avance del acopio y los resultados de las entregas'],
  },
};

const directory = [
  ['citizen', 'Reporta puntos con plástico.'],
  ['recycler', 'Recupera material y aporta kilos.'],
  ['entrepreneur', 'Publica excedentes de plástico.'],
  ['buyer', 'Compra y verifica material.'],
  ['collection', 'Recibe y consolida lotes.'],
  ['logistics', 'Coordina transporte y entregas.'],
  ['operator', 'Atiende a recicladores y emite tarjetas.'],
  ['admin', 'Gestiona accesos y operaciones.'],
];

export function ProfileGuide() {
  const [role, setRole] = useState('citizen');
  const [tab, setTab] = useState('records');
  const layout = workspaces[role];
  const area = roleTasks[role][tab] ? tab : layout.tabs[0][0];
  const { Icon } = layout;
  function select(key) {
    setRole(key);
    setTab(workspaces[key].tabs[0][0]);
    if (window.matchMedia('(max-width: 720px)').matches) {
      requestAnimationFrame(() => document.getElementById('rb-profile-detail')?.scrollIntoView({ block: 'nearest' }));
    }
  }

  return <section className="rb-section rb-profile-guide" id="perfiles" aria-labelledby="rb-profiles-title">
    <div className="rb-profile-directory-intro">
      <h2 id="rb-profiles-title">Encuentra tu perfil en REBUSKA</h2>
      <p>Selecciona cómo quieres participar para ver las herramientas que tendrás al iniciar sesión.</p>
    </div>
    <div className="rb-profile-directory" role="group" aria-label="Elegir perfil de REBUSKA">
      {directory.map(([key, description]) => {
        const RoleIcon = workspaces[key].Icon;
        return <button type="button" className="rb-profile-choice" key={key} data-role={key}
          aria-pressed={role === key} aria-controls="rb-profile-detail" onClick={() => select(key)}>
          <span className="rb-profile-choice-icon"><RoleIcon size={21} aria-hidden="true" /></span>
          <strong>{roles[key]}</strong>
          <small>{description}</small>
          <span className="rb-profile-choice-arrow">{role === key ? <Check size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}</span>
        </button>;
      })}
    </div>
    <article className="rb-profile-detail" id="rb-profile-detail" aria-labelledby="rb-profile-detail-title">
      <div className="rb-profile-detail-head">
        <span className="rb-profile-detail-icon"><Icon size={24} aria-hidden="true" /></span>
        <div><h3 id="rb-profile-detail-title">{layout.title}</h3><p>{layout.intro}</p></div>
        {!['admin','operator'].includes(role) && <a className="rb-primary" href={'/cuenta?modo=solicitud&destino=operaciones&perfil=' + role}>Solicitar este perfil <ArrowRight size={16} aria-hidden="true" /></a>}
      </div>
      <div className="rb-profile-detail-body">
        {layout.tabs.length > 1 && <nav className="rb-workspace-tabs" aria-label="Secciones del perfil seleccionado">
          {layout.tabs.filter(([key]) => key !== 'audit').map(([key,label]) => <button type="button" key={key} onClick={() => setTab(key)} aria-current={area === key ? 'page' : undefined}>{label}</button>)}
        </nav>}
        <ul>{(roleTasks[role][area] ?? ['Consultar publicaciones de ciudadanos', 'Coordinar aportes, retiros o apoyo según el perfil']).map(task => <li key={task}><Check size={17} aria-hidden="true" /><span>{task}</span></li>)}</ul>
        {role === 'recycler' && <p className="rb-profile-note">También puedes participar presencialmente con tu tarjeta. <a href="/#rebuska-puntos">Cómo funciona</a></p>}
      </div>
    </article>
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
