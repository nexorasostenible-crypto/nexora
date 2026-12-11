'use client';

import { useEffect, useState } from 'react';
import {
  BriefcaseBusiness, LogOut, Activity, ArrowDownRight, ArrowRight, BarChart3, ChevronLeft, ChevronRight, CircleHelp,
  Globe2, House, Layers3, Leaf, Network, Search, Users, Trash2, ScanLine,
} from 'lucide-react';
import { project } from '../lib/motor.mjs';
import LegalNotice, { legalVersion } from './legal-notice';
import { getSupabase } from '../lib/supabase';
import { emptyScenario, latestRevisions } from '../lib/ecosystems';
import { useEcosystems } from '../lib/use-ecosystems';
import Connections from './connections';
import PoolingTool from './pooling-tool';
import AssistantChat from './assistant-chat';
import Business from './business';
import Circular from './circular';
import ReferenceHome from './reference-home';
import ReceiptSavings from './receipt-savings';
import { CredentialFields } from './access-form';
import { OrganizationCard, OrganizationForm, OrganizationPortal } from './organizations';
import HotelDemo, { hotelDemoId } from './hotel-demo';
import { BottomNavigation, PortalNavigation, PortalProgress } from './portal-navigation';
import AchievementBadges from './achievement-badges';
import { ImpactDemo, ModuleHeader, ProgressOverview, ScenarioHistory, SearchTopics, StartGenerating } from './module-tools';

const moduleLabels = {
  'NEXORA Circular': 'Mercado circular',
  'NEXORA Scan': 'REBUSKA Scan',
  'NEXORA Business': 'REBUSKA Business',
};

const moduleIcons = {
  'NEXORA Circular': 'market',
  'NEXORA Scan': 'scan',
  'Circular IA': 'ia',
  'Escanea y ahorra': 'agua_energia',
  'NEXORA Business': 'business',
  Generar: 'emprende',
  Conectar: 'conecta',
  Monitorear: 'impacto',
};

const functions = [
  ['Buscar', Search, 'Cuéntanos qué quieres mejorar'],
  ['Generar', Layers3, 'Encuentra ideas para empezar'],
  ['Conectar', Network, 'Identifica quién puede ayudarte'],
  ['Simular', BarChart3, 'Calcula cuánto podrías ahorrar'],
  ['Monitorear', Activity, 'Compara tu avance con tu meta'],
];
const example = 'Tengo un hotel en Cartagena. Nos sobran cáscaras y restos de comida. ¿Cómo podemos aprovecharlos?';
const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const simulationFields = [
  ['volume', '¿Cuántas unidades del recurso tienes al mes?', 100000000], ['rate', '¿Qué porcentaje podrías aprovechar?', 100],
  ['saving', '¿Cuánto ahorrarías o recibirías por unidad (pesos)?', 100000000], ['cost', '¿Cuánto costaría hacerlo al mes (pesos)?', 1000000000],
  ['participants', '¿Cuántas personas participarían?', 1000000],
];

function Mark({ small = false }) {
  return <img className={`rebuska-mark ${small ? 'small' : ''}`} src="/rebuska/icono_app.png" width={224} height={225} alt="" />;
}

