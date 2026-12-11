'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, ChevronDown, LocateFixed, Search, MapPin, Package, CreditCard, ChartNoAxesColumnIncreasing, UserRound } from 'lucide-react';
import AccessAudit from './rebuska-access-audit';
import AccountAdmin from './rebuska-account-admin';
import RebuskaCarousel from './rebuska-carousel';
import MarketPreview from './rebuska-market-preview';
import CitizenReports, { CitizenHeader } from './rebuska-citizen';
import Community from './rebuska-community';
import PhotoField from './rebuska-photo-field';
import RecoveryMap from './rebuska-recovery-map';
import { localities, sectors } from '../lib/rebuska-territory.mjs';
import PointsGuide from './rebuska-benefits-card';
import { AccessGate, WorkspaceHeader, workspaces } from './rebuska-workspace';
import LegalNotice from './legal-notice';
import RecyclerBenefits from './rebuska-recycler-benefits';
import RebuskaPoints, { printPointDocument } from './rebuska-points';
import { memberByCode, pointsData } from '../lib/rebuska-points.mjs';
import { getSupabase } from '../lib/supabase';
import { actorName, distanceKm, expired, impact, initialOperations, isCollector, net, plastics, progress, reserved, roles, statuses } from '../lib/rebuska-operations.mjs';
import './rebuska-platform.css';

const cartagena = { lat: 10.4005, lng: -75.5105 };
const format = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const units = (n) => format.format(n) + ' kg';
const reportWeight = (kg) => kg == null ? 'Peso por estimar' : '≈ ' + units(kg);
const money = (n) => currency.format(n);
const localDate = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const dateLabel = (value) => value.slice(0, 10);

function PlasticSelect({ optional = false, value, name = 'material' }) {
  return <select name={name} required={!optional} defaultValue={value || ''}>
    <option value="">{optional ? 'Sin identificar' : 'Selecciona un plástico'}</option>
    {plastics.map((material) => <option key={material}>{material}</option>)}
  </select>;
}

function Quantity({ name = 'kg', min = '.01', max, value }) {
  return <input name={name} type="number" min={min} max={max} step=".01" defaultValue={value} required />;
}

function Scan({ image, session }) {
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  async function analyze() {
    setBusy(true);
    try {
      const response = await fetch('/api/circular-scan', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mime: 'image/jpeg', image: image.split(',')[1] }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Análisis no disponible.');
      setResult('Material probable: ' + data.material + '. ' + (data.limitations || ''));
    } catch (error) {
      setResult(error.message);
    } finally {
      setBusy(false);
    }
  }
  return <details className="rb-details">
    <summary>RebuskaScan</summary>
    <p>La identificación es orientativa. Confirma el plástico, el peso y la calidad físicamente. Se enviará la foto a Gemini si solicitas el análisis.</p>
    {session ? <button className="rb-secondary" type="button" disabled={!image || busy} onClick={analyze}>{busy ? 'Analizando…' : 'Analizar foto'}</button> : <p>Inicia sesión con una cuenta existente para usar la integración con Gemini.</p>}
    {result && <p role="status">{result}</p>}
  </details>;
}

function Form({ action, mutate, children, extras = {}, onDone, label, disabled = false }) {
  return <form className="rb-form" onSubmit={async (event) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (await mutate(action, { ...fields, ...extras })) onDone?.();
  }}>{children}<button className="rb-primary" disabled={disabled}>{label}</button></form>;
}

function ReportForm({ mutate, session, onDone, mapPoint, compact }) {
  const [image, setImage] = useState('');
  const [point, setPoint] = useState(() => mapPoint ?? { lat: '', lng: '' });
  useEffect(() => { if (mapPoint) setPoint(mapPoint); }, [mapPoint]);
  const [geoError, setGeoError] = useState('');
  return <section id={compact ? 'rb-citizen-report-form' : undefined} className={compact ? 'rb-card rb-report-compact' : 'rb-card'}>
    <h2>Reportar plástico</h2>
    <p>Reporta desde un lugar seguro. Marca como peligroso o inaccesible cualquier punto que requiera intervención autorizada.</p>
    <Form action="report" mutate={mutate} label="Guardar reporte" disabled={compact && (!image || point.lat === '')} extras={{ photo: image, ...(compact ? point : {}) }} onDone={onDone}>
      <PhotoField required onPhoto={setImage} />
      <label>Lugar<input name="location" required placeholder="Ej. playa o sector de Cartagena" maxLength={150} /></label>
      {!compact && <><label>Localidad, si la conoces<select name="locality" defaultValue=""><option value="">Por identificar</option>{Object.entries(localities).map(([key, item]) => <option key={key} value={key}>{item.title}</option>)}</select></label>
      <div className="rb-fields">
        <label>Latitud<input name="lat" type="number" step="any" min="10" max="11" required value={point.lat} onChange={(event) => setPoint({ ...point, lat: event.target.value })} /></label>
        <label>Longitud<input name="lng" type="number" step="any" min="-76" max="-74" required value={point.lng} onChange={(event) => setPoint({ ...point, lng: event.target.value })} /></label>
      </div></>}
      <div className="rb-actions"><button type="button" className="rb-secondary" onClick={() => {
        setGeoError('');
        if (!navigator.geolocation) { setGeoError('Ubicación no disponible. Puedes ' + (compact ? 'marcar el punto en el mapa.' : 'escribir las coordenadas.')); return; }
        navigator.geolocation.getCurrentPosition(({ coords }) => setPoint({ lat: coords.latitude, lng: coords.longitude }),
          () => setGeoError('No se pudo obtener la ubicación. Puedes ' + (compact ? 'marcar el punto en el mapa.' : 'escribir las coordenadas.')), { timeout: 8000 });
      }}><LocateFixed size={18} /> Usar mi ubicación</button>
      {compact && <a className="rb-secondary" href="#rb-report-map"><MapPin size={17} aria-hidden="true" /> Marcar en el mapa</a>}</div>
      {compact && <p role="status">{point.lat !== '' ? 'Ubicación seleccionada' : 'Selecciona la ubicación del punto.'}</p>}
      {geoError && <p role="status">{geoError}</p>}
      <label>{compact ? 'Nota (opcional)' : 'Descripción'}<textarea name="description" rows={compact ? 2 : undefined} required={!compact} maxLength={600} /></label>
      {!compact && <div className="rb-fields">
        <label>Tipo de plástico<PlasticSelect optional /></label>
        <label>Cantidad aproximada (kg)<Quantity /></label>
      </div>}
      <label>Condiciones de acceso<select name="access" required defaultValue=""><option value="">Selecciona las condiciones</option><option>Seguro desde espacio público</option><option>Peligroso</option><option>Inaccesible</option></select></label>
      {!compact && <Scan key={image} image={image} session={session} />}
    </Form>
  </section>;
}

