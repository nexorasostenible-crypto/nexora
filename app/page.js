'use client';

import { useEffect, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowRight, BarChart3, ChevronRight, CircleHelp,
  Globe2, House, Layers3, Leaf, Network, Search, Users,
} from 'lucide-react';
import { project } from '../lib/motor.mjs';
import { getSupabase } from '../lib/supabase';
import { emptyScenario, latestRevisions } from '../lib/ecosystems';
import { useEcosystems } from '../lib/use-ecosystems';
import Connections from './connections';

const functions = [
  ['Buscar', Search, 'Interpreta tu desafío'],
  ['Generar', Layers3, 'Diseña soluciones'],
  ['Conectar', Network, 'Encuentra aliados'],
  ['Simular', BarChart3, 'Proyecta el impacto'],
  ['Monitorear', Activity, 'Mide tus resultados'],
];
const example = 'Tengo un hotel en Cartagena que genera residuos orgánicos y quiero aprovecharlos.';
const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const simulationFields = [
  ['volume', 'Material disponible (kg/mes)', 100000000], ['rate', 'Aprovechamiento (%)', 100],
  ['saving', 'Beneficio bruto por kg (COP)', 100000000], ['cost', 'Costo operativo mensual (COP)', 1000000000],
  ['participants', 'Participantes previstos', 1000000],
];

function Mark({ small = false }) {
  return <span className={`mark ${small ? 'small' : ''}`} aria-hidden="true"><i /><i /><i /></span>;
}