export default function Home() {
  const [view, setView] = useState('Inicio');
  const [portalId, setPortalId] = useState(null);
  const [showEcosystemIndex, setShowEcosystemIndex] = useState(false);
  const [credentialTarget, setCredentialTarget] = useState(null);
  const [hotelSection, setHotelSection] = useState('Mi ecosistema');
  const [organizationQuery, setOrganizationQuery] = useState('');
  const [organizationType, setOrganizationType] = useState('');
  const [pendingChallenge, setPendingChallenge] = useState('');
  const [organizationForm, setOrganizationForm] = useState(null);
  const [ecosystemSource,setEcosystemSource]=useState(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('portal');
    if (params.get('vista') === 'ahorro') {
      setView('Escanea y ahorra');
    } else if (id && /^[a-f\d-]{36}$/i.test(id)) {
      setPortalId(id);
      if (id === hotelDemoId && params.get('modulo') === 'seguimiento') setHotelSection('Monitorear');
      setView('Mi ecosistema');
    } else if (params.get('vista') === 'ecosistema') {
      setShowEcosystemIndex(true);
      setView('Mi ecosistema');
    }
  }, []);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [records, setRecords] = useState([]);
  const [storageError, setStorageError] = useState('');
  const [cloud, setCloud] = useState(null);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [cloudRecords, setCloudRecords] = useState([]);
  const [authNotice, setAuthNotice] = useState('');
  const [syncing, setSyncing] = useState(false);


  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nexora-avances') || '[]');
      if (Array.isArray(saved)) setRecords(saved);
    } catch {
      setStorageError('Este navegador no pudo leer el historial local.');
    }
  }, []);

  useEffect(() => {
    const client = getSupabase();
    if (!client) { setAuthReady(true); return; }
    setCloud(client);
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => {
      if (next?.user?.app_metadata?.nexora_role === 'organization') {
        const requestedPortal = new URLSearchParams(window.location.search).get('portal');
        if (requestedPortal === hotelDemoId) {
          setSession(null);
          setAuthReady(true);
          return;
        }
        window.location.replace('/portal');
        return;
      }
      setSession(next);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  const [legalAcceptedUser,setLegalAcceptedUser] = useState(null);
  const [legalLookup,setLegalLookup] = useState(null);
  const legalAccepted = Boolean(userId && legalAcceptedUser === userId);
  useEffect(() => {
    if (!cloud || !userId) return;
    let current = true;
    cloud.from('legal_acceptances').select('version').eq('user_id',userId).eq('version',legalVersion).maybeSingle().then(({data,error})=>{
      if (!current) return;
      if (!error && data) setLegalAcceptedUser(userId);
      setLegalLookup({userId,error:Boolean(error)});
    });
    return ()=>{current=false;};
  },[cloud,userId]);
  const ecosystems = useEcosystems(cloud, userId);
  const { workspace, loaded, update, save, revisions, localError, cloudError, retrySync } = ecosystems;
  const [pendingTrash, setPendingTrash] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [recentDeletion, setRecentDeletion] = useState(null);
  const [trashNotice, setTrashNotice] = useState('');
  const allSaved = latestRevisions(revisions);
  const organizations = allSaved.filter(item => item.kind === 'organization' && !item.inTrash);
  const organizationTypes = [...new Set(organizations.map(item=>item.organization.type).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  const normalizeOrganization = value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const query = normalizeOrganization(organizationQuery.trim());
  const visibleOrganizations = organizations.filter(({organization})=>
    (!organizationType || organization.type === organizationType)
    && normalizeOrganization([organization.name,organization.location].filter(Boolean).join(' ')).includes(query)
  );
  const trashedOrganizations = allSaved.filter(item => item.kind === 'organization' && item.inTrash);
  const isHotelDemo = portalId === hotelDemoId;
  const scopedId = portalId || (showEcosystemIndex ? null : workspace.organizationId) || null;
  const organization = organizations.find(item => item.initiativeId === scopedId);
  useEffect(() => {
    if (!credentialTarget || organization?.initiativeId !== credentialTarget || view !== 'Mi ecosistema') return;
    const details = document.getElementById('ecosystem-credentials');
    if (!details) return;
    details.open = true;
    details.scrollIntoView({block:'start'});
    details.querySelector('summary')?.focus({preventScroll:true});
    setCredentialTarget(null);
  }, [credentialTarget, organization?.initiativeId, view]);
  const projects = allSaved.filter(item => item.kind !== 'organization' && (item.organizationId || null) === scopedId);
  const initiatives = projects.filter(item => !item.inTrash);
  const trashed = projects.filter(item => item.inTrash);
  const historyRevisions = revisions.filter(item => !item.visibility);
  const active = initiatives.find(item => item.initiativeId === workspace.activeId);
  const { result, challenge: submitted } = active || {};
  const scopedProgress = Boolean(active);
  const progressDraft = scopedProgress ? workspace.projectProgressDrafts?.[active.initiativeId] || {} : workspace.progressDraft;
  const challenge = scopedId ? workspace.organizationDrafts?.[scopedId] || '' : workspace.draft;
  const workingScenario = active ? workspace.scenarioDrafts?.[active.initiativeId] : workspace.scratchScenario;
  const scenario = workingScenario || active?.scenario || emptyScenario;
  const visibleProjection = active
    ? JSON.stringify(scenario) === JSON.stringify(active.scenario) ? active.projection : null
    : workspace.scratchProjection;

  function setChallenge(draft) {
    update(previous => scopedId ? {
      ...previous, organizationDrafts: { ...previous.organizationDrafts, [scopedId]: draft },
    } : { ...previous, draft });
  }

  function saveInitiative(changes) {
    const { id, savedAt, syncedTo, synced, inTrash, ...snapshot } = active;
    save({ ...snapshot, ...changes });
  }

  function updateConnectionDraft(key, changes) {
    update(previous => {
      const drafts = previous.connectionDrafts?.[active.initiativeId] || {};
      return { ...previous, connectionDrafts: {
        ...previous.connectionDrafts, [active.initiativeId]: { ...drafts, [key]: { ...drafts[key], ...changes } },
      } };
    });
  }

  function saveConnection(connection, draftKey) {
    const connections = active.connections || [];
    if (connection.catalogId && connections.some(item => item.catalogId === connection.catalogId && item.id !== connection.id)) return;
    const next = connections.some(item => item.id === connection.id)
      ? connections.map(item => item.id === connection.id ? connection : item)
      : [...connections, connection];
    saveInitiative({ connections: next });
    if (!draftKey) return;
    update(previous => {
      const drafts = { ...previous.connectionDrafts?.[active.initiativeId] };
      delete drafts[draftKey];
      return { ...previous, connectionDrafts: { ...previous.connectionDrafts, [active.initiativeId]: drafts } };
    });
  }

  function setProjectVisibility(item, visibility) {
    const previousEvents = revisions.filter(revision => revision.initiativeId === item.initiativeId && revision.visibility);
    const latestTime = previousEvents.reduce((time, event) => Math.max(time, Date.parse(event.savedAt)), 0);
    const savedAt = new Date(Math.max(Date.now(), latestTime + 1)).toISOString();
    save({ initiativeId: item.initiativeId, visibility }, { activate: false, savedAt });
    setPendingTrash(null);
    setTrashNotice(item.kind === 'organization' ? (visibility === 'trashed' ? 'Ecosistema movido a la papelera.' : 'Ecosistema restaurado.') : (visibility === 'trashed' ? 'Proyecto movido a la papelera.' : 'Proyecto restaurado.'));
  }

  function openOrganization(id, showCredentials = false) {
    setCredentialTarget(showCredentials ? id : null);
    setShowEcosystemIndex(false);
    const challengeToMove = id && !showCredentials ? pendingChallenge : '';
    update(previous => ({ ...previous, organizationId: id, activeId: null,
      ...(challengeToMove ? {organizationDrafts:{...previous.organizationDrafts,[id]:challengeToMove}} : {}),
    }));
    if (challengeToMove) setPendingChallenge('');
    go(challengeToMove ? 'Buscar' : 'Mi ecosistema');
  }

  async function saveOrganization(fields, documentNumber) {
    const id = organizationForm === 'new' ? crypto.randomUUID() : organizationForm.initiativeId;
    if (documentNumber) {
      const { error } = await cloud.from('organization_documents').upsert({
        organization_id: id, owner_id: userId, representative_document: documentNumber,
      }, { onConflict: 'owner_id,organization_id' });
      if (error) throw new Error('No se pudo guardar la cédula. Revisa tu sesión e intenta de nuevo.');
    }
    save({ initiativeId: id, kind: 'organization', organization: fields }, { activate: false });
    const draftKey = organizationForm === 'new' ? 'new' : id;
    update(previous => {
      const drafts = { ...previous.organizationFormDrafts };
      delete drafts[draftKey];
      return { ...previous, organizationFormDrafts: drafts };
    });
    if (organizationForm === 'new' && ecosystemSource) assignOrganization(ecosystemSource,id);
    setEcosystemSource(null);
    setOrganizationForm(null);
    openOrganization(id);
  }

  function createFromSearch() {
    if (!legalAccepted) { window.location.href='/acceso'; return; }
    if (organization) { go('Mi ecosistema'); return; }
    if (!active) return;
    setEcosystemSource(active);
    const home=/\b(casa|hogar|vivienda)\b/i.test(active.challenge);
    update(previous=>({...previous,organizationFormDrafts:{...previous.organizationFormDrafts,new:{name:'',type:home?'Hogar o vivienda':'Otra organización',activity:active.challenge,environmentalGoal:active.result?.summary||''}}}));
    setOrganizationForm('new');
    go('Mi ecosistema');
  }

  function assignOrganization(item, organizationId) {
    if (!organizationId) return;
    const { id, savedAt, syncedTo, synced, inTrash, ...snapshot } = item;
    save({ ...snapshot, organizationId }, { activate: false });
    setTrashNotice('Proyecto movido al espacio de la organización.');
  }

  function openInitiative(item) {
    update(previous => ({ ...previous, activeId: item.initiativeId }));
    go('Buscar');
  }

  function downloadBackup() {
    const data = new Blob([JSON.stringify({ ...workspace, revisions, progress: [...cloudRecords, ...records] }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'REBUSKA-respaldo.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setScenario(values) {
    update(previous => active ? {
      ...previous, scenarioDrafts: { ...previous.scenarioDrafts, [active.initiativeId]: values },
    } : { ...previous, scratchScenario: values, scratchProjection: null });
  }

  function calculate(event) {
    event.preventDefault();
    const estimate = project(Object.fromEntries(Object.entries(scenario).map(([key, value]) => [key, Number(value)])));
    const calculation = { id: crypto.randomUUID(), scenario, estimate };
    if (active) {
      saveInitiative({ scenario, projection: estimate, simulations: [...(active.simulations || []), calculation] });
    } else {
      update(previous => ({ ...previous, scratchScenario: scenario, scratchProjection: estimate, scratchSimulations: [...(previous.scratchSimulations || []), calculation] }));
    }
  }
  useEffect(() => {
    setCloudRecords([]);
    if (!cloud || !userId) return;
    let current = true;
    cloud.from('measurements')
      .select('id, target_kg, actual_kg, recorded_at, initiatives(challenge)')
      .eq('owner_id', userId).order('recorded_at', { ascending: false }).limit(100)
      .then(({ data, error }) => {
        if (!current) return;
        if (error) setStorageError('No se pudo cargar el historial de Supabase.');
        else setCloudRecords(previous => {
          const incoming = data.map(row => ({
            id: row.id, initiative: row.initiatives.challenge, target: row.target_kg,
            actual: row.actual_kg, date: row.recorded_at,
          }));
          const ids = new Set(incoming.map(row => row.id));
          return [...previous.filter(row => !ids.has(row.id)), ...incoming];
        });
      });
    return () => { current = false; };
  }, [cloud, userId]);

  async function sendLogin(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email').trim();
    setSyncing(true);
    setAuthNotice('');
    try {
      const { error } = await cloud.auth.signInWithOtp({
        email, options: { shouldCreateUser: true, emailRedirectTo: portalId ? `${window.location.origin}/?portal=${portalId}` : window.location.origin },
      });
      setAuthNotice(error ? 'No se pudo enviar el acceso. Verifica que ese correo esté habilitado.' : 'Revisa tu correo para abrir el enlace de acceso.');
    } finally {
      setSyncing(false);
    }
  }

  async function signOut() {
    if (!cloud || signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      const {error:failure} = await cloud.auth.signOut();
      if (failure) throw failure;
      window.location.assign('/acceso');
    } catch {
      setSignOutError('No se pudo cerrar la sesión. Inténtalo de nuevo.');
      setSigningOut(false);
    }
  }

  const accessAction = !authReady ? null : session
    ? <button type="button" className="secondary" disabled={signingOut} onClick={signOut}><LogOut size={17} aria-hidden="true" /> {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</button>
    : <a className="secondary" href="/acceso">Iniciar sesión</a>;

  function go(destination) {
    if (destination === 'Mi ecosistema') setHotelSection('Mi ecosistema');
    setView(destination);
    window.scrollTo(0, 0);
  }

  async function search(textInput, destination = 'Buscar') {
    if (scopedId && !organization) return;
    const text = textInput.trim();
    if (text.length < 12) {
      setError('Describe tu desafío con al menos 12 caracteres.');
      return;
    }
    if (!organization) {
      if (text === example) { window.location.assign('/?portal=' + hotelDemoId); return; }
      setPendingChallenge(text);
      setShowEcosystemIndex(true);
      setError('');
      go('Mi ecosistema');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/motor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          challenge: text, demo: text === example && !organization,
          context: organization ? Object.fromEntries(['name','type','location','environmentalGoal','activity','resources','constraints','budget','operatingScale'].map(key => [key, organization.organization[key]])) : {},
          history: organization ? initiatives.slice(0, 5).map(item => ({
            challenge: item.challenge, plan: item.actionPlan || item.solution?.detail,
            progress: (item.progress || []).slice(0, 4).map(({date,actual,target,notes,unit}) => ({date,actual,target,notes,unit})),
          })) : [],
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      save({ initiativeId: crypto.randomUUID(), challenge: text, result: data, organizationId: organization.initiativeId });
      go(destination);
    } catch (failure) {
      setError(failure.message || 'No se pudo analizar el desafío. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProgress(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const initiative = data.get('initiative').trim();
    const target = Number(data.get('target'));
    const actual = Number(data.get('actual'));
    if (!initiative || !Number.isFinite(target) || !Number.isFinite(actual) || target <= 0 || actual < 0) {
      setStorageError('Escribe una iniciativa y una meta mayor que cero.');
      return;
    }
    const record = { initiative, target, actual, unit: scopedProgress ? (progressDraft.unit || active?.scenario?.unit || 'kg') : 'kg', date: new Date().toISOString() };
    const submittedDraft = progressDraft;
    if (scopedProgress) {
      const progress = { ...record, id: crypto.randomUUID(), dimension: progressDraft.dimension || 'ambiental', indicator: String(progressDraft.indicator || initiative).slice(0,200), period: String(progressDraft.period || '').slice(0,80), notes: String(progressDraft.notes || '').slice(0,1000), evidence: String(progressDraft.evidence || '').slice(0,500), verification: 'resultado reportado por usuario' };
      saveInitiative({ progress: [progress, ...(active.progress || [])] });
      update(previous => ({ ...previous, projectProgressDrafts: {
        ...previous.projectProgressDrafts, [active.initiativeId]: {},
      } }));
      setStorageError('');
      return;
    }
    if (cloud && userId) {
      if (syncing) return;
      if (initiative.length < 12) {
        setStorageError('Escribe un nombre de proyecto de al menos 12 caracteres.');
        return;
      }
      const id = submittedDraft.id || crypto.randomUUID();
      update(previous => ({ ...previous, progressDraft: { ...submittedDraft, id } }));
      setSyncing(true);
      setStorageError('');
      try {
        const { error } = await cloud.rpc('record_progress', {
          p_id: id, p_initiative: initiative, p_target: target, p_actual: actual,
        });
        if (error) throw error;
        setCloudRecords(previous => [{ ...record, id }, ...previous.filter(item => item.id !== id)]);
        update(previous => previous.progressDraft.id === id ? { ...previous, progressDraft: {} } : previous);
      } catch {
        setStorageError('Supabase no confirmó el guardado. Reintenta para confirmar este mismo avance.');
      } finally {
        setSyncing(false);
      }
      return;
    }
    const next = [record, ...records];
    try {
      localStorage.setItem('nexora-avances', JSON.stringify(next));
      setRecords(next);
      setStorageError('');
      update(previous => ({ ...previous, progressDraft: {} }));
    } catch {
      setStorageError('No se pudo guardar el avance en este navegador.');
    }
  }

  function progressField(name, value) {
    update(previous => scopedProgress ? {
      ...previous, projectProgressDrafts: {
        ...previous.projectProgressDrafts, [active.initiativeId]: { ...previous.projectProgressDrafts?.[active.initiativeId], [name]: value },
      },
    } : { ...previous, progressDraft: { ...previous.progressDraft, id: null, [name]: value } });
  }

  const history = scopedId
    ? initiatives.flatMap(project => project.progress || []).sort((left, right) => right.date.localeCompare(left.date))
    : [...initiatives.flatMap(item => item.progress || []), ...cloudRecords, ...records].sort((left, right) => right.date.localeCompare(left.date));
  const savingsDestination = ['Escanea y ahorra', ScanLine];
  const destinations = portalId ? [['Mi ecosistema', Leaf], ...(organization && !isHotelDemo ? functions : []), savingsDestination] : [['Inicio', House], ['NEXORA Circular', Leaf], ['NEXORA Scan', ScanLine], ['Circular IA', Layers3], ['Trazabilidad', Network], ...functions, savingsDestination, ['Mi ecosistema', Leaf], ['NEXORA Business', BriefcaseBusiness]];
  const searchForm = <form className="search-form" onSubmit={event => {
    event.preventDefault();
    void search(challenge);
  }}>
    <label className="search-box">
      <Search size={23} aria-hidden="true" />
      <input aria-label="Describe tu desafío empresarial" placeholder="Ej. Tengo un negocio y me sobran restos de comida" value={challenge} onChange={event => setChallenge(event.target.value)} maxLength={1500} required disabled={!loaded} />
    </label>
    <button className="primary" disabled={busy || !loaded}>{busy ? 'Analizando…' : 'Buscar ideas'} <ArrowRight size={19} /></button>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="example" type="button" disabled={!loaded || busy} onClick={() => {
      setChallenge(example);
      void search(example);
    }}>Ver el ejemplo del hotel <ArrowDownRight size={14} /></button>
  </form>;

  function chooseHomeTopic(prompt) {
    update(previous => ({ ...previous, activeId: null }));
    setChallenge(challenge.trim() ? `${challenge.trim()} ${prompt}`.slice(0, 1500) : prompt);
    go('Buscar');
  }

  if (!authReady) return <main className="access-page"><p role="status">Abriendo REBUSKA…</p></main>;

  if (session && !legalAccepted) {
    if (legalLookup?.userId !== userId) return <main className="access-page"><p role="status">Verificando tu acceso…</p></main>;
    if (legalLookup.error) return <main className="access-page"><section className="panel">
      <p role="alert">No pudimos verificar tu aceptación. Inténtalo de nuevo.</p>
      <button className="secondary" type="button" onClick={()=>window.location.reload()}>Volver a verificar</button>
    </section></main>;
    return <main className="access-page"><section className="panel">
      <p>Revisa y acepta las condiciones de uso para continuar.</p>
      <LegalNotice key={userId} session={session} cloud={cloud} accepted={false} onAccepted={setLegalAcceptedUser} />
    </section></main>;
  }
  return <div className={portalId ? 'shell' : view === 'Inicio' ? 'shell rebuska-market-shell rebuska-market-home' : 'shell rebuska-market-shell'}>
    {!portalId && <header className="rebuska-header">
      <div className="rebuska-header-inner">
        <div className="rebuska-header-top">
          <button type="button" className="rebuska-header-brand" onClick={() => go('Inicio')} aria-label="REBUSKA, inicio">
            <img src="/rebuska/logo_claro.png" width={312} height={133} alt="REBUSKA. Lo que tienes vale." />
          </button>
          {accessAction}
        </div>
        <nav className="rebuska-header-nav" aria-label="Navegación principal">
          {[
            ['NEXORA Circular', 'Mercado'], ['NEXORA Scan', 'Escanear'],
            ['Circular IA', 'Registrar material'], ['Mi ecosistema', 'Mis ecosistemas'],
          ].map(([key, label]) => <button key={key} type="button" onClick={() => go(key)} aria-current={view === key ? 'page' : undefined}>{label}</button>)}
          <details className="rebuska-header-more">
            <summary>Más <ChevronRight size={15} aria-hidden="true" /></summary>
            <div className="rebuska-header-menu">
              {[
                ['Trazabilidad', 'Trazabilidad'], ['Escanea y ahorra', 'Agua y energía'],
                ['Buscar', 'Buscar oportunidades'], ['Generar', 'Generar ideas'],
                ['Conectar', 'Aliados'], ['Simular', 'Simular'],
                ['Monitorear', 'Seguimiento'], ['NEXORA Business', 'Planes y membresías'],
                ['Acerca de', 'Cómo funciona'],
              ].map(([key, label]) => <button key={key} type="button" aria-current={view === key ? 'page' : undefined} onClick={event => {
                event.currentTarget.closest('details').open = false;
                go(key);
              }}>{label}</button>)}
            </div>
          </details>
        </nav>
      </div>
    </header>}

    {portalId && <aside className="sidebar nexora-sidebar">
      <button className="brand" onClick={() => go(portalId ? 'Mi ecosistema' : 'Inicio')} aria-label="REBUSKA, inicio"><img src="/rebuska/logo_horizontal.png" width={1132} height={340} alt="" /></button>
      <p className="sidebar-tagline">Motor inteligente de oportunidades sostenibles</p>
      <nav aria-label="Navegación principal">{(portalId?[["",destinations]]:[["Principal",destinations.filter(([k])=>["Inicio","Mi ecosistema"].includes(k))],["Economía circular",destinations.filter(([k])=>["NEXORA Circular","NEXORA Scan","Circular IA","Trazabilidad"].includes(k))],["Herramientas",destinations.filter(([k])=>["Buscar","Generar","Conectar","Simular","Monitorear","Escanea y ahorra"].includes(k))],["Negocio",destinations.filter(([k])=>k==="NEXORA Business")]]).map(([group,items])=><div key={group} style={{display:"grid",gap:3,marginBottom:10}}>{group&&<small style={{padding:"6px 12px",color:"#cbbba9",fontSize:11,letterSpacing:".06em",textTransform:"uppercase"}}>{group}</small>}{items.map(([label, Icon]) =>
        <button key={label} onClick={() => go(label)} aria-current={label === view ? 'page' : undefined} className={label === view ? 'active' : ''}>{moduleIcons[label] ? <img className="rebuska-nav-icon" src={`/rebuska/modulo_${moduleIcons[label]}.png`} width={108} height={94} alt="" /> : <Icon size={19} aria-hidden="true" />}<span>{label === 'Mi ecosistema' && !portalId ? 'Mis ecosistemas' : moduleLabels[label] || label}</span></button>
      )}</div>)}</nav>
      <LegalNotice key={userId || "guest"} session={session} cloud={cloud} accepted={legalAccepted} onAccepted={setLegalAcceptedUser}/><div className="side-foot"><Globe2 size={15} /> ECONOVA 2026</div>
    </aside>}
    {portalId && !(isHotelDemo && view === 'Mi ecosistema') && <BottomNavigation label="Navegación móvil de REBUSKA" current={view} onSelect={go}
      items={destinations.filter(([key])=>['Inicio','NEXORA Circular','NEXORA Scan','Mi ecosistema'].includes(key)).map(([key,Icon])=>
        [key,Icon,key==='NEXORA Circular'?'Mercado':key==='NEXORA Scan'?'Scan':key==='Mi ecosistema'?'Ecosistemas':key])}
      more={destinations.filter(([key])=>!['Inicio','NEXORA Circular','NEXORA Scan','Mi ecosistema'].includes(key)).map(([key, Icon])=>[key, Icon, moduleLabels[key] || key])} />}
    {view === 'Inicio' && <ReferenceHome go={go} challenge={challenge}
      setChallenge={setChallenge} onSearch={() => search(challenge)} loaded={loaded} busy={busy} error={signOutError || error || localError} />}

    <main>
      {portalId && <header className="top"><span>Economía circular paso a paso</span><div className="header-actions">
        {accessAction}<button onClick={() => go('Acerca de')}><CircleHelp size={17} /> Cómo funciona</button></div></header>}
      {localError && <p className="error" role="alert">{localError}</p>}
      {signOutError && <p className="error" role="alert">{signOutError}</p>}
      {view === 'Inicio' ? <>
        <section className="hero">
          <div className="hero-inner">
            <img className="rebuska-hero-logo" src="/rebuska/logo_horizontal.png" width={1132} height={340} alt="REBUSKA. Lo que tienes vale." />
            <h1>Mercado inteligente de economía circular</h1>
            <p className="intro-copy">Explora materiales recuperados, registra lo que puedes aprovechar y conecta con aliados.</p>
            {searchForm}
          </div>
        </section>
        <section className="rebuska-market-actions" aria-label="Acciones del mercado circular">
          {[
            ['NEXORA Circular', 'Explorar el mercado'],
            ['NEXORA Scan', 'Identificar un material'],
            ['Circular IA', 'Registrar una recolección'],
            ['Escanea y ahorra', 'Analizar agua y energía'],
          ].map(([key, label])=><button className="secondary" key={key} onClick={() => go(key)}>
            <img src={`/rebuska/modulo_${moduleIcons[key]}.png`} width={108} height={94} alt="" />
            {label}<ArrowRight size={16} aria-hidden="true" />
          </button>)}
        </section>
        <SearchTopics onChoose={chooseHomeTopic} />
        <section className="nx-home-paths"><article><Search size={28}/><h2>Resuelve una problemática</h2><p>Descubre una propuesta integral desde una sola búsqueda.</p><button className="primary" onClick={()=>go("Buscar")}>Explorar oportunidades <ArrowRight size={18}/></button></article><article><Network size={28}/><h2>Gestiona tu ecosistema</h2><p>Organiza proyectos, conexiones, impacto y seguimiento en tu espacio personalizado.</p><button className="secondary" onClick={()=>go("Mi ecosistema")}>Abrir Mi ecosistema <ArrowRight size={18}/></button></article></section><h2 className="nx-tools-title">Herramientas para profundizar</h2><section className="tools" aria-label="Funciones de REBUSKA">{functions.map(([label, Icon, description]) =>
          <button className="tool-card" key={label} onClick={() => go(label)}>{moduleIcons[label] ? <img className="rebuska-tool-icon" src={`/rebuska/modulo_${moduleIcons[label]}.png`} width={108} height={94} alt="" /> : <Icon size={29} strokeWidth={1.65} />}<strong>{label}</strong><span>{description}</span></button>
        )}</section>
        <section className="impact" aria-label="Dimensiones de impacto">
          <div className="leaves" aria-hidden="true" />
          <div className="impact-item"><Leaf /><div><strong>Impacto ambiental</strong><span>Aprovecha recursos</span></div></div>
          <div className="impact-item"><BarChart3 /><div><strong>Beneficio económico</strong><span>Evalúa costos y ahorros</span></div></div>
          <div className="impact-item"><Users /><div><strong>Impacto social</strong><span>Impulsa la colaboración</span></div></div>
        </section>
        <footer>Donde los problemas se convierten en oportunidades.</footer>
      </> : <section className="workspace">
        {view === 'Mi ecosistema' && portalId && (!isHotelDemo || hotelSection === 'Mi ecosistema')
          ? <a className="back workspace-back" href="/?vista=ecosistema"><ChevronLeft size={17} />Volver a Mi ecosistema</a>
          : <button className="back workspace-back" onClick={() => {
            if (view === 'Mi ecosistema' && organization && !portalId) {
              setOrganizationForm(null);
              openOrganization(null);
            } else {
              go(portalId || organization ? 'Mi ecosistema' : 'Inicio');
            }
          }}>
            <ChevronLeft size={17} />
            {view === 'Mi ecosistema' && organization && !portalId ? 'Volver a Mi ecosistema'
              : portalId || organization ? 'Volver al portal' : 'Volver al inicio'}
          </button>}
        {view === 'Buscar' ? null : functions.some(([label]) => label === view) ? <ModuleHeader view={view} />
          : <h1>{view === 'Acerca de' ? 'Cómo funciona' : moduleLabels[view] || view}</h1>}
        {organization && !isHotelDemo && view !== 'Mi ecosistema' && <>
          <p className="mode">Espacio: {organization.organization.name}</p>
          <PortalNavigation current={view} onSelect={go} />
        </>}
        {initiatives.length > 0 && ['Generar', 'Conectar', 'Simular', 'Monitorear'].includes(view) &&
          <label className="assign-project portal-project-picker">Proyecto que estás trabajando
            <select value={active?.initiativeId || ''} onChange={event => {
              const id = event.target.value;
              update(previous => ({ ...previous, activeId: id || null }));
            }}>
              <option value="">Elige un proyecto guardado</option>
              {initiatives.map(item => <option key={item.initiativeId} value={item.initiativeId}>{item.challenge}</option>)}
            </select>
          </label>}
        {view === 'Escanea y ahorra' && <ReceiptSavings key={String(userId || 'invitado') + ':' + String(scopedId || 'general')} storageScope={String(userId || 'invitado') + ':' + String(scopedId || 'general')} />}
        {view === 'Buscar' && <section className="nx-focus">
          {!result ? <div className="nx-focus-welcome"><Mark/><h1>¿Qué necesitas solucionar?</h1><p>Transforma tu necesidad en una oportunidad sostenible.</p>{searchForm}</div> : <>
            <div className="nx-focus-top"><span>REBUSKA · Asesor sostenible</span><button className="secondary" onClick={()=>{update(previous=>({...previous,activeId:null}));setChallenge('');}}>Nueva consulta</button></div>
            <div className="nx-question">{submitted}</div>
            <article className="nx-answer"><div className="nx-eyebrow"><Leaf size={16}/> REBUSKA</div>
              <p className="nx-answer-lead">{result.summary}</p>
              {(result.solutions||[]).map(([title,detail],i)=><section key={i}><h3>{i+1}. {title}</h3><p style={{whiteSpace:'pre-line'}}>{detail}</p></section>)}
              {result.providerFallback && <small role="status">{result.notice}</small>}
              <details className="nx-focus-more"><summary>Conexiones y detalles adicionales</summary>
                {(result.partners||[]).map((p,i)=><p key={i} style={{whiteSpace:'pre-line'}}>{p}</p>)}
                {(result.questions||[]).map((q,i)=><p key={i}>{q}</p>)}
                {active.projection && <p>Estimación mensual: {number.format(active.projection.recovered)} {active.scenario?.unit||'kg'} · {currency.format(active.projection.net)}</p>}
                {(active.progress||[]).map((p,i)=><p key={i}>{p.indicator||'Avance'}: {p.actual} / {p.target} {p.unit||'kg'}</p>)}
              </details>
              <div className="nx-focus-actions"><button className="secondary" onClick={()=>go('Generar')}>Profundizar</button><button className="primary" onClick={createFromSearch}>{organization?'Abrir mi ecosistema':'Crear mi ecosistema'} <ArrowRight size={17}/></button></div>
            </article>
            <div className="nx-focus-composer"><p>Realizar otra consulta</p>{searchForm}</div>
          </>}
        </section>}
        {view === 'Mi ecosistema' && isHotelDemo && <HotelDemo section={hotelSection} setSection={setHotelSection} />}
        {view === 'Mi ecosistema' && !isHotelDemo && <section className="panel">
          {portalId && !organization && <div className="portal-access">
            <h2>{!loaded || ecosystems.syncing ? 'Abriendo el espacio…' : 'Acceso al portal'}</h2>
            {loaded && !ecosystems.syncing && <p>{cloud && !userId ? 'Inicia sesión con la cuenta que administra este espacio.' : 'Este espacio no está disponible con tu cuenta.'}</p>}
            {cloud && !userId && <form className="fields" onSubmit={sendLogin}>
              <label>Correo para iniciar sesión<input name="email" type="email" required /></label>
              <button className="primary" disabled={syncing}>Enviar enlace de acceso</button>
            </form>}
            {authNotice && <p role="status">{authNotice}</p>}
          </div>}
          {!portalId && !organization && <details className="admin-access-card" aria-labelledby="admin-access-title">
            <summary id="admin-access-title">Mi acceso de administración</summary>
            {session ? <>
              <p>Sesión activa: {session.user.email}</p>
              <p>Para cambiar tu contraseña, solicita un enlace de recuperación por correo desde la pantalla de acceso.</p>
              <a className="secondary" href="/acceso">Recuperar contraseña</a>
            </> : <>
              <p>Ingresa con tu correo y contraseña de administración.</p>
              <a className="secondary" href="/acceso">Iniciar sesión</a>
            </>}
          </details>}
          {!portalId && !organization && <div className="organizations-index">
            <div className="section-heading"><div><h2><Leaf size={32}/> Mis ecosistemas</h2><p>Espacios de innovación, impacto y economía circular</p></div>
              {!session ? <a className="primary" href="/acceso">Crear ecosistema</a> : <button className="primary" disabled={!loaded} onClick={() => {setEcosystemSource(null);setOrganizationForm('new');}}>{loaded ? "Crear ecosistema" : "Cargando ecosistemas…"}</button>}
            </div>
            {!session && <p>Inicia sesión para registrar y guardar tu organización de forma privada.</p>}
            {pendingChallenge && <p role="status">Abre un ecosistema o crea uno para continuar con tu desafío.</p>}
            {initiatives.length > 0 && <details className="project-trash"><summary>Vincular proyectos anteriores ({initiatives.length})</summary>
              {initiatives.map(item=><label className="assign-project" key={item.initiativeId}>{item.challenge}
                <select value="" onChange={event=>assignOrganization(item,event.target.value)}>
                  <option value="" disabled>Elige el ecosistema</option>
                  {organizations.map(space=><option key={space.initiativeId} value={space.initiativeId}>{space.organization.name}</option>)}
                </select>
              </label>)}
            </details>}
            {trashNotice && <p role="status">{trashNotice}</p>}
            {organizations.length > 0 && <div className="organization-filters">
              <label><span><Search size={16} aria-hidden="true" /> Buscar ecosistema</span>
                <input type="search" value={organizationQuery} onChange={event=>setOrganizationQuery(event.target.value)} placeholder="Nombre o ciudad" />
              </label>
              <label>Tipo de organización<select value={organizationType} onChange={event=>setOrganizationType(event.target.value)}>
                <option value="">Todos los tipos</option>
                {organizationTypes.map(type=><option key={type}>{type}</option>)}
              </select></label>
              {(organizationQuery || organizationType) && <button type="button" className="secondary" onClick={()=>{setOrganizationQuery('');setOrganizationType('');}}>Limpiar</button>}
              <small role="status">{visibleOrganizations.length} de {organizations.length} ecosistemas</small>
            </div>}
            <div className="organization-cards">
              {visibleOrganizations.map(item =>
                <div key={item.initiativeId} style={{minWidth:0,position:'relative'}}>
                <OrganizationCard compact space={item.organization}
                  projectCount={allSaved.filter(record => record.organizationId === item.initiativeId && !record.inTrash).length}
                  onOpen={() => openOrganization(item.initiativeId)} />
                <div className="project-actions">
                {session && <button type="button" className="secondary" onClick={() => openOrganization(item.initiativeId, true)}>Credenciales del portal</button>}
                <button className="secondary" style={{marginTop:8,display:'inline-flex',alignItems:'center',gap:6}} aria-label={'Eliminar '+item.organization.name} onClick={()=>setPendingTrash(item.initiativeId)}><Trash2 size={15}/> Eliminar</button>
                </div>
                {pendingTrash===item.initiativeId && <div className="trash-confirmation"><p>¿Mover {item.organization.name} a la papelera? Sus proyectos se conservarán.</p><button className="secondary" onClick={()=>setProjectVisibility(item,'trashed')}>Mover a la papelera</button><button className="secondary" onClick={()=>setPendingTrash(null)}>Cancelar</button></div>}
                </div>)}
            </div>
            {organizations.length > 0 && visibleOrganizations.length === 0 && <p>No hay ecosistemas que coincidan con esos filtros.</p>}
            {trashedOrganizations.length>0 && <details className="project-trash"><summary>Papelera de ecosistemas ({trashedOrganizations.length})</summary>{trashedOrganizations.map(item=><div key={item.initiativeId} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:12}}><strong>{item.organization.name}</strong><div className="project-actions"><button className="secondary" onClick={()=>setProjectVisibility(item,'active')}>Restaurar</button><button className="secondary" onClick={()=>setPendingDelete(item.initiativeId)}><Trash2 size={15}/> Eliminar definitivamente</button></div>{pendingDelete===item.initiativeId && <div className="trash-confirmation"><p>Esta acción eliminará el ecosistema y sus proyectos asociados, incluidos sus avances y simulaciones. No se podrá deshacer.</p><button className="secondary" onClick={()=>{for(const project of allSaved.filter(p=>p.organizationId===item.initiativeId)) ecosystems.deleteProject(project.initiativeId);ecosystems.deleteProject(item.initiativeId);setPendingDelete(null);setTrashNotice('Eliminación solicitada. Se sincronizará con Supabase.');}}>Confirmar eliminación definitiva</button><button className="secondary" onClick={()=>setPendingDelete(null)}>Cancelar</button></div>}</div>)}</details>}
            {!organizations.length && <p>Crea un espacio para un negocio, una escuela, un hogar u otra organización.</p>}
          </div>}
          {organizationForm && !portalId && legalAccepted && <OrganizationForm key={organizationForm === 'new' ? 'new' : organizationForm.initiativeId}
            current={organizationForm === 'new' ? null : organizationForm} allowDocument={Boolean(cloud && userId)}
            draft={workspace.organizationFormDrafts?.[organizationForm === 'new' ? 'new' : organizationForm.initiativeId]}
            onDraft={changes => {
              const key = organizationForm === 'new' ? 'new' : organizationForm.initiativeId;
              update(previous => ({ ...previous, organizationFormDrafts: {
                ...previous.organizationFormDrafts, [key]: { ...previous.organizationFormDrafts?.[key], ...changes },
              } }));
            }}
            onSave={saveOrganization} onCancel={() => {setEcosystemSource(null);setOrganizationForm(null);}} />}
          {organization && <>
            <OrganizationPortal item={organization} projects={initiatives} standalone={Boolean(portalId)}
              portalLink={typeof window === 'undefined' ? '' : `${window.location.origin}/?portal=${organization.initiativeId}`}
              onNew={() => { update(previous => ({ ...previous, activeId: null })); go('Buscar'); }}
              onEdit={() => setOrganizationForm(organization)} />
            {!portalId && <details className="organization-access" id="ecosystem-credentials">
              <summary>Credenciales del portal</summary>
              {session ? <CredentialFields key={organization.initiativeId} organization={organization} session={session} />
                : <p><a href="/acceso">Verifica tu acceso de administración</a> para crear el correo y el PIN de este portal.</p>}
            </details>}
            <PortalNavigation current="Mi ecosistema" onSelect={go} />
            <PortalProgress projects={initiatives} onTrack={id => {
              update(previous => ({ ...previous, activeId: id }));
              go('Monitorear');
            }} />
          </>}
          {organization && <>
          <div className="section-heading"><h2>Necesidades y proyectos</h2>{!portalId && <button className="secondary" onClick={downloadBackup}>Descargar copia</button>}</div>
          <p>{cloud && !userId ? 'Tus proyectos están guardados en este navegador. Inicia sesión en Monitorear para abrirlos también desde otro equipo.' : cloud ? 'Inicia sesión desde cualquier navegador para abrir tus proyectos guardados.' : 'Tus proyectos están guardados en este navegador.'}</p>
          {(cloudError || localError) && <div><p role="alert">{cloudError || localError}</p><button className="primary" onClick={retrySync}>Reintentar guardado</button></div>}
          {ecosystems.syncing && <p role="status">Guardando una copia de tus proyectos en línea…</p>}
          {trashNotice && <p role="status">{trashNotice}</p>}
          {recentDeletion && !localError && <p role="status">{cloud && !workspace.deleted[recentDeletion]?.synced
            ? 'Proyecto eliminado de este navegador. Si tiene una copia en línea, se borrará al sincronizar.'
            : 'Proyecto eliminado definitivamente.'}</p>}
          {initiatives.length === 0 && <p>{trashed.length ? 'No tienes proyectos activos.' : 'El primer desafío analizado aparecerá aquí.'}</p>}
          <div className="result-grid">{initiatives.map(item => <article key={item.initiativeId}>
            <h3>{item.challenge}</h3>
            <p>{item.solution?.title || 'Sin solución elegida'} · {item.simulations?.length || 0} simulaciones · {item.connections?.length || 0} aliados</p>
            <small>{item.synced || item.syncedTo === userId && userId ? 'Copia guardada en línea' : 'Copia en este navegador'}</small>
            <div className="project-actions">
              <button className="primary" onClick={() => openInitiative(item)}>Abrir proyecto <ArrowRight size={17} /></button>
              <button className="secondary" onClick={() => { setPendingTrash(item.initiativeId); setTrashNotice(''); setRecentDeletion(null); }} aria-expanded={pendingTrash === item.initiativeId}>Eliminar proyecto</button>
            </div>
            {!portalId && organizations.length > 0 && <label className="assign-project">Mover a un espacio
              <select value={item.organizationId || ''} onChange={event => assignOrganization(item, event.target.value)}>
                {organizations.map(space => <option key={space.initiativeId} value={space.initiativeId}>{space.organization.name}</option>)}
              </select>
            </label>}
            {pendingTrash === item.initiativeId && <div className="trash-confirmation">
              <p>¿Quieres mover este proyecto a la papelera? Podrás recuperarlo después.</p>
              <div className="project-actions">
                <button className="secondary" onClick={() => setProjectVisibility(item, 'trashed')}>Mover a la papelera</button>
                <button className="secondary" onClick={() => setPendingTrash(null)}>Cancelar</button>
              </div>
            </div>}
            {historyRevisions.filter(revision => revision.initiativeId === item.initiativeId).length > 1 && <details><summary>Historial de versiones</summary><ul>
              {historyRevisions.filter(revision => revision.initiativeId === item.initiativeId && revision.id !== item.id).sort((left, right) => right.savedAt.localeCompare(left.savedAt)).map(revision =>
                <li key={revision.id}><details><summary>{new Date(revision.savedAt).toLocaleString('es-CO')} · {revision.solution?.title || 'Análisis inicial'}</summary>
                  <p>{revision.result.summary}</p>{revision.actionPlan && <p>{revision.actionPlan}</p>}
                  <button className="secondary" onClick={() => {
                    const { id, savedAt, syncedTo, synced, ...snapshot } = revision;
                    update(previous => ({
                      ...previous,
                      planDrafts: { ...previous.planDrafts, [item.initiativeId]: snapshot.actionPlan },
                      scenarioDrafts: { ...previous.scenarioDrafts, [item.initiativeId]: snapshot.scenario },
                    }));
                    save({ ...snapshot, organizationId: item.organizationId, simulations: item.simulations, connections: item.connections, progress: item.progress });
                    go('Generar');
                  }}>Recuperar como nueva versión</button>
                </details></li>)}
            </ul></details>}
            {item.simulations?.length > 0 && <details><summary>Simulaciones guardadas</summary><ul>{item.simulations.map((simulation, index) =>
              <li key={simulation.id}>Escenario {index + 1} · {currency.format(simulation.estimate.net)} / mes · {number.format(simulation.estimate.recovered)} {simulation.scenario?.unit || 'kg'} / mes</li>
            )}</ul></details>}
          </article>)}</div>
          {trashed.length > 0 && <details className="project-trash"><summary>Papelera ({trashed.length})</summary>
            <div className="result-grid">{trashed.map(item => <article key={item.initiativeId}>
              <h3>{item.challenge}</h3>
              <div className="project-actions">
                <button className="secondary" onClick={() => { setPendingDelete(null); setProjectVisibility(item, 'restored'); }}>Restaurar proyecto</button>
                <button className="secondary" aria-expanded={pendingDelete === item.initiativeId}
                  onClick={() => { setPendingDelete(item.initiativeId); setTrashNotice(''); setRecentDeletion(null); }}>Eliminar definitivamente</button>
              </div>
              {pendingDelete === item.initiativeId && <div className="trash-confirmation">
                <p>Se borrarán el proyecto, sus versiones, aliados y simulaciones. Esta acción es irreversible.</p>
                <div className="project-actions">
                  <button className="secondary permanent-delete" onClick={() => {
                    ecosystems.deleteProject(item.initiativeId);
                    setPendingDelete(null);
                    setRecentDeletion(item.initiativeId);
                  }}>Sí, eliminar definitivamente</button>
                  <button className="secondary" onClick={() => setPendingDelete(null)}>Cancelar</button>
                </div>
              </div>}
            </article>)}</div>
          </details>}
          </>}
        </section>}
        {view === 'Conectar' && <PoolingTool key={active?.initiativeId || 'general'}
          draft={active ? workspace.poolingDrafts?.[active.initiativeId] : workspace.generalPooling}
          saved={active?.pooling} onSave={active ? data => saveInitiative({ pooling: data }) : undefined}
          onChange={data => update(previous => active ? {
            ...previous, poolingDrafts: { ...previous.poolingDrafts, [active.initiativeId]: data },
          } : { ...previous, generalPooling: data })} />}
        {['Generar', 'Conectar'].includes(view) && (result ?
          <div className="panel"><blockquote>{submitted}</blockquote>
            {view === 'Conectar' && <div className="module-jumps">
              <a className="secondary" href="#partner-catalog">Explorar portafolio</a>
              <a className="secondary" href="#connection-form">Registrar aliado</a>
              <a className="secondary" href="#saved-partners">Ver mis contactos</a>
            </div>}
            {view !== 'Conectar' && <><h2>Quién podría ayudarte</h2>
              <div className="ecosystem" aria-label="Actores potenciales del ecosistema">
                <div className="hub"><Mark small /><strong>REBUSKA</strong></div>
                <div className="ecosystem-actors">{result.partners.map((partner, index) => <div key={index}><Network size={18} />{partner}</div>)}</div>
              </div><h2>Ideas para resolver tu reto</h2><div className="result-grid">{result.solutions.map(([title, detail], index) => <article key={index}><Layers3 size={21} /><h3>{title}</h3><p>{detail}</p><button className="secondary" onClick={() => saveInitiative({ solution: { title, detail } })} aria-pressed={active.solution?.title === title}>{active.solution?.title === title ? 'Solución elegida' : 'Usar esta idea'}</button></article>)}</div></>}
            {view === 'Generar' && active.solution && <form className="fields" key={active.initiativeId} onSubmit={event => {
              event.preventDefault();
              saveInitiative({ actionPlan: workspace.planDrafts?.[active.initiativeId] ?? active.actionPlan ?? active.solution.detail });
            }}>
              <label>Pasos que vas a seguir<textarea value={workspace.planDrafts?.[active.initiativeId] ?? active.actionPlan ?? active.solution.detail}
                maxLength={6000} onChange={event => {
                  const value = event.target.value;
                  update(previous => ({ ...previous, planDrafts: { ...previous.planDrafts, [active.initiativeId]: value } }));
                }} /></label>
              <button className="primary">Guardar plan</button>
            </form>}
            {view === 'Conectar' && <Connections key={active.initiativeId} initiative={active}
              drafts={workspace.connectionDrafts?.[active.initiativeId] || {}}
              updateDraft={updateConnectionDraft} saveConnection={saveConnection} />}
            <button className="primary" onClick={() => go(view === 'Generar' ? 'Conectar' : 'Simular')}>{view === 'Generar' ? 'Ver quién puede ayudar' : 'Calcular el posible beneficio'} <ArrowRight size={18} /></button>
          </div> : view === 'Generar' ? <>
            <StartGenerating onNew={() => go('Buscar')} onExample={() => {
              void search(example, 'Generar');
            }} busy={busy || !loaded} />
            {error && <p className="error" role="alert">{error}</p>}
          </> : <div className="panel">
            <p>Explora el portafolio. Para guardar un aliado, selecciona un proyecto o cuéntanos tu reto.</p>
            <button className="primary" onClick={() => go('Buscar')}>Contar mi reto <ArrowRight size={18} /></button>
            <Connections catalogOnly />
          </div>)}
        {view === 'Simular' && <ImpactDemo />}
        {view === 'Simular' && scopedId && !active && <div className="panel"><p>Elige una necesidad de este espacio para guardar la simulación con el proyecto.</p></div>}
        {view === 'Simular' && (!scopedId || active) && <div className="panel">
          <p>Escribe tus mejores estimaciones. REBUSKA calcula cuánto material podrías aprovechar y cuánto dinero quedaría al mes después de pagar los costos.</p>
          {!Object.values(scenario).some(Boolean) && <button type="button" className="secondary" onClick={() => setScenario({
            volume: '1000', rate: '60', saving: '2000', cost: '200000', participants: '8',
          })}>Usar números de ejemplo</button>}
          <form className="fields" onSubmit={calculate}>
            {active && <p className="simulation-context">Iniciativa: {active.challenge}</p>}
            <label>Unidad del recurso<select value={scenario.unit || 'kg'} onChange={event => setScenario({ ...scenario, unit: event.target.value, volume: '', saving: '' })}>
              {['kg','litros','m³','kWh','unidades','horas','toneladas'].map(unit => <option key={unit}>{unit}</option>)}
            </select></label>
            {simulationFields.map(([key, label, max]) => <label key={key}>{label}<input type="number" min="0" max={max} step={key === 'participants' ? '1' : 'any'} required value={scenario[key]} onChange={event => { setScenario({ ...scenario, [key]: event.target.value }); }} /></label>)}
            <button className="primary">Calcular estimación <BarChart3 size={18} /></button>
          </form>
          {visibleProjection && <div role="status"><p>Estos resultados son estimaciones. Los puedes comparar con tus datos reales más adelante.</p><div className="result-grid">
            <article><h3>Dinero que quedaría al mes</h3><strong>{currency.format(visibleProjection.net)} / mes</strong><p>Multiplicamos las unidades que aprovecharías por el valor de cada unidad y restamos los gastos del mes.</p></article>
            <article><h3>Recurso aprovechado o ahorrado</h3><strong>{number.format(visibleProjection.recovered)} {scenario.unit || 'kg'} / mes</strong><p>Recurso disponible × porcentaje de aprovechamiento o ahorro.</p></article>
            <article><h3>Personas que podrían participar</h3><strong>{number.format(visibleProjection.participants)} participantes</strong><p>Es la cantidad que tú estimaste.</p></article>
          </div></div>}
          <ScenarioHistory key={active?.initiativeId || 'scratch'}
            scenarios={active ? active.simulations : workspace.scratchSimulations} onReuse={setScenario} />
        </div>}
        {view === 'Monitorear' && <div className="panel">
          <p>Registra la meta y el resultado real en la misma unidad. {scopedId ? 'Los avances se guardan dentro de este espacio.' : cloud && userId ? 'Las mediciones nuevas se respaldan en línea.' : 'Puedes registrar avances en este navegador.'}</p>
          <ProgressOverview records={active ? active.progress || [] : history} />
          <div className="module-jumps">
            <a className="secondary" href={`/?portal=${hotelDemoId}&modulo=seguimiento`}>Ver seguimiento de ejemplo</a>
            <a className="secondary" href="#progress-history">Ver historial</a>
          </div>
          {cloud && !userId && <details><summary>Iniciar sesión para guardar en línea</summary><form className="fields" onSubmit={sendLogin}>
            <label>Correo para iniciar sesión<input name="email" type="email" required /></label>
            <button className="primary" disabled={syncing}>Enviar enlace de acceso</button>
          </form></details>}
          {authNotice && <p role="status">{authNotice}</p>}
          {scopedId && !active && <p>Elige un proyecto de tu espacio para registrar su avance.</p>}
          {(scopedProgress || !scopedId) && <form className="fields" onSubmit={saveProgress}>
            <label>Iniciativa<input name="initiative" value={progressDraft.initiative ?? submitted ?? ''} onChange={event => progressField('initiative', event.target.value)} maxLength={1500} required /></label>
            {scopedProgress && <label>Unidad del indicador<select value={progressDraft.unit || active?.scenario?.unit || "kg"} onChange={event => progressField("unit", event.target.value)}>{["kg","litros","m³","kWh","unidades","horas","toneladas","COP","personas"].map(unit => <option key={unit}>{unit}</option>)}</select></label>}
            {scopedProgress && <><label>Dimensión<select value={progressDraft.dimension || "ambiental"} onChange={e=>progressField("dimension",e.target.value)}><option value="ambiental">Ambiental</option><option value="economica">Económica</option><option value="social">Social</option></select></label><label>Indicador<input maxLength={200} value={progressDraft.indicator || ""} onChange={e=>progressField("indicator",e.target.value)} placeholder="Ej. ahorro mensual de agua"/></label><label>Periodo medido<input maxLength={80} value={progressDraft.period || ""} onChange={e=>progressField("period",e.target.value)} placeholder="Ej. diciembre 2026"/></label><label>Evidencia o referencia (opcional)<input maxLength={500} value={progressDraft.evidence || ""} onChange={e=>progressField("evidence",e.target.value)}/></label><label>Observaciones<textarea maxLength={1000} value={progressDraft.notes || ""} onChange={e=>progressField("notes",e.target.value)}/></label></>}
            <label>Meta de aprovechamiento o ahorro<input name="target" value={progressDraft.target ?? ''} onChange={event => progressField('target', event.target.value)} type="number" min="0.01" max="100000000" step="any" required /></label>
            <label>Resultado real<input name="actual" value={progressDraft.actual ?? ''} onChange={event => progressField('actual', event.target.value)} type="number" min="0" max="100000000" step="any" required /></label>
            <button className="primary" disabled={syncing}>Guardar avance <Activity size={18} /></button>
          </form>}
          {storageError && <p className="error" role="alert">{storageError}</p>}
          {scopedProgress && <AchievementBadges records={active.progress} />}
          <h2 id="progress-history">Historial de avances</h2>
          {history.length === 0 && <p>El historial aparecerá al guardar tu primer avance.</p>}
          {history.map((record, index) => <article className="record" key={record.id || index}><h3>{record.initiative}</h3><small>{new Date(record.date).toLocaleDateString('es-CO')}</small>
            {record.indicator && <p>{record.indicator} · {record.dimension} · {record.period || "Periodo no indicado"}</p>}{record.verification && <small>{record.verification}</small>}{record.evidence && <p>Evidencia declarada: {record.evidence}</p>}{record.notes && <p>{record.notes}</p>}
            <p>{number.format(record.actual)} de {number.format(record.target)} {record.unit || 'kg'} · {number.format(record.actual / record.target * 100)} %</p>
            <progress aria-label="Avance frente a la meta" max={record.target} value={Math.min(record.actual, record.target)} />
            <p>{record.actual >= record.target ? 'Meta alcanzada. Documenta el resultado y verifica si puedes sostenerlo en el siguiente periodo.' : `Faltan ${number.format(record.target - record.actual)} ${record.unit || 'kg'}. Revisa las causas de la brecha y ajusta la estrategia del siguiente periodo.`}</p>
          </article>)}
        </div>}
        {['NEXORA Circular','NEXORA Scan','Circular IA','Trazabilidad'].includes(view) && !portalId && <Circular session={session} section={({'NEXORA Circular':'overview','NEXORA Scan':'scan','Circular IA':'register','Trazabilidad':'trace'})[view]} onNavigate={go} />}
        {view === 'NEXORA Business' && !portalId && <Business organizations={organizations} session={session} />}
        {view === 'Acerca de' && <article className="panel">
          <div className="rebuska-banners">
            <img src="/rebuska/banner_promocional.png" width={472} height={185} alt="Transforma residuos en oportunidades" />
            <img src="/rebuska/banner_dispositivos.png" width={496} height={185} alt="REBUSKA en computador y celular" />
          </div>
          <h2>¿Qué es la economía circular?</h2>
          <p>Es una forma de evitar desperdicios y aprovechar durante más tiempo lo que ya tenemos. Por ejemplo, un hotel puede separar restos de comida para que un aliado los convierta en abono.</p>
          <h2>Del problema al resultado</h2>
          <ol className="walkthrough">{[
            ['Buscar', 'Cuenta qué te sobra, qué desperdicias o qué gasto quieres reducir.'],
            ['Generar', 'Revisa las ideas, elige una y escribe tu primer paso.'],
            ['Conectar', 'Anota quién puede ayudarte y qué podrían acordar.'],
            ['Simular', 'Usa números de ejemplo o tus propios datos para calcular qué podrías lograr.'],
            ['Monitorear', 'Compara los resultados reales con la meta que te propusiste.'],
          ].map(([name, description]) => <li key={name}><strong>{name}.</strong> {description}</li>)}</ol>
          <p>En <strong>Mi ecosistema</strong> puedes volver a abrir tus proyectos.</p>
          <button className="primary" disabled={!loaded || busy} onClick={() => { setChallenge(example); void search(example); }}>{busy ? 'Abriendo ejemplo…' : 'Empezar con el ejemplo del hotel'} <ArrowRight size={18} /></button>
          {error && <p role="alert">{error}</p>}
          <details><summary>¿Cómo se crean las ideas de esta versión?</summary>
            <p>El prototipo usa ideas de partida según el tipo de reto que describes. La función de IA generativa está preparada y todavía requiere activación.</p>
          </details>
        </article>}
      </section>}
    </main>
    {!portalId && <footer className="rebuska-market-footer">
      <LegalNotice key={userId || 'guest'} session={session} cloud={cloud} accepted={legalAccepted} onAccepted={setLegalAcceptedUser} />
    </footer>}
    {(!portalId || organization || isHotelDemo) && <AssistantChat
      key={JSON.stringify([userId, portalId, organization?.initiativeId, active?.initiativeId])}
      organization={isHotelDemo ? { name: 'Hotel Bahía Circular', type: 'Hotel', environmentalGoal: 'Aprovechar los restos de comida' } : organization?.organization}
      project={isHotelDemo ? undefined : active} space="Administración de REBUSKA" />}
  </div>;
}