function LotForm({ report, mutate, onDone, session }) {
  const [image, setImage] = useState('');
  return <section className="rb-card">
    <h3>{report ? 'Registrar material recuperado' : 'Publicar plástico disponible'}</h3>
    <Form action={report ? 'recover' : 'lot'} mutate={mutate} label="Guardar material" extras={{ reportId: report?.id, photo: image }} onDone={onDone}>
      <PhotoField onPhoto={setImage} />
      <div className="rb-fields">
        <label>Tipo de plástico<PlasticSelect value={report?.material} /></label>
        <label>Peso medido (kg)<Quantity /></label>
        <label>Modalidad<select name="operation"><option>Venta</option><option>Donación</option></select></label>
        <label>Precio mínimo por kg en COP<input name="price" type="number" min="0" step=".01" defaultValue="0" required /></label>
      </div>
      <label>Lugar de entrega o recogida<input name="pickup" maxLength={180} /></label>
      <label>Características, separación y limpieza<textarea name="description" required maxLength={600} /></label>
      <Scan key={image} image={image} session={session} />
    </Form>
  </section>;
}

function RequestForm({ mutate, onDone }) {
  return <section className="rb-card">
    <h2>Publicar solicitud industrial</h2>
    <Form action="request" mutate={mutate} label="Publicar solicitud" onDone={onDone}>
      <div className="rb-fields">
        <label>Tipo de plástico<PlasticSelect /></label>
        <label>Cantidad solicitada (kg)<Quantity /></label>
        <label>Modalidad<select name="operation"><option>Venta</option><option>Donación</option></select></label>
        <label>Precio ofrecido por kg en COP<Quantity min="0" name="price" value="0" /></label>
        <label>Fecha límite<input name="deadline" type="date" min={localDate()} required /></label>
        <label>Lugar de entrega<input name="destination" required maxLength={250} /></label>
      </div>
      <label>Condiciones de calidad<input name="quality" required maxLength={300} /></label>
      <label>Nivel de limpieza<input name="cleaning" required maxLength={300} /></label>
      <label>Condiciones de transporte<input name="transport" required maxLength={300} /></label>
    </Form>
  </section>;
}

function RequestCard({ request, state, actor, role, mutate, linkedCode, operator = false, operations = false }) {
  const amounts = progress(request);
  const matching = state.lots.filter((lot) => lot.actor === actor && lot.material === request.material && lot.operation === request.operation && lot.price <= request.price && reserved(state, lot.id) < lot.kg);
  const participantCount = request.participants ?? new Set(request.pledges.map((pledge) => pledge.actor)).size;
  const buyer = request.actor === actor;
  const canCoordinate = buyer || role === 'logistics';
  const labels = { open: 'Recibiendo aportes', delivery: 'Entrega programada', complete: 'Solicitud completada', partial: 'Entrega parcial verificada' };
  return <article className="rb-card">
    <div className="rb-between"><h3>{request.material} · {units(request.kg)}</h3><span className="rb-tag">{labels[request.status]}</span></div>
    <p>{request.operation} · {money(request.price)}/kg · Hasta el {dateLabel(request.deadline)}</p>
    <p>{request.destination} · {request.transport}</p>
    <p>Calidad: {request.quality}. Limpieza: {request.cleaning}.</p>
    <label>Avance del acopio <progress max={request.kg} value={amounts.committed} /></label>
    <p>{units(amounts.committed)} comprometidos · {units(amounts.verified)} verificados · {units(Math.max(0, request.kg - amounts.committed))} por comprometer.</p>
    {participantCount > 0 && <small>Participantes: {participantCount}.</small>}
    {(isCollector(actor) || role === 'entrepreneur') && request.status === 'open' && !expired(request.deadline) && matching.length > 0 && amounts.committed < request.kg && <details className="rb-details">
      <summary>Aportar al acopio</summary>
      <Form action="pledge" mutate={mutate} label="Comprometer aporte" extras={{ requestId: request.id }}>
        <label>Mi lote compatible<select name="lotId" required>{matching.map((lot) => <option value={lot.id} key={lot.id}>{lot.material} · {units(lot.kg - reserved(state, lot.id))} disponibles</option>)}</select></label>
        <label>Cantidad a comprometer (kg)<Quantity max={Math.round((request.kg - amounts.committed)*100)/100} /></label>
        <label>Mi costo estimado de transporte en COP<Quantity name="transport" min="0" value="0" /></label>
      </Form>
    </details>}
    {operations && canCoordinate && request.status === 'open' && amounts.committed === request.kg && <Form action="delivery" mutate={mutate} label="Programar entrega" extras={{ requestId: request.id }}>
      <label>Fecha de entrega<input name="date" type="date" min={localDate()} required /></label>
      <label>Coordinación del transporte<input name="transport" required maxLength={300} placeholder="Responsable y punto de encuentro" /></label>
    </Form>}
    {operations && request.delivery && <p>Entrega: {request.delivery.date} · {request.delivery.transport}</p>}
    {operations && request.pledges.filter((pledge) => buyer || role === 'admin' || pledge.actor === actor || (linkedCode && pledge.actor === linkedCode)).map((pledge) => <section className="rb-inset" key={pledge.id}>
      <strong>{actorName(pledge.actor)} · {units(pledge.kg)}</strong>
      <p>Precio acordado: {money(request.price)}/kg · Transporte: {money(pledge.transport)} · Descuentos: {money(pledge.discount ?? 0)}.</p>
      <p>Beneficio neto estimado: <b>{money(net(request, pledge))}</b> · Pago registrado: <b>{money(pledge.paid)}</b>.</p>
      {operator && pledge.paid > 0 && <button className="rb-secondary" type="button" onClick={() => printPointDocument('Comprobante de pago registrado', [actorName(pledge.actor), request.material + ' · ' + units(pledge.verifiedKg), 'Monto anotado: ' + money(pledge.paid), 'Referencia: ' + pledge.id])}>Imprimir comprobante de pago</button>}
      {pledge.verifiedKg !== null && <p>Peso verificado: {units(pledge.verifiedKg)} · Calidad: {pledge.quality}</p>}
      {buyer && request.status === 'delivery' && pledge.verifiedKg === null && <Form action="verify" mutate={mutate} label="Verificar aporte" extras={{ requestId: request.id, pledgeId: pledge.id }}>
        <label>Peso aceptado (kg)<Quantity min="0" max={pledge.kg} value={pledge.kg} /></label>
        <label>Resultado de calidad<input name="quality" required maxLength={300} /></label>
        <label className="rb-consent"><input type="checkbox" name="classified" /> Clasificación adecuada confirmada</label>
        <label>Descuento en COP<Quantity name="discount" min="0" value="0" /></label>
      </Form>}
      {(buyer || (operator && pledge.actor === actor)) && pledge.verifiedKg !== null && request.operation === 'Venta' && <details className="rb-details"><summary>Registrar pago recibido</summary>
        <Form action="payment" mutate={mutate} label="Guardar anotación" extras={{ requestId: request.id, pledgeId: pledge.id }}>
          <label>Monto recibido en COP<Quantity name="paid" min="0" max={Math.round((pledge.verifiedKg*request.price-pledge.discount)*100)/100} value={pledge.paid} /></label>
        </Form>
      </details>}
    </section>)}
  </article>;
}

