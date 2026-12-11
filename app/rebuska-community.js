'use client';

import { useEffect, useState } from 'react';
import { Handshake, MapPin, Plus, Sparkles } from 'lucide-react';
import CommunityExampleCards from './rebuska-community-examples';
import ListingDetail, { listingTerms } from './rebuska-listing-detail';
import ListingQuestions from './rebuska-listing-questions';
import PhotoField from './rebuska-photo-field';
import { canTakeCommunity, communityKinds, plastics, roles } from '../lib/rebuska-operations.mjs';

const labels = { open: 'Disponible', coordinating: 'En coordinación', completed: 'Entrega o apoyo confirmado', closed: 'Cerrada' };
const filters = [['open', 'Explorar solicitudes'], ['own', 'Mis publicaciones'], ['joined', 'Mis coordinaciones'], ['saved', 'Guardadas'], ['allies', 'Aliados']];

function CommunityPost({ post, profile, mutate, onCoordinate, saved, onSave, autoOpen }) {
  const [message, setMessage] = useState('');
  const [responding, setResponding] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send(action, fields = {}) {
    setBusy(true);
    try {
      const result = await mutate(action, { postId: post.id, ...fields }, { localFeedback: true });
      if (!result.ok) {
        setMessage(result.error);
        return false;
      }
      setMessage(action === 'communityAsk' ? 'Pregunta enviada.' : action === 'communityAnswer' ? 'Respuesta publicada.' : '');
      setResponding(false);
      if (action === 'communityTake') onCoordinate();
      return true;
    } finally {
      setBusy(false);
    }
  }

  const location = post.zone + (post.material ? ' · ' + post.kg + ' kg de ' + post.material : '');
  return <article className="rb-card rb-community-post">
    <div className="rb-between"><small>{communityKinds[post.kind].title}</small><span className="rb-tag">{labels[post.status]}</span></div>
    <p className="rb-community-zone"><MapPin size={16} aria-hidden="true" /> {location}</p>
    <strong>{listingTerms(post.kind, post.budgetCop)}</strong>
    <ListingDetail title={post.title} photo={post.photo} photos={post.photos} alt={post.title} kind={post.kind} details={location} budgetCop={post.budgetCop}
      status={labels[post.status]} material={post.material} kg={post.kg} zone={post.zone}
      saved={saved} onSave={onSave} shareHref={'/?publicacion=' + encodeURIComponent(post.id)} autoOpen={autoOpen}
      description={<p>{post.description}</p>}
      questions={<ListingQuestions questions={post.questions ?? []} own={post.own} open={post.status === 'open' || (post.own && post.status === 'coordinating')} send={send} busy={busy} />}
      onClose={() => setResponding(false)}>

    {!post.own && !post.joined && <p>El punto exacto de encuentro se comparte al iniciar la coordinación.</p>}
    {message && <p role="status">{message}</p>}
    {(post.own || post.joined) && <div className="rb-community-coordination">
      <strong>Coordinación privada</strong>
      <p>{post.meeting}</p>
      {post.proposalKg != null && <p>Aporte propuesto: {post.proposalKg} kg</p>}
      {post.reply && <p><strong>{roles[post.responderRole]}</strong> · {post.reply}</p>}
    </div>}
    {post.own && ['open', 'coordinating'].includes(post.status) && <button className="rb-secondary" disabled={busy} onClick={() => send('communityClose')}>{post.status === 'open' ? 'Cerrar publicación' : 'Confirmar entrega o apoyo'}</button>}
    {post.own && post.status === 'coordinating' && <button className="rb-secondary" disabled={busy} onClick={() => send('communityCancel')}>Cancelar coordinación</button>}
    {post.joined && post.status === 'coordinating' && <button className="rb-secondary" disabled={busy} onClick={() => send('communityRelease')}>Liberar coordinación</button>}
    {post.status === 'open' && !post.own && canTakeCommunity(profile, post.kind) && (
      responding
        ? <form className="rb-form" onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          if (await send('communityTake', Object.fromEntries(new FormData(form)))) form.closest('dialog')?.close();
        }}>
          {post.kind === 'need' && <label>¿Cuántos kg puedes aportar?<input name="proposalKg" type="number" min="0.01" max={post.kg} step="0.01" required /></label>}
          <label>Propón un horario o un lugar público de encuentro<textarea name="reply" required maxLength={600} /></label>
          <div className="rb-actions"><button className="rb-primary" disabled={busy}>Enviar propuesta</button><button type="button" className="rb-secondary" disabled={busy} onClick={() => setResponding(false)}>Cancelar</button></div>
        </form>
        : <button className="rb-primary" onClick={() => setResponding(true)}>{communityKinds[post.kind].action}</button>
    )}
    </ListingDetail>
  </article>;
}