export default function Home() {
  const [view, setView] = useState('Inicio');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [records, setRecords] = useState([]);
  const [storageError, setStorageError] = useState('');
  const [cloud, setCloud] = useState(null);
  const [session, setSession] = useState(null);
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
    if (!client) return;
    setCloud(client);
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  const ecosystems = useEcosystems(cloud, userId);
  const { workspace, loaded, update, save, revisions, localError, cloudError, retrySync } = ecosystems;
  const initiatives = latestRevisions(revisions);
  const active = initiatives.find(item => item.initiativeId === workspace.activeId);
  const { result, challenge: submitted } = active || {};
  const challenge = workspace.draft;
  const workingScenario = active ? workspace.scenarioDrafts?.[active.initiativeId] : workspace.scratchScenario;
  const scenario = workingScenario || active?.scenario || emptyScenario;
  const visibleProjection = active
    ? JSON.stringify(scenario) === JSON.stringify(active.scenario) ? active.projection : null
    : workspace.scratchProjection;

  function setChallenge(draft) {
    update(previous => ({ ...previous, draft }));
  }

  function saveInitiative(changes) {
    const { id, savedAt, syncedTo, synced, ...snapshot } = active;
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
    const next = connections.some(item => item.id === connection.id)
      ? connections.map(item => item.id === connection.id ? connection : item)
      : [...connections, connection];
    saveInitiative({ connections: next });
    update(previous => {
      const drafts = { ...previous.connectionDrafts?.[active.initiativeId] };
      delete drafts[draftKey];
      return { ...previous, connectionDrafts: { ...previous.connectionDrafts, [active.initiativeId]: drafts } };
    });
  }

  function openInitiative(item) {
    update(previous => ({ ...previous, activeId: item.initiativeId }));
    go('Generar');
  }

  function downloadBackup() {
    const data = new Blob([JSON.stringify({ ...workspace, revisions, progress: [...cloudRecords, ...records] }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'NEXORA-respaldo.json';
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
        email, options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
      });
      setAuthNotice(error ? 'No se pudo enviar el acceso. Verifica que ese correo esté habilitado.' : 'Revisa tu correo para abrir el enlace de acceso.');
    } finally {
      setSyncing(false);
    }
  }

  function go(destination) {
    setView(destination);
    window.scrollTo(0, 0);
  }

  async function search(event) {
    event.preventDefault();
    const text = challenge.trim();
    if (text.length < 12) {
      setError('Describe tu desafío con al menos 12 caracteres.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/motor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ challenge: text, demo: text === example }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      save({ initiativeId: crypto.randomUUID(), challenge: text, result: data });
      go('Buscar');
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
    if (!initiative || target <= 0 || actual < 0) {
      setStorageError('Escribe una iniciativa y una meta mayor que cero.');
      return;
    }
    const record = { initiative, target, actual, date: new Date().toISOString() };
    const submittedDraft = workspace.progressDraft;
    if (cloud) {
      if (!userId || syncing) return;
      if (initiative.length < 12) {
        setStorageError('Describe la iniciativa con al menos 12 caracteres.');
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
    update(previous => ({ ...previous, progressDraft: { ...previous.progressDraft, id: null, [name]: value } }));
  }

  const history = [...cloudRecords, ...records];
  const destinations = [['Inicio', House], ...functions, ['Mi ecosistema', Leaf]];
  const searchForm = <form className="search-form" onSubmit={search}>
    <label className="search-box">
      <Search size={23} aria-hidden="true" />
      <input aria-label="Describe tu desafío empresarial" placeholder="¿Qué desafío quieres convertir en oportunidad?" value={challenge} onChange={event => setChallenge(event.target.value)} maxLength={1500} required disabled={!loaded} />
    </label>
    <button className="primary" disabled={busy || !loaded}>{busy ? 'Analizando…' : 'Explorar soluciones sostenibles'} <ArrowRight size={19} /></button>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="example" type="button" disabled={!loaded} onClick={() => setChallenge(example)}>Probar un ejemplo con el motor local <ArrowDownRight size={14} /></button>
  </form>;

  return <div className="shell">
    <aside className="sidebar">
      <button className="brand" onClick={() => go('Inicio')} aria-label="NEXORA, inicio"><Mark small /> NEXORA</button>
      <nav aria-label="Navegación principal">{destinations.map(([label, Icon]) =>
        <button key={label} onClick={() => go(label)} aria-current={label === view ? 'page' : undefined} className={label === view ? 'active' : ''}><Icon size={19} aria-hidden="true" /><span>{label}</span></button>
      )}</nav>
      <div className="side-foot"><Globe2 size={15} /> ECONOVA 2026</div>
    </aside>

    <main>
      <header className="top"><span>Motor de economía circular</span><button onClick={() => go('Acerca de')}><CircleHelp size={17} /> Acerca de</button></header>
      {localError && <p className="error" role="alert">{localError}</p>}
      {view === 'Inicio' ? <>
        <section className="hero">
          <div className="city" aria-hidden="true" />
          <div className="hero-inner">
            <div className="hero-brand"><Mark /><h1>NEXORA</h1></div>
            <p className="tagline">Motor inteligente de oportunidades sostenibles</p>
            {searchForm}
          </div>
        </section>
        <section className="tools" aria-label="Funciones de NEXORA">{functions.map(([label, Icon, description]) =>
          <button className="tool-card" key={label} onClick={() => go(label)}><Icon size={29} strokeWidth={1.65} /><strong>{label}</strong><span>{description}</span></button>
        )}</section>
        <section className="impact" aria-label="Dimensiones de impacto">
          <div className="leaves" aria-hidden="true" />
          <div className="impact-item"><Leaf /><div><strong>Impacto ambiental</strong><span>Aprovecha recursos</span></div></div>
          <div className="impact-item"><BarChart3 /><div><strong>Beneficio económico</strong><span>Evalúa costos y ahorros</span></div></div>
          <div className="impact-item"><Users /><div><strong>Impacto social</strong><span>Impulsa la colaboración</span></div></div>
        </section>
        <footer>Donde los problemas se convierten en oportunidades.</footer>
      </> : <section className="workspace">
        <button className="back" onClick={() => go('Inicio')}>Inicio <ChevronRight size={15} /></button>
        <h1>{view}</h1>
        {view === 'Buscar' && <>
          {searchForm}
          {result && <article className="panel">
            <div className="mode">{result.mode}</div><h2>Interpretación del desafío</h2>
            <blockquote>{submitted}</blockquote><p>{result.summary}</p>
            {result.providerFallback && <p role="status">{result.notice}</p>}
            <h3>Datos para afinar la propuesta</h3><ul>{result.questions.map((question, index) => <li key={index}>{question}</li>)}</ul>
            <button className="primary" onClick={() => go('Generar')}>Ver ecosistema <ArrowRight size={18} /></button>
          </article>}
        </>}
        {view === 'Mi ecosistema' && <section className="panel">
          <div className="section-heading"><h2>Iniciativas guardadas</h2><button className="secondary" onClick={downloadBackup}>Exportar respaldo</button></div>
          <p>{cloud && !userId ? 'Tus iniciativas se guardan en este navegador. Inicia sesión en Monitorear para respaldarlas en Supabase.' : cloud ? 'Tus iniciativas pueden retomarse desde cualquier navegador al iniciar sesión.' : 'Tus iniciativas se guardan en este navegador.'}</p>
          {(cloudError || localError) && <div><p role="alert">{cloudError || localError}</p><button className="primary" onClick={retrySync}>Reintentar guardado</button></div>}
          {ecosystems.syncing && <p role="status">Sincronizando iniciativas…</p>}
          {initiatives.length === 0 && <p>El primer desafío analizado aparecerá aquí.</p>}
          <div className="result-grid">{initiatives.map(item => <article key={item.initiativeId}>
            <h3>{item.challenge}</h3>
            <p>{item.solution?.title || 'Sin solución elegida'} · {item.simulations?.length || 0} simulaciones · {item.connections?.length || 0} aliados</p>
            <small>{item.synced || item.syncedTo === userId && userId ? 'Respaldada en Supabase' : 'Copia en este navegador'}</small>
            <p><button className="primary" onClick={() => openInitiative(item)}>Retomar iniciativa <ArrowRight size={17} /></button></p>
            {revisions.filter(revision => revision.initiativeId === item.initiativeId).length > 1 && <details><summary>Historial de versiones</summary><ul>
              {revisions.filter(revision => revision.initiativeId === item.initiativeId && revision.id !== item.id).sort((left, right) => right.savedAt.localeCompare(left.savedAt)).map(revision =>
                <li key={revision.id}><details><summary>{new Date(revision.savedAt).toLocaleString('es-CO')} · {revision.solution?.title || 'Análisis inicial'}</summary>
                  <p>{revision.result.summary}</p>{revision.actionPlan && <p>{revision.actionPlan}</p>}
                  <button className="secondary" onClick={() => {
                    const { id, savedAt, syncedTo, synced, ...snapshot } = revision;
                    update(previous => ({
                      ...previous,
                      planDrafts: { ...previous.planDrafts, [item.initiativeId]: snapshot.actionPlan },
                      scenarioDrafts: { ...previous.scenarioDrafts, [item.initiativeId]: snapshot.scenario },
                    }));
                    save({ ...snapshot, simulations: item.simulations, connections: item.connections });
                    go('Generar');
                  }}>Recuperar como nueva versión</button>
                </details></li>)}
            </ul></details>}
            {item.simulations?.length > 0 && <details><summary>Simulaciones guardadas</summary><ul>{item.simulations.map((simulation, index) =>
              <li key={simulation.id}>Escenario {index + 1} · {currency.format(simulation.estimate.net)} / mes · {number.format(simulation.estimate.recovered)} kg / mes</li>
            )}</ul></details>}
          </article>)}</div>
        </section>}
        {['Generar', 'Conectar'].includes(view) && (result ?
          <div className="panel"><div className="mode">{result.mode}</div><blockquote>{submitted}</blockquote>
            {view !== 'Conectar' && <><h2>Ecosistema de oportunidades sostenibles</h2>
              <div className="ecosystem" aria-label="Actores potenciales del ecosistema">
                <div className="hub"><Mark small /><strong>NEXORA</strong></div>
                <div className="ecosystem-actors">{result.partners.map((partner, index) => <div key={index}><Network size={18} />{partner}</div>)}</div>
              </div><h2>Soluciones sostenibles</h2><div className="result-grid">{result.solutions.map(([title, detail], index) => <article key={index}><Layers3 size={21} /><h3>{title}</h3><p>{detail}</p><button className="secondary" onClick={() => saveInitiative({ solution: { title, detail } })} aria-pressed={active.solution?.title === title}>{active.solution?.title === title ? 'Solución elegida' : 'Elegir solución'}</button></article>)}</div></>}
            {view === 'Generar' && active.solution && <form className="fields" key={active.initiativeId} onSubmit={event => {
              event.preventDefault();
              saveInitiative({ actionPlan: workspace.planDrafts?.[active.initiativeId] ?? active.actionPlan ?? active.solution.detail });
            }}>
              <label>Plan de acción<textarea value={workspace.planDrafts?.[active.initiativeId] ?? active.actionPlan ?? active.solution.detail}
                maxLength={6000} onChange={event => {
                  const value = event.target.value;
                  update(previous => ({ ...previous, planDrafts: { ...previous.planDrafts, [active.initiativeId]: value } }));
                }} /></label>
              <button className="primary">Guardar plan</button>
            </form>}
            {view === 'Conectar' && <Connections key={active.initiativeId} initiative={active}
              drafts={workspace.connectionDrafts?.[active.initiativeId] || {}}
              updateDraft={updateConnectionDraft} saveConnection={saveConnection} />}
            <button className="primary" onClick={() => go(view === 'Generar' ? 'Conectar' : 'Simular')}>{view === 'Generar' ? 'Explorar aliados' : 'Simular impacto'} <ArrowRight size={18} /></button>
          </div> : <div className="panel"><p>Describe un desafío para construir tu ecosistema de oportunidades.</p><button className="primary" onClick={() => go('Buscar')}>Buscar un desafío <ArrowRight size={18} /></button></div>)}
        {view === 'Simular' && <div className="panel">
          <p>Proyecta un escenario mensual de aprovechamiento de materiales con tus propios supuestos.</p>
          <form className="fields" onSubmit={calculate}>
            {active && <p className="simulation-context">Iniciativa: {active.challenge}</p>}
            {simulationFields.map(([key, label, max]) => <label key={key}>{label}<input type="number" min="0" max={max} step={key === 'participants' ? '1' : 'any'} required value={scenario[key]} onChange={event => { setScenario({ ...scenario, [key]: event.target.value }); }} /></label>)}
            <button className="primary">Calcular impacto <BarChart3 size={18} /></button>
          </form>
          {!active && workspace.scratchSimulations?.length > 0 && <details><summary>Simulaciones sin iniciativa</summary><ul>{workspace.scratchSimulations.map((simulation, index) =>
            <li key={simulation.id}>Escenario {index + 1} · {currency.format(simulation.estimate.net)} / mes · {number.format(simulation.estimate.recovered)} kg / mes</li>
          )}</ul></details>}
          {visibleProjection && <div className="result-grid" role="status">
            <article><h3>Beneficio operativo neto</h3><strong>{currency.format(visibleProjection.net)} / mes</strong><p>Material aprovechado × beneficio por kg − costo mensual.</p></article>
            <article><h3>Material aprovechado</h3><strong>{number.format(visibleProjection.recovered)} kg / mes</strong><p>Material disponible × porcentaje de aprovechamiento.</p></article>
            <article><h3>Alcance social previsto</h3><strong>{number.format(visibleProjection.participants)} participantes</strong><p>Supuesto ingresado para el escenario.</p></article>
          </div>}
        </div>}
        {view === 'Monitorear' && <div className="panel">
          <p>Registra el material aprovechado y compáralo con tu meta. {cloud ? 'El historial se guarda en Supabase.' : 'El historial se guarda en este navegador.'}</p>
          {cloud && !userId && <form className="fields" onSubmit={sendLogin}>
            <label>Correo autorizado<input name="email" type="email" required /></label>
            <button className="primary" disabled={syncing}>Enviar enlace de acceso</button>
          </form>}
          {authNotice && <p role="status">{authNotice}</p>}
          {(!cloud || userId) && <form className="fields" onSubmit={saveProgress}>
            <label>Iniciativa<input name="initiative" value={workspace.progressDraft.initiative ?? submitted ?? ''} onChange={event => progressField('initiative', event.target.value)} maxLength={1500} required /></label>
            <label>Meta (kg)<input name="target" value={workspace.progressDraft.target ?? ''} onChange={event => progressField('target', event.target.value)} type="number" min="0.01" max="100000000" step="any" required /></label>
            <label>Avance (kg)<input name="actual" value={workspace.progressDraft.actual ?? ''} onChange={event => progressField('actual', event.target.value)} type="number" min="0" max="100000000" step="any" required /></label>
            <button className="primary" disabled={syncing}>Guardar avance <Activity size={18} /></button>
          </form>}
          {storageError && <p className="error" role="alert">{storageError}</p>}
          <h2>Historial de avances</h2>
          {history.length === 0 && <p>El historial aparecerá al guardar tu primer avance.</p>}
          {history.map((record, index) => <article className="record" key={record.id || index}><h3>{record.initiative}</h3><small>{new Date(record.date).toLocaleDateString('es-CO')}</small>
            <p>{number.format(record.actual)} de {number.format(record.target)} kg · {number.format(record.actual / record.target * 100)} %</p>
            <progress aria-label="Avance frente a la meta" max={record.target} value={Math.min(record.actual, record.target)} />
            <p>{record.actual >= record.target ? 'Meta alcanzada. Documenta el resultado y verifica si puedes sostenerlo en el siguiente periodo.' : `Faltan ${number.format(record.target - record.actual)} kg. Revisa dónde se pierde material y ajusta la recolección del siguiente periodo.`}</p>
          </article>)}
        </div>}
        {view === 'Acerca de' && <article className="panel"><h2>NEXORA</h2><p>Prototipo para ECONOVA 2026. Transforma desafíos empresariales en oportunidades de economía circular.</p><p>El modo de exploración local adapta propuestas a recursos descritos en el reto. Con un proveedor configurado, el motor incorpora IA generativa.</p></article>}
      </section>}
    </main>
  </div>;
}