function ReportCard({ report, actor, mutate, session, select, linkedCode }) {
  const canPrint = report.assignee === actor || (linkedCode && report.assignee === linkedCode);
  return <article className="rb-card">
    {report.photo && <img className="rb-card-photo" src={report.photo} alt={'Plástico reportado en ' + report.location} />}
    <div className="rb-between"><h3>{report.location}</h3><span className="rb-tag">{statuses[report.status]}</span></div>
    <p>{report.description}</p>
    <small>{report.material || 'Tipo sin identificar'} · {reportWeight(report.kg)} · {dateLabel(report.date)}</small>
    <p>Acceso: {report.access}</p>
    {report.access !== 'Seguro desde espacio público' && <p className="rb-warning">No ingreses ni intentes recuperarlo. Informa a la autoridad o al operador competente.</p>}
    {select && <button type="button" className="rb-secondary" onClick={() => select(report)}>Ver en el mapa</button>}
    {canPrint && ['scheduled','active'].includes(report.status) && <button type="button" className="rb-secondary" onClick={() => printPointDocument('Punto de recuperación asignado', [
      report.location,
      statuses[report.status] + ' · ' + report.access,
      (report.material || 'Tipo sin identificar') + ' · ' + reportWeight(report.kg),
      'Coordenadas: ' + report.lat + ', ' + report.lng,
      report.description,
      'Referencia del reporte: ' + report.id,
      ...(/^RB-[A-F0-9]{12}$/.test(report.assignee) ? ['Tarjeta REBUSKA: ' + report.assignee] : []),
    ].filter(Boolean))}>Imprimir punto asignado</button>}

    {isCollector(actor) && report.status === 'available' && report.access === 'Seguro desde espacio público' && <button className="rb-primary" onClick={() => mutate('reserve', { reportId: report.id })}>Programar recuperación</button>}
    {report.assignee === actor && report.status === 'scheduled' && <button className="rb-primary" onClick={() => mutate('start', { reportId: report.id })}>Iniciar recuperación</button>}
    {report.assignee === actor && report.status === 'active' && <details className="rb-details"><summary>Registrar plástico recuperado</summary><LotForm report={report} mutate={mutate} session={session} /></details>}
    {(report.actor === actor || report.assignee === actor) && ['available','scheduled','active'].includes(report.status) && <details className="rb-details"><summary>Reportar peligro o acceso imposible</summary>
      <Form action="unsafe" mutate={mutate} label="Marcar como no disponible" extras={{ reportId: report.id }}>
        <label>Motivo<select name="access"><option>Peligroso</option><option>Inaccesible</option></select></label>
      </Form>
    </details>}
  </article>;
}