export default function Community({ posts, profile, mutate, onReport, token, actor, sharedId, initialPublishing = false }) {
  const [filter, setFilter] = useState(sharedId ? 'shared' : 'open');
  const [saved, setSaved] = useState([]);
  const savedKey = 'rebuska:guardadas:' + actor;
  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
      setSaved(Array.isArray(value) ? value : []);
    } catch {
      setSaved([]);
    }
  }, [savedKey]);

  function toggleSaved(id) {
    const next = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(savedKey, JSON.stringify(next)); } catch {}
  }
  const [coordinationNotice, setCoordinationNotice] = useState('');
  const [sampleTaken, setSampleTaken] = useState(false);
  const [publishing, setPublishing] = useState(initialPublishing);
  const [kind, setKind] = useState('need');
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState({});
  const [photoPending, setPhotoPending] = useState({});
  const processingPhoto = Object.values(photoPending).some(Boolean);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState(null);
  const [draftError, setDraftError] = useState('');
  const [drafting, setDrafting] = useState(false);

  const renderPost = post => <CommunityPost key={post.id} post={post} profile={profile} mutate={mutate} saved={saved.includes(post.id)} onSave={() => toggleSaved(post.id)} autoOpen={filter === 'shared' && post.id === sharedId} onCoordinate={() => { setCoordinationNotice('Propuesta enviada. Revisa aquí el punto de encuentro y tu mensaje.'); setFilter('joined'); }} />;

  async function suggest() {
    setDrafting(true);
    setDraft(null);
    setDraftError('');
    try {
      const response = await fetch('/api/rebuska', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ action: 'communityDraft', fields: { kind, idea: description } }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setDraft(result.draft);
    } catch (error) {
      setDraftError(error.message || 'No se pudo preparar el borrador.');
    } finally {
      setDrafting(false);
    }
  }

  const shown = posts.filter(post => {
    if (filter === 'open') return post.status === 'open';
    if (filter === 'shared') return post.id === sharedId;
    if (filter === 'saved') return saved.includes(post.id);
    return post[filter];
  });
  const empty = { open: 'No hay solicitudes comunitarias abiertas en este momento.', own: 'Todavía no has publicado solicitudes ni ofrecido material.', joined: 'Aquí aparecerán las publicaciones en las que participes.', saved: 'Todavía no tienes publicaciones guardadas disponibles.', shared: 'Esta publicación ya no está disponible para tu perfil.' };

  async function publish(event) {
    event.preventDefault();
    if (processingPhoto) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      if (await mutate('communityPublish', { ...fields, photos: Object.values(photos).filter(Boolean) })) {
        setPublishing(false);
        setPhotos({});
        setTitle('');
        setDescription('');
        setDraft(null);
        setDraftError('');
        setFilter('own');
      }
    } finally {
      setBusy(false);
    }
  }

  return <section className="rb-section rb-citizen-tracking rb-community">
    <div className="rb-between rb-citizen-tracking-head rb-community-heading">
      <h2><Handshake size={23} aria-hidden="true" /> {onReport ? 'Publicaciones de la comunidad' : 'Solicitudes y aliados'}</h2>
      <div className="rb-actions">
      {onReport && <button className="rb-secondary" onClick={onReport}><MapPin size={17} aria-hidden="true" /> Reportar plástico</button>}
      {['citizen', 'recycler'].includes(profile) && <button className="rb-primary" onClick={() => { if (publishing) setPhotos({}); setPublishing(!publishing); }} disabled={processingPhoto} aria-expanded={publishing}><Plus size={17} aria-hidden="true" /> {publishing ? 'Cerrar formulario' : 'Nueva publicación'}</button>}
      </div>
    </div>
    {publishing && <form className="rb-form rb-card" onSubmit={publish}>
      <label>¿Qué necesitas publicar?<select name="kind" value={kind} disabled={drafting} onChange={event => { setKind(event.target.value); setDraft(null); setDraftError(''); }}>
        {Object.entries(communityKinds).map(([key, entry]) => <option value={key} key={key}>{entry.title}</option>)}
      </select></label>
      <label>¿Qué necesitas u ofreces?<textarea name="description" rows={2} value={description} onChange={event => setDescription(event.target.value)} required maxLength={600} placeholder="Ej. Tengo botellas limpias para donar. Escribe sin datos personales." /></label>
      <div className="rb-community-assist">
        <button type="button" className="rb-secondary" disabled={drafting || busy || description.trim().length < 12} onClick={suggest}><Sparkles size={17} aria-hidden="true" /> {drafting ? 'Preparando borrador…' : 'Ayúdame a redactar'}</button>
        <small>Gemini usa solo el texto del detalle y el tipo de publicación.</small>
        {draftError && <p role="alert">{draftError}</p>}
        {draft && <div className="rb-community-coordination" aria-live="polite">
          <strong>{draft.title}</strong>
          <p>{draft.description}</p>
          <div className="rb-actions">
            <button type="button" className="rb-secondary" onClick={() => { setTitle(draft.title); setDescription(draft.description); setDraft(null); }}>Usar borrador</button>
            <button type="button" className="rb-secondary" onClick={() => setDraft(null)}>Descartar</button>
          </div>
        </div>}
      </div>
      <label>Título<input name="title" value={title} onChange={event => setTitle(event.target.value)} required maxLength={120} /></label>
      <label>Barrio, playa o sector de Cartagena<input name="zone" required maxLength={120} /></label>
      {kind !== 'support' && <div className="rb-grid">
        <label>Tipo de plástico<select name="material">{plastics.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Cantidad aproximada (kg)<input name="kg" required type="number" min="0.01" step="0.01" /></label>
      </div>}
      {kind !== 'offer' && <label>Presupuesto total en COP (opcional)<input name="budgetCop" type="number" min="0" max="100000000" step="1" placeholder="Escribe 0 si buscas una donación o un apoyo voluntario" /></label>}
      <fieldset className="rb-listing-photo-fields">
        <legend>Fotos de la publicación (hasta 3)</legend>
        {[0, 1, 2].map(index => <PhotoField key={index} allowCapture={index === 0} description={index === 0 ? 'Elegir foto principal' : 'Elegir foto ' + (index + 1)}
          maxEncodedLength={95000} onPhoto={image => setPhotos(current => ({ ...current, [index]: image }))}
          onPending={pending => setPhotoPending(current => ({ ...current, [index]: pending }))} />)}
      </fieldset>
      <label>Instrucciones privadas de coordinación<textarea name="meeting" required maxLength={600} placeholder="Indica un horario y un punto público seguro. Se comparte con quien coordine contigo." /></label>
      <button className="rb-primary" disabled={busy || drafting || processingPhoto}>Publicar</button>
    </form>}
    <div className="rb-actions rb-community-tabs" role="group" aria-label="Filtrar solicitudes comunitarias">
      {filters.filter(([key]) => key !== 'own' || ['citizen', 'recycler'].includes(profile)).map(([key, label]) => <button type="button" className="rb-secondary" aria-pressed={filter === key} key={key} onClick={() => setFilter(key)}>{label}</button>)}
    </div>
    {filter === 'joined' && coordinationNotice && <p className="rb-success" role="status">{coordinationNotice}</p>}
    {filter === 'allies' ? <div className="rb-grid">
      <article className="rb-card">
        <small>Posible aliado · Reciclaje</small><h3>Asociación de Recicladores JIMSAR</h3>
        <p>Recepción y clasificación de plástico recuperado.</p>
        <a href="https://www.cartagena.gov.co/sites/default/files/transparencia/documentos/2026-11/ACTA_DE_ASIGNACION_DE_RECURSOS_IAT_2026.pdf#page=11" target="_blank" rel="noreferrer">Consultar referencia distrital</a>
      </article>
      <article className="rb-card">
        <small>Posible aliado · Gestión ambiental</small><h3>EPA Cartagena</h3>
        <p>Educación ambiental y articulación de jornadas con las comunidades.</p>
        <a href="https://www.cartagena.gov.co/noticias/epa-cartagena-apoya-comunidades-recuperacion-zonas-convertidas-basureros" target="_blank" rel="noreferrer">Consultar trabajo comunitario</a>
      </article>
      <article className="rb-card">
        <small>Posible aliado · Logística</small><h3>Pacaribe</h3>
        <p>Apoyo en jornadas de limpieza y atención de puntos críticos.</p>
        <a href="https://www.pacaribe.com/gestion-social/" target="_blank" rel="noreferrer">Consultar gestión social</a>
      </article>
    </div> : filter === 'saved' ? <div className="rb-section">
      {shown.length ? <div className="rb-grid">{shown.map(renderPost)}</div> : null}
      {saved.some(id => typeof id === 'string' && id.startsWith('ejemplo-')) ? <><small>Datos de prueba</small><CommunityExampleCards view="saved" saved={saved} onSave={toggleSaved} /></> :
        !shown.length && <p className="rb-empty">{empty.saved}</p>}
    </div> : shown.length
      ? <div className="rb-grid">{shown.map(renderPost)}</div>
      : (profile === 'citizen' && !publishing && ['open','own','joined'].includes(filter))
        ? <div className="rb-section"><small>Datos de prueba</small><CommunityExampleCards view={filter} taken={sampleTaken} saved={saved} onSave={toggleSaved} onAccept={kg => { setSampleTaken(kg); setCoordinationNotice('Propuesta de prueba registrada. Aquí puedes consultar el siguiente paso.'); setFilter('joined'); }} /></div>
        : <p className="rb-empty">{empty[filter]}</p>}
  </section>;
}
