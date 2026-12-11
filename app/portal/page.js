'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { OrganizationPortal, resizeImage } from '../organizations';
import { PortalNavigation } from '../portal-navigation';
import AssistantChat from '../assistant-chat';
import AchievementBadges from '../achievement-badges';
import NeedsPanel from './needs';
import { ProjectAction, ProjectContent } from './projects';

export default function MemberPortal() {
  const [state, setState] = useState({ loading: true });
  const [tab, setTab] = useState('Mi ecosistema');
  const [weekRoute, setWeekRoute] = useState(null);
  const [active, setActive] = useState('');
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [projectNotice, setProjectNotice] = useState('');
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
    <a className="primary" href="/acceso">Ir al acceso de REBUSKA</a>
  </section></main>;

  function updateImages(images) {
    setState(current => ({...current, portal:{...current.portal, organization:{...current.portal.organization, ...images}}}));
    setEditing(false);
    setSaved(true);
  }

  function chooseTab(next, route = null) {
    setWeekRoute(route);
    setProjectNotice('');
    setTab(next);
  }

  async function refreshProject(projectId) {
    const {data,error} = await getSupabase().rpc('read_nexora_portal');
    if (error || !data) {
      setProjectNotice('Guardamos el registro. Recarga la página para ver los cambios.');
      return;
    }
    setState(current => ({...current,portal:data}));
    setActive(projectId);
    setProjectNotice('Registro guardado.');
  }

  return <div className="member-portal-shell">
    <main className="workspace member-workspace">
    <header className="member-top">
      <div className="member-brand"><img className="rebuska-member-logo" src="/rebuska/logo_horizontal.png" width={1132} height={340} alt="REBUSKA. Lo que tienes vale." /></div>
      <button className="secondary" onClick={signOut}>Cerrar sesión</button>
    </header>
    <OrganizationPortal item={portal} projects={portal.projects} standalone onMetricSelect={next => {
      chooseTab(next);
      document.getElementById('member-project-content')?.scrollIntoView({block:'start'});
    }} onNew={() => {
      chooseTab('Buscar',{newNeed:true});
      document.getElementById('member-project-content')?.scrollIntoView({block:'start'});
    }} onEdit={() => {setEditing(value => !value);setSaved(false);}} />
    {editing && <PortalImageEditor organization={portal.organization} onSaved={updateImages} onCancel={() => setEditing(false)} />}
    {saved && <p role="status" className="member-saved">El banner y el escudo o logo se actualizaron.</p>}
    <section className="panel member-content" id="member-project-content">
    <PortalNavigation mobile current={tab} onSelect={chooseTab} />
    {tab !== 'Buscar' && portal.projects.length > 1 && <label className="assign-project">Proyecto
      <select value={active} onChange={event => {setWeekRoute(null);setActive(event.target.value);}}>
        {portal.projects.map(item => <option value={item.initiativeId} key={item.initiativeId}>{item.challenge}</option>)}
      </select>
    </label>}
    {tab === 'Buscar' ? <NeedsPanel projects={portal.projects} openRequest={weekRoute?.newNeed ? weekRoute : null}
      onSaved={refreshProject} onOpenPlan={id => {setActive(id);chooseTab('Generar');}} />
      : <ProjectContent tab={tab} project={project} onSelect={chooseTab} onSaved={refreshProject} weekRoute={weekRoute} />}
    {projectNotice && <p className="member-saved" role="status">{projectNotice}</p>}
    {tab !== 'Buscar' && <ProjectAction key={tab + ':' + active} tab={tab} project={project} onSaved={refreshProject} />}
    {tab === 'Monitorear' && project && <AchievementBadges records={project.progress || []} />}
  </section>
    <AssistantChat key={JSON.stringify([portal.initiativeId, active])} organization={portal.organization} project={project} space="Portal de la organización" />
  </main></div>;
}

function PortalImageEditor({organization, onSaved, onCancel}) {
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const working = busy || preparing;

  async function choose(key, file) {
    if (!file) return;
    setPreparing(true);
    setError('');
    try {
      const picture = await resizeImage(file, key === 'emblem');
      setDraft(current => ({...current, [key]:picture}));
    } catch (problem) {
      setError(problem.message || 'No se pudo abrir la imagen.');
    } finally {
      setPreparing(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const {data, error: failure} = await getSupabase().rpc('update_nexora_portal_images', {
        p_cover:draft.cover ?? null,
        p_emblem:draft.emblem ?? null,
      });
      if (failure || !data) throw new Error('No se pudieron guardar las imágenes. Comprueba tu sesión y vuelve a intentar.');
      onSaved(data);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel member-image-editor" onSubmit={save}>
    <h2>Editar banner y escudo</h2>
    <p>Elige imágenes JPG, PNG o WebP. Para el banner funciona mejor una imagen horizontal.</p>
    <div className="member-image-grid">
      {[['cover','Banner'],['emblem','Escudo o logo']].map(([key,label]) => {
        const image = draft[key] ?? organization[key];
        return <div className={'member-image-field member-image-' + key} key={key}>
          <label>{label}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={working} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            choose(key,file);
          }} /></label>
          {image && <>
            <img src={image} alt={'Vista previa de ' + label.toLowerCase()} />
            <button type="button" className="secondary" disabled={working} onClick={() => setDraft(current => ({...current,[key]:''}))}>Quitar imagen</button>
          </>}
        </div>;
      })}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="project-actions">
      <button className="primary" disabled={working || !Object.keys(draft).length}>{busy ? 'Guardando…' : preparing ? 'Preparando imagen…' : 'Guardar imágenes'}</button>
      <button type="button" className="secondary" onClick={onCancel} disabled={working}>Cancelar</button>
    </div>
  </form>;
}