function Recovery({ state, actor, mutate, session, query, reporting, setReporting, ready, initialReport, onReportSaved, linkedCode }) {
  const [selectedId, setSelectedId] = useState(initialReport?.id ?? null);
  const [focus, setFocus] = useState(initialReport ?? null);
  const [locality, setLocality] = useState('');
  const [filter, setFilter] = useState({});
  const [position, setPosition] = useState(null);
  const [draft, setDraft] = useState(null);
  const [geoError, setGeoError] = useState('');
  const citizen = actor?.startsWith('citizen:');
  const canReport = citizen || isCollector(actor);
  const change = (event) => setFilter({ ...filter, [event.target.name]: event.target.value });
  const rows = state.reports.filter((report) =>
    (!locality || report.locality === locality) &&
    (!query || (report.location + ' ' + report.description + ' ' + report.material).toLowerCase().includes(query)) &&
    (!filter.state || report.status === filter.state) && (!filter.material || report.material === filter.material) &&
    (!filter.min || report.kg >= Number(filter.min)) && (!filter.since || dateLabel(report.date) >= filter.since) &&
    (!filter.distance || distanceKm(position || cartagena, report) <= Number(filter.distance)));
  const selected = rows.find(report => report.id === selectedId);
  return <>
    <div className="rb-between"><div><h1>Mapa de recuperación</h1><p>Ubica reportes de plástico en playas, canales y otros sectores de Cartagena.</p></div>
      {canReport ? <button className="rb-primary" onClick={() => { setDraft(null); setReporting(!reporting); }}>{reporting ? 'Cerrar formulario' : 'Reportar plástico'}</button> :
      !session && <a className="rb-primary" href="/cuenta">Entrar para reportar</a>}
    </div>
    {reporting && canReport && <ReportForm mutate={mutate} session={session} compact={citizen} mapPoint={draft} onDone={() => { setDraft(null); setReporting(false); onReportSaved?.(); }} />}
    <section id="rb-report-map" className="rb-recovery-board">
      <div className="rb-recovery-toolbar">
        <label>Localidad<select value={locality} onChange={event => { setLocality(event.target.value); setSelectedId(null); setFocus(null); }}>
          <option value="">Toda Cartagena</option>{Object.entries(localities).map(([key, item]) => <option value={key} key={key}>{item.title}</option>)}
        </select></label>
        <label>Estado<select name="state" value={filter.state || ''} onChange={change}><option value="">Todos los estados</option>{Object.entries(statuses).map(([key, item]) => <option key={key} value={key}>{item}</option>)}</select></label>
        <label>Sector de referencia<select defaultValue="" onChange={event => {
          const sector = sectors.find(item => item.name === event.target.value);
          if (sector) setFocus({ ...sector });
        }}><option value="">Elegir un sector</option>{sectors.map(sector => <option key={sector.name}>{sector.name}</option>)}</select></label>
      </div>
      <div className="rb-recovery-layout">
        <div className="rb-recovery-canvas">
          <RecoveryMap reports={rows} locality={locality} focus={focus} draft={reporting ? draft : null}
            onSelect={setSelectedId} onPick={reporting && canReport ? ({ lat, lng }) => {
              if (lat >= 10 && lat <= 11 && lng >= -76 && lng <= -74) {
                setDraft({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
                if (citizen) document.getElementById('rb-citizen-report-form')?.scrollIntoView({ block: 'start' });
              }
            } : undefined} />
          <div className="rb-recovery-legend"><span>Marcador sólido: reporte</span><span>Círculo de color: referencia territorial</span></div>
          <div className="rb-recovery-legend" aria-label="Colores de las localidades">
            {Object.entries(localities).map(([key, item]) => <span key={key}><i style={{ borderColor: item.color }} aria-hidden="true" />{item.title}</span>)}
            <a href="https://pot.cartagena.gov.co/sites/default/files/2025-10/Sintesis_0.pdf#page=15" target="_blank" rel="noreferrer">Ver límites oficiales</a>
          </div>
          {reporting && canReport && <p className="rb-recovery-hint">Selecciona el lugar en el mapa y completa la ficha del reporte.</p>}
        </div>
        <aside className="rb-recovery-list" aria-label="Reportes de recuperación">
          <h2>{selected ? 'Punto seleccionado' : 'Reportes de recuperación'}</h2>
          {selected ? <>
            <button className="rb-secondary" onClick={() => setSelectedId(null)}>Volver a la lista</button>
            <ReportCard report={selected} actor={actor} linkedCode={linkedCode} mutate={mutate} session={session} />
          </> : <>
            {!session ? <p>Inicia sesión para consultar los reportes y participar en la recuperación.</p> :
              !ready ? <p>Cargando los reportes de tu cuenta…</p> :
              !rows.length ? <p>{state.reports.length ? 'No hay reportes con estos filtros. Los sectores siguen disponibles para orientarte.' : 'Aún no hay reportes registrados. Los círculos del mapa sirven de referencia para ubicarte.'}</p> :
              <><p>{rows.length} {rows.length === 1 ? 'reporte encontrado' : 'reportes encontrados'}</p><ul>
                {rows.map(report => <li key={report.id}><button type="button" onClick={() => { setSelectedId(report.id); setFocus(report); }}>
                  <strong>{report.location}</strong><small>{statuses[report.status]} · {report.material || 'Sin clasificar'} · {reportWeight(report.kg)}</small>
                </button></li>)}
              </ul></>}
          </>}
        </aside>
      </div>
      <details className="rb-recovery-more"><summary>Más filtros</summary>
        <div className="rb-fields">
          <label>Tipo de plástico<select name="material" onChange={change}><option value="">Todos</option>{plastics.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Desde<input type="date" name="since" onChange={change} /></label>
          <label>Peso mínimo (kg)<input type="number" min="0" name="min" onChange={change} /></label>
          <label>Distancia máxima (km)<input type="number" min="0" name="distance" onChange={change} /></label>
        </div>
        <button className="rb-secondary" type="button" onClick={() => {
          setGeoError('');
          navigator.geolocation?.getCurrentPosition(({ coords }) => setPosition({ lat: coords.latitude, lng: coords.longitude }),
            () => setGeoError('No se pudo acceder a tu ubicación. La distancia se mide desde el centro de Cartagena.'), { timeout: 8000 });
        }}><LocateFixed size={18} /> {position ? 'Distancia desde mi ubicación' : 'Usar mi ubicación como referencia'}</button>
        {geoError && <p role="status">{geoError}</p>}
      </details>
    </section>
  </>;
}

const pages = ['Inicio','Mapa de recuperación','Mercado del plástico','Mis operaciones'];
const operationalProfiles = ['recycler', 'entrepreneur', 'buyer', 'collection', 'logistics'];

export default function RebuskaPlatform() {
  const [state, setState] = useState(initialOperations);
  const [identity, setIdentity] = useState(null);
  const [pointWorkspace, setPointWorkspace] = useState(null);
  const workspaceStarted = useRef(false);
  const operationsUrl = '/api/rebuska?espacio=' + (pointWorkspace == null ? 'preferido' : pointWorkspace ? 'punto' : 'cuenta');
  const profile = identity?.role;
  const [activeCode, setActiveCode] = useState('');
  const operator = profile === 'operator';
  const activeMember = operator ? memberByCode(state, activeCode) : null;
  const actor = activeMember?.code ?? identity?.actor;
  const [view, setView] = useState('Inicio');
  const [selectedArea, setSelectedArea] = useState(null);
  const [sharedId, setSharedId] = useState('');
  const [openPublication, setOpenPublication] = useState(false);
  const [mapReport, setMapReport] = useState(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const destination = params.get('destino');
    const listing = params.get('publicacion');
    if (listing && /^[a-f0-9-]{36}$/i.test(listing)) {
      setSharedId(listing);
      setView('Mis operaciones');
      setSelectedArea('community');
    }
    if (destination === 'mapa') setView('Mapa de recuperación');
    if (destination === 'operaciones' || destination === 'publicar') setView('Mis operaciones');
    if (destination === 'publicar') {
      setSelectedArea('community');
      setOpenPublication(true);
    }
  }, []);
  const [reporting, setReporting] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [session, setSession] = useState(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [query, setQuery] = useState('');
  const [draftQuery, setDraftQuery] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const auth = getSupabase()?.auth;
    if (!auth) { setAuthResolved(true); return; }
    const { data } = auth.onAuthStateChange((_, current) => { setSession(current); if (!current) { setPointWorkspace(null); workspaceStarted.current = false; } setAuthResolved(true); });
    return () => data?.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setReady(false);
    setIdentity(null);
    setActiveCode('');
    setState(initialOperations);
    if (!session?.access_token) return;
    setFeedback(null);
    const controller = new AbortController();
    fetch(operationsUrl, { headers: { Authorization: 'Bearer ' + session.access_token }, signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        if (!workspaceStarted.current) {
          workspaceStarted.current = true;
          if (result.role === 'operator') {
            setView('Mis operaciones');
            setSelectedArea('points');
          } else if (operationalProfiles.includes(result.role)) {
            setView(current => current === 'Inicio' ? 'Mis operaciones' : current);
          }
        }
        setIdentity({ actor: result.actor, role: result.role, canOperate: result.canOperate });
        setState(result.state);
        setReady(true);
      }).catch(error => {
        if (!controller.signal.aborted) setFeedback({ error: true, text: error.message });
      });
    return () => controller.abort();
  }, [session?.access_token, operationsUrl]);

  async function mutate(action, fields, { localFeedback = false } = {}) {
    if (!ready) return localFeedback ? { ok: false, error: 'Vuelve a iniciar sesión para continuar.' } : false;
    try {
      const response = await fetch(operationsUrl, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, fields: operator ? { ...fields, asCard: activeCode } : fields }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      setState(result.state);
      if (localFeedback) return { ok: true };
      setFeedback(action === 'read' ? null : { error: false, text: 'Operación guardada.' });
      return result.state;
    } catch (error) {
      if (localFeedback) return { ok: false, error: error.message };
      setFeedback({ error: true, text: error.message });
      return false;
    }
  }
  async function signOut() {
    try {
      await fetch('/api/rebuska?espacio=cuenta', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ action: 'signOutAudit', fields: {} }), signal: AbortSignal.timeout(3500),
      });
    } catch {
      // Un fallo de auditoría no impide cerrar la sesión.
    } finally {
      await getSupabase()?.auth.signOut();
    }
  }

  function go(destination) {
    setSharedId('');
    setOpenPublication(false);
    setView(destination);
    setMapReport(null);
    setQuery('');
    setDraftQuery('');
    setReporting(false);
    setPublishing(false);
    setFeedback(null);
    window.scrollTo(0, 0);
  }
  function openWorkspaceAction(action) {
    if (action === 'map' || action === 'report') {
      go('Mapa de recuperación');
      if (action === 'report') setReporting(true);
    } else {
      go('Mercado del plástico');
      if (action === 'publish' || action === 'request') setPublishing(true);
    }
  }
  const layout = workspaces[profile];
  const area = layout?.tabs.some(([key]) => key === selectedArea) ? selectedArea : layout?.tabs[0]?.[0];
  const linkedCode = profile === 'recycler' ? pointsData(state).members[0]?.code : undefined;
  const belongsToRecycler = value => value === actor || Boolean(linkedCode && value === linkedCode);
  const notices = state.notices.filter(notice => belongsToRecycler(notice.to));
  const metrics = state.indicators ?? impact(state);
  const metricRows = [
    ['Plástico recuperado', units(metrics.recovered)], ['Entregado y verificado', units(metrics.verified)],
    ['Puntos atendidos', metrics.points], ['Recicladores con pago anotado', metrics.participants],
    ['Ingresos registrados', money(metrics.income)], ['Solicitudes completadas', metrics.completed],
    ['Empresas con solicitudes', metrics.companies], ['Acopios colaborativos', metrics.pooled],
  ];
  const openPurchases = state.requests.filter(request => request.operation === 'Venta' && request.status === 'open' && !expired(request.deadline));
  const requests = state.requests.filter((request) => !query || (request.material + ' ' + request.destination + ' ' + request.quality).toLowerCase().includes(query));
  const myReports = state.reports.filter((report) => profile === 'admin' || belongsToRecycler(report.actor) || belongsToRecycler(report.assignee));
  const myRequests = state.requests.filter((request) => profile === 'admin' || request.actor === actor || request.pledges.some(pledge => belongsToRecycler(pledge.actor)) || (profile === 'logistics' && progress(request).committed === request.kg));
  const waitingForDelivery = myRequests.filter(request => request.status === 'open' && !expired(request.deadline) && progress(request).committed >= request.kg);
  const deliveries = myRequests.filter(request => ['delivery', 'complete', 'partial'].includes(request.status));
  const operational = operationalProfiles.includes(profile);
  const panelRequests = area === 'queue' ? waitingForDelivery : area === 'receipts' ? deliveries :
    profile === 'buyer' ? myRequests.filter(request => request.status === 'open') : myRequests;
  const myLots = state.lots.filter((lot) => profile === 'admin' || belongsToRecycler(lot.actor));
  const availableKg = myLots.reduce((sum, lot) => sum + Math.max(0, lot.kg - reserved(state, lot.id)), 0);
  const myActiveRecoveries = myReports.filter(report => ['scheduled', 'active'].includes(report.status));
  const overview = {
    recycler: [['Puntos asignados', myActiveRecoveries.filter(report => belongsToRecycler(report.assignee)).length, 'recoveries'], ['Material disponible', units(availableKg), 'stock'], ['Solicitudes con aporte', myRequests.length, 'orders']],
    entrepreneur: [['Excedentes publicados', myLots.length, 'stock'], ['Material disponible', units(availableKg), 'stock'], ['Solicitudes con aporte', myRequests.length, 'orders']],
    collection: [['Lotes registrados', myLots.length, 'stock'], ['Material disponible', units(availableKg), 'stock'], ['Acopios con aporte', myRequests.length, 'orders']],
    buyer: [['Solicitudes abiertas', myRequests.filter(request => request.status === 'open' && !expired(request.deadline)).length, 'orders'], ['Recepciones por verificar', deliveries.filter(request => request.status === 'delivery').length, 'receipts'], ['Kilos verificados', units(deliveries.reduce((sum, request) => sum + progress(request).verified, 0)), 'receipts']],
    logistics: [['Acopios por programar', waitingForDelivery.length, 'queue'], ['Entregas programadas', deliveries.filter(request => request.status === 'delivery').length, 'receipts'], ['Entregas verificadas', deliveries.filter(request => request.status !== 'delivery').length, 'receipts']],
  };
  const citizen = Boolean(session && ready && profile === 'citizen');
  const recyclerWorkspace = Boolean(session && ready && profile === 'recycler');
  const showOperations = (citizen && view !== 'Mapa de recuperación') || (recyclerWorkspace && view === 'Inicio');
  const currentView = showOperations ? 'Mis operaciones' : view;
  const recyclerLayout = recyclerWorkspace ? { ...layout, title: 'Mis operaciones', intro: 'Ubica puntos, registra el plástico que recuperas y revisa tus entregas.', tabs: layout.tabs.filter(([key]) => key !== 'community') } : null;
  const publicHome = authResolved && (!session || ready) && currentView === 'Inicio';
  function openOperationsArea(next) {
    go('Mis operaciones');
    setSelectedArea(next);
  }
  return <div className={'rb-app' + (citizen ? ' rb-citizen-app' : '')}>
    <header className="rb-header">
      <div className="rb-header-inner">
        <button className="rb-brand" aria-label="REBUSKA, inicio" onClick={() => citizen || recyclerWorkspace ? openOperationsArea('records') : go('Inicio')}><img src="/rebuska/logo_claro.png" width="312" height="133" alt="REBUSKA" /></button>
        {authResolved && (!session || ready) && (!citizen && !recyclerWorkspace || ['Mapa de recuperación', 'Mercado del plástico'].includes(currentView)) && <form className="rb-search" onSubmit={(event) => { event.preventDefault(); setView(currentView === 'Mapa de recuperación' ? currentView : 'Mercado del plástico'); setPublishing(false); setReporting(false); setQuery(draftQuery.trim().toLowerCase()); }}>
          <Search size={19} aria-hidden="true" /><input aria-label="Buscar plástico o lugar" placeholder={currentView === 'Mapa de recuperación' ? 'Buscar playa, canal o material' : 'Buscar plástico o destino'} value={draftQuery} onChange={(event) => setDraftQuery(event.target.value)} /><button type="submit">Buscar</button>
        </form>}
        <div className="rb-tools">
          {authResolved && !session && <a className="rb-primary rb-header-signup" href="/cuenta?modo=solicitud">Solicitar cuenta</a>}
          {session && <details className="rb-popover"><summary aria-label={'Notificaciones: ' + notices.filter((notice) => !notice.read).length + ' sin leer'}><Bell size={20} aria-hidden="true" /> {notices.filter((notice) => !notice.read).length}</summary>
            <div className="rb-card">{notices.length ? notices.slice(0, 10).map((notice) => <p key={notice.id}>{notice.message}</p>) : <p>Sin notificaciones.</p>}
              {notices.some((notice) => !notice.read) && <button className="rb-secondary" onClick={() => mutate('read')}>Marcar como leídas</button>}
            </div>
          </details>}
          <details className={'rb-popover' + (profile ? ' rb-role-menu' : '')}>
            <summary aria-label={profile ? 'Opciones de cuenta del perfil ' + roles[profile] : undefined}>
              {profile ? <><UserRound size={17} aria-hidden="true" /><span>{roles[profile]}</span><ChevronDown size={15} aria-hidden="true" /></> : 'Perfil'}
            </summary>
            <div className="rb-card">
            <p>{profile ? roles[profile] : 'Acceso a REBUSKA'}</p>
            {(identity?.canOperate || pointWorkspace) && <button type="button" className="rb-secondary" onClick={event => {
              event.currentTarget.closest('details').open = false;
              setReady(false);
              go('Mis operaciones');
              const exitPoint = pointWorkspace ?? operator;
              setSelectedArea(exitPoint ? null : 'points');
              setPointWorkspace(!exitPoint);
            }}>{(pointWorkspace ?? operator) ? 'Volver a mi cuenta' : 'Atender en el punto REBUSKA'}</button>}
            {session ? <button className="rb-secondary" onClick={signOut}>Cerrar sesión de REBUSKA</button> : <a href="/cuenta">Iniciar sesión o solicitar cuenta</a>}
          </div></details>
        </div>
      </div>
      {authResolved && (!session || ready) && <nav className="rb-nav" aria-label="Navegación principal">{citizen ? <>
        <button type="button" aria-current={currentView === 'Mis operaciones' && area === 'records' ? 'page' : undefined} onClick={() => openOperationsArea('records')}>Inicio ciudadano</button>
        <button type="button" aria-current={currentView === 'Mapa de recuperación' ? 'page' : undefined} onClick={() => go('Mapa de recuperación')}>Mapa de recuperación</button>
        <button type="button" aria-current={currentView === 'Mis operaciones' && area === 'community' ? 'page' : undefined} onClick={() => openOperationsArea('community')}>Solicitudes y aliados</button>
        <button type="button" aria-current={currentView === 'Mis operaciones' && area === 'updates' ? 'page' : undefined} onClick={() => openOperationsArea('updates')}>Novedades</button>
      </> : recyclerWorkspace ? <button type="button" aria-current="page" onClick={() => openOperationsArea('records')}>Mis operaciones</button> : profile === 'admin' ? <>
        {pages.filter(destination => destination !== 'Mis operaciones').map(destination => <button type="button" key={destination} aria-current={currentView === destination ? 'page' : undefined} onClick={() => go(destination)}>{destination}</button>)}
        {layout.tabs.map(([key, label]) => <button type="button" key={key}
          aria-current={currentView === 'Mis operaciones' && area === key ? 'page' : undefined}
          onClick={() => openOperationsArea(key)}>{label}</button>)}
      </> : pages.map((destination) => <button type="button" key={destination} aria-current={currentView === destination ? 'page' : undefined} onClick={() => go(destination)}>{destination}</button>)}</nav>}

    </header>
    <main className="rb-main">
      {authResolved && !session && (openPublication || sharedId) && <section className="rb-card">
        <h1>{sharedId ? 'Ver publicación' : 'Nueva publicación'}</h1>
        <div className="rb-actions">
          <a className="rb-primary" href={sharedId ? '/cuenta?publicacion=' + sharedId : '/cuenta?destino=publicar'}>Iniciar sesión</a>
          <a className="rb-secondary" href="/cuenta?modo=solicitud&destino=publicar">Solicitar cuenta</a>
        </div>
      </section>}
      {authResolved && !session && !openPublication && !sharedId && ['Mis operaciones','Mapa de recuperación'].includes(currentView) && <AccessGate heading={currentView} />}
      {authResolved && !session && currentView === 'Mercado del plástico' && <MarketPreview query={query} />}
      {(!authResolved || (session && !ready)) && !feedback && <p role="status">Cargando las herramientas de tu perfil…</p>}
      {feedback && <p className={feedback.error ? 'rb-warning' : 'rb-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      {publicHome && <>
        <section className="rb-banner rb-banner-editorial">
          <div className="rb-banner-copy"><span className="rb-banner-location"><MapPin size={16} aria-hidden="true" /> Cartagena de Indias</span><h1>El plástico tiene una <span>segunda oportunidad</span></h1>
          <p>Conectamos a quienes recuperan el plástico en playas y canales con los centros de acopio y las empresas que lo transforman.</p>
          <div className="rb-actions">
            <button className="rb-primary" onClick={() => {
              if (!ready) { window.location.assign('/cuenta'); return; }
              go('Mapa de recuperación'); setReporting(true);
            }}>Reportar plástico <ArrowRight size={18} /></button>
            <button className="rb-secondary" onClick={() => go('Mercado del plástico')}>Ver oportunidades</button>
          </div>
          </div><RebuskaCarousel />
        </section>
        <section className="rb-section rb-home-section" aria-labelledby="rb-participate-title">
          <h2 id="rb-participate-title">¿Cómo quieres participar?</h2>
          <div className="rb-paths">
            <article className="rb-path">
              <span className="rb-path-icon"><MapPin size={23} aria-hidden="true" /></span>
              <h3>Recuperar plástico</h3>
              <p>Consulta el mapa para ubicar reportes en playas, canales y zonas turísticas.</p>
              <button type="button" onClick={() => go('Mapa de recuperación')}>Explorar el mapa <ArrowRight size={16} aria-hidden="true" /></button>
            </article>
            <article className="rb-path">
              <span className="rb-path-icon"><Package size={23} aria-hidden="true" /></span>
              <h3>Ofrecer o comprar plástico</h3>
              <p>Publica excedentes o encuentra material para una solicitud industrial.</p>
              <button type="button" onClick={() => go('Mercado del plástico')}>Abrir el mercado <ArrowRight size={16} aria-hidden="true" /></button>
            </article>
            <article className="rb-path">
              <span className="rb-path-icon"><CreditCard size={23} aria-hidden="true" /></span>
              <h3>REBUSKA Puntos</h3>
              <p>La tarjeta física permite consultar puntos y canjear recompensas en un centro autorizado.</p>
              {operator || profile === 'admin' ? <button type="button" onClick={() => go('Mis operaciones')}>Abrir atención presencial <ArrowRight size={16} aria-hidden="true" /></button> :
                <a className="rb-path-link" href="#rebuska-puntos">Ver la tarjeta y cómo funciona <ArrowRight size={16} aria-hidden="true" /></a>}
            </article>
          </div>
        </section>
        <PointsGuide />
        {ready && <section className="rb-section rb-home-section" aria-labelledby="rb-activity-title">
          <h2 id="rb-activity-title">Actividad reciente</h2>
          <div className="rb-activity-grid">
            <article className="rb-card rb-activity"><div className="rb-between"><h3>Puntos de recuperación</h3><button className="rb-secondary" onClick={() => go('Mapa de recuperación')}>Ver mapa</button></div>
              {state.reports.length ? <ul>{state.reports.slice(0, 3).map(report => <li key={report.id}><strong>{report.location}</strong><small>{statuses[report.status]} · {reportWeight(report.kg)}</small></li>)}</ul> :
                <p className="rb-empty">Aquí aparecerán los puntos a medida que se registren reportes.</p>}
            </article>
            <article className="rb-card rb-activity"><div className="rb-between"><h3>Solicitudes de compra</h3><button className="rb-secondary" onClick={() => go('Mercado del plástico')}>Ver mercado</button></div>
              {openPurchases.length ? <ul>{openPurchases.slice(0, 3).map(request => <li key={request.id}><strong>{request.material} · {units(request.kg)}</strong><small>{money(request.price)}/kg · {request.destination}</small></li>)}</ul> :
                <p className="rb-empty">Aquí aparecerán las solicitudes de compra vigentes de las empresas transformadoras.</p>}
            </article>
          </div>
        </section>}
        <section className="rb-impact-panel" aria-labelledby="rb-impact-title">
          <div className="rb-impact-title"><ChartNoAxesColumnIncreasing size={25} aria-hidden="true" /><h2 id="rb-impact-title">Impacto de la recuperación</h2></div>
          {ready ? <div className="rb-impact-grid">{metricRows.map(([label, value]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div> :
            <><p>{session ? 'Los indicadores se mostrarán cuando el registro esté disponible.' : 'Consulta cuánto plástico se ha recuperado, qué llegó a la industria y qué ingresos se han registrado.'}</p>
              {!session && <a className="rb-impact-link" href="/cuenta">Iniciar sesión para ver indicadores <ArrowRight size={16} aria-hidden="true" /></a>}</>}
        </section>
      </>}
      {recyclerWorkspace && <WorkspaceHeader layout={recyclerLayout}
        area={currentView === 'Mis operaciones' ? area : null} onArea={openOperationsArea} onAction={openWorkspaceAction} />}
      {operator && activeMember && view !== 'Mis operaciones' && <p className="rb-success">Atención activa: {activeMember.code}. <button className="rb-secondary" onClick={() => go('Mis operaciones')}>Volver a la tarjeta</button></p>}
      {session && ready && currentView === 'Mapa de recuperación' && <Recovery initialReport={mapReport} linkedCode={linkedCode} onReportSaved={profile === 'citizen' ? () => { setSelectedArea('records'); setView('Mis operaciones'); window.scrollTo(0, 0); } : undefined} ready={ready} state={state} actor={actor} mutate={mutate} session={session} query={query} reporting={reporting} setReporting={setReporting} />}
      {session && ready && currentView === 'Mercado del plástico' && <>
        <div className="rb-between"><h1>Mercado del plástico</h1>{(profile === 'buyer' || profile === 'entrepreneur' || isCollector(actor)) && <button className="rb-primary" onClick={() => setPublishing(!publishing)}>{publishing ? 'Cerrar formulario' : profile === 'buyer' ? 'Publicar solicitud' : 'Publicar material'}</button>}</div>
        {publishing && profile === 'buyer' && <RequestForm mutate={mutate} onDone={() => setPublishing(false)} />}
        {publishing && (profile === 'entrepreneur' || isCollector(actor)) && <LotForm mutate={mutate} onDone={() => setPublishing(false)} session={session} />}
        <section className="rb-section"><h2>Demanda industrial</h2>
          {!requests.some((request) => request.status === 'open' && !expired(request.deadline)) && <p>No hay solicitudes vigentes que coincidan.</p>}
          <div className="rb-grid">{requests.filter((request) => request.status === 'open' && !expired(request.deadline)).map((request) => <RequestCard key={request.id} request={request} state={state} actor={actor} role={profile} mutate={mutate} />)}</div>
        </section>
        {!recyclerWorkspace && <section className="rb-section"><h2>Material disponible</h2><div className="rb-grid">
          {state.lots.filter((lot) => lot.kg > reserved(state, lot.id) && (!query || (lot.material + ' ' + lot.description).toLowerCase().includes(query))).map((lot) => <article className="rb-card" key={lot.id}>
            {lot.photo && <img className="rb-card-photo" src={lot.photo} alt={'Lote de ' + lot.material} />}
            <h3>{lot.material} · {units(lot.kg - reserved(state, lot.id))}</h3><p>{lot.description}</p>{lot.pickup && <small>Entrega o recogida: {lot.pickup}</small>}<small>{lot.operation} · {money(lot.price)}/kg</small>
          </article>)}</div>
        </section>}
      </>}
      {session && ready && layout && currentView === 'Mis operaciones' && <>
        {citizen && area === 'records' && <Community actor={identity.actor} posts={state.community ?? []} profile={profile} mutate={mutate} token={session.access_token} onReport={() => openWorkspaceAction('report')} />}
        {citizen ? (area === 'records' && <CitizenHeader onReport={() => openWorkspaceAction('report')} onMap={() => go('Mapa de recuperación')} />) :
          profile === 'admin' ? <h1>{layout.tabs.find(([key]) => key === area)?.[1]}</h1> : recyclerWorkspace ? null :
          <WorkspaceHeader layout={layout} area={area} onArea={setSelectedArea} onAction={openWorkspaceAction} />}
        {area === 'community' && <Community actor={identity.actor} sharedId={sharedId} initialPublishing={openPublication && citizen} posts={state.community ?? []} profile={profile} mutate={mutate} token={session.access_token} />}
        {profile === 'citizen' && area !== 'community' && <CitizenReports reports={myReports} notices={notices} area={area}
          onReport={() => openWorkspaceAction('report')} onRead={() => mutate('read')}
          onFocus={report => { go('Mapa de recuperación'); setMapReport(report); }} />}

        {profile === 'admin' && area === 'accounts' && <><AccessAudit key="accounts" mode="accounts" token={session.access_token} /><AccountAdmin token={session.access_token} /></>}
        {profile === 'admin' && area === 'audit' && <AccessAudit key="audit" mode="audit" token={session.access_token} />}
        {profile === 'admin' && area === 'accounts' && <details className="rb-details"><summary>Cambiar el perfil de una cuenta activa</summary>
          <p>Usa esta opción cuando la persona ya haya activado y confirmado su cuenta. Para un acceso nuevo, revisa primero <strong>Solicitudes de cuenta</strong>.</p>
          <Form action="assignRole" mutate={mutate} label="Guardar perfil">
            <label>Correo de una cuenta confirmada<input name="email" type="email" autoComplete="off" required maxLength={254} /></label>
            <label>Perfil o permiso autorizado<select name="role">{['citizen','recycler','entrepreneur','collection','buyer','logistics','operator'].map(key => <option value={key} key={key}>{key === 'operator' ? 'Permitir atención en punto REBUSKA' : roles[key]}</option>)}<option value="operator_revoke">Retirar permiso de atención</option></select></label>
          </Form>
        </details>}
        {recyclerWorkspace && area === 'benefits' && <RecyclerBenefits state={state} />}
        {((area === 'points' && (operator || profile === 'admin')) || (area === 'cards' && profile === 'admin')) && <RebuskaPoints area={area} state={state} actor={profile} operatorId={identity.actor} activeCode={activeCode} setActiveCode={setActiveCode} mutate={mutate} go={go} />}
        {operator && area === 'records' && !activeMember && <section className="rb-card"><p>Selecciona la tarjeta de la persona que estás atendiendo para consultar sus operaciones.</p><button className="rb-primary" onClick={() => setSelectedArea('points')}>Abrir atención y tarjetas</button></section>}
        {operational && area === 'records' && <section className="rb-section" aria-label="Resumen del perfil">
          <h2>Resumen de trabajo</h2>
          <div className="rb-grid">{overview[profile].map(([label, value, tab]) =>
            <button className="rb-card rb-role-metric" type="button" key={label} onClick={() => openOperationsArea(tab)}>
              <strong>{value}</strong><span>{label}</span><ArrowRight size={17} aria-hidden="true" />
            </button>)}</div>
        </section>}
        {!operational && profile !== 'citizen' && area === 'records' && (!operator || activeMember) && !myReports.length && !myRequests.length && !myLots.length && <p className="rb-empty">Aún no hay operaciones registradas en este espacio.</p>}
        {(area === 'recoveries' || (!operational && profile !== 'citizen' && area === 'records' && myReports.length > 0)) &&
          <section className="rb-section">
            <div className="rb-between"><h2>Reportes y recuperaciones</h2>{area === 'recoveries' && <button className="rb-secondary" onClick={() => go('Mapa de recuperación')}>Explorar el mapa</button>}</div>
            {!myReports.length ? <p className="rb-empty">Tus reportes y recuperaciones aparecerán aquí.</p> : <div className="rb-grid">{myReports.map(report => <ReportCard key={report.id} report={report} actor={actor} linkedCode={linkedCode} mutate={mutate} session={session} />)}</div>}
          </section>}
        {(area === 'stock' || (!operational && profile !== 'citizen' && area === 'records' && myLots.length > 0)) &&
          <section className="rb-section">
            <div className="rb-between"><h2>{layout.tabs.find(([key]) => key === area)?.[1] === 'Mis excedentes' ? 'Mis excedentes' : 'Material registrado'}</h2>
              {area === 'stock' && <button className="rb-primary" onClick={() => openWorkspaceAction('publish')}>{profile === 'collection' ? 'Registrar lote' : 'Publicar material'}</button>}</div>
            {!myLots.length ? <p className="rb-empty">Todavía no hay lotes registrados en este perfil.</p> : <div className="rb-grid">{myLots.map(lot => <article className="rb-card" key={lot.id}>
              {lot.photo && <img className="rb-card-photo" src={lot.photo} alt={'Lote de ' + lot.material} />}
              <h3>{lot.material} · {units(lot.kg)}</h3><p>{units(Math.max(0, lot.kg - reserved(state, lot.id)))} disponibles</p>
              <small>{lot.operation} · {lot.description} · {dateLabel(lot.date)}</small>{lot.pickup && <p>Recogida: {lot.pickup}</p>}
            </article>)}</div>}
          </section>}
        {(['orders', 'queue', 'receipts'].includes(area) || (!operational && profile !== 'citizen' && area === 'records' && myRequests.length > 0)) &&
          <section className="rb-section">
            <div className="rb-between"><h2>{operational ? layout.tabs.find(([key]) => key === area)?.[1] : 'Acopios, entregas y resultados'}</h2>
              {area === 'orders' && <button className="rb-secondary" onClick={() => openWorkspaceAction(profile === 'buyer' ? 'request' : 'market')}>{profile === 'buyer' ? 'Publicar solicitud' : 'Ver solicitudes disponibles'}</button>}</div>
            {!panelRequests.length ? <p className="rb-empty">{area === 'queue' ? 'Los acopios que completen la cantidad solicitada aparecerán aquí para programar su entrega.' : area === 'receipts' ? 'Las entregas programadas y verificadas aparecerán aquí.' : 'Aún no hay solicitudes o aportes en esta sección.'}</p> :
              <div className="rb-grid">{panelRequests.map(request => <RequestCard key={request.id} request={request} state={state} actor={actor} role={profile} mutate={mutate} linkedCode={linkedCode} operator={operator} operations />)}</div>}
          </section>}
      </>}
    </main>
    {citizen && <p className="rb-photo-credit"><a href="https://commons.wikimedia.org/wiki/File:Boats_in_La_Boquilla.jpg">Fotografía de Bernard Gagnon</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · Reencuadrada</p>}
    <footer className="rb-site-footer"><div className="rb-footer">
      <div><strong>REBUSKA</strong><p>Recuperación y aprovechamiento del plástico en Cartagena.</p></div>
      <div className="rb-actions">{!session && <a href="/cuenta?modo=solicitud">Solicitar cuenta</a>}<LegalNotice /></div>
    </div></footer>
  </div>;
}
