'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { OrganizationPortal } from '../organizations';
import { PortalNavigation } from '../portal-navigation';
import AssistantChat from '../assistant-chat';
import AchievementBadges from '../achievement-badges';

export default function MemberPortal() {
  const [state, setState] = useState({ loading: true });
  const [tab, setTab] = useState('Mi ecosistema');
  const [active, setActive] = useState('');
  useEffect(() => {
    let current = true;
    async function load() {
      const client = getSupabase();
      if (!client) { setState({ loading: false }); return; }
      const { data, error } = await client.rpc('read_nexora_portal');
      if (!current) return;
      setState({ loading: false, portal: data, error: Boolean(error) });
      setActive(data?.projects?.[0]?.initiativeId || '');
    }
    void load();
    return () => { current = false; };
  }, []);

  async function signOut() {
    await getSupabase()?.auth.signOut();
    window.location.assign('/acceso');
  }

  const portal = state.portal;
  const project = portal?.projects.find(item => item.initiativeId === active);
  if (!portal) return <main className="access-page"><section className="panel">
    <h1>Portal de la organización</h1>
    <p>{state.loading ? 'Cargando tu espacio…' : state.error ? 'No se pudo consultar el portal. Comprueba tu sesión.' : 'Tu cuenta necesita acceso a una organización.'}</p>
    <a className="primary" href="/acceso">Ir al acceso de NEXORA</a>
  </section></main>;

  return <main className="workspace member-workspace"><section className="panel">
    <div className="section-heading"><span className="mode">Portal privado de NEXORA</span><button className="secondary" onClick={signOut}>Cerrar sesión</button></div>
    <OrganizationPortal item={portal} projects={portal.projects} standalone />
    <PortalNavigation current={tab} onSelect={setTab} />
    {portal.projects.length > 0 && <label className="assign-project">Proyecto
      <select value={active} onChange={event => setActive(event.target.value)}>
        {portal.projects.map(item => <option value={item.initiativeId} key={item.initiativeId}>{item.challenge}</option>)}
      </select>
    </label>}
    {tab === 'Mi ecosistema' && <><h2>Resumen del espacio</h2><p>Consulta los proyectos, aliados, simulaciones y avances que registró la administración.</p></>}
    {tab === 'Buscar' && <><h2>Necesidades</h2><p>{project?.challenge || 'Todavía no hay necesidades registradas.'}</p></>}
    {tab === 'Generar' && <><h2>Ideas y plan</h2><h3>{project?.solution?.title}</h3><p>{project?.actionPlan || project?.solution?.detail || 'Todavía no hay un plan registrado.'}</p></>}
    {tab === 'Conectar' && <><h2>Aliados</h2>{project?.connections?.length ? <ul>{project.connections.map(item => <li key={item.id}>{item.organization} · {item.status}</li>)}</ul> : <p>Todavía no hay aliados registrados.</p>}</>}
    {tab === 'Simular' && <><h2>Simulaciones</h2>{project?.simulations?.length ? <ul>{project.simulations.map(item =>
      <li key={item.id}>{item.estimate.recovered} kg al mes · {item.estimate.net.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })} al mes</li>)}</ul> : <p>Todavía no hay simulaciones.</p>}</>}
    {tab === 'Monitorear' && <><h2>Seguimiento</h2>{project?.progress?.length ? <ul>{project.progress.map(item =>
      <li key={item.id}>{item.actual} de {item.target} kg · {new Date(item.date).toLocaleDateString('es-CO')}</li>)}</ul> : <p>Todavía no hay avances registrados.</p>}
      {project && <AchievementBadges records={project.progress} />}</>}
  </section>
    <AssistantChat key={JSON.stringify([portal.initiativeId, active])} organization={portal.organization} project={project} space="Portal de la organización" />
  </main>;
}
