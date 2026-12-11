'use client';

import { useState } from 'react';
import { Handshake, MapPin, Plus, Sparkles } from 'lucide-react';
import CommunityExampleCards from './rebuska-community-examples';
import PhotoField from './rebuska-photo-field';
import { canTakeCommunity, communityKinds, plastics, roles } from '../lib/rebuska-operations.mjs';

const labels = { open: 'Disponible', coordinating: 'En coordinación', completed: 'Entrega o apoyo confirmado', closed: 'Cerrada' };
const filters = [['open', 'Explorar solicitudes'], ['own', 'Mis publicaciones'], ['joined', 'Mis coordinaciones'], ['allies', 'Aliados']];

function CommunityPost({ post, profile, mutate }) {
  const [responding, setResponding] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send(action, fields = {}) {
    setBusy(true);
    try {
      if (await mutate(action, { postId: post.id, ...fields })) setResponding(false);
    } finally {
      setBusy(false);
    }
  }

  return <article className="rb-card rb-community-post">
    {post.photo && <img className="rb-community-image" src={post.photo} alt={'Foto de la publicación: ' + post.title} loading="lazy" />}
    <div className="rb-between"><small>{communityKinds[post.kind].title}</small><span className="rb-tag">{labels[post.status]}</span></div>
    <h3>{post.title}</h3>
    <p className="rb-community-zone"><MapPin size={16} aria-hidden="true" /> {post.zone}{post.material && ' · ' + post.kg + ' kg de ' + post.material}</p>
    <p>{post.description}</p>
    {(post.own || post.joined) && <div className="rb-community-coordination">
      <strong>Coordinación privada</strong>
      <p>{post.meeting}</p>
      {post.reply && <p><strong>{roles[post.responderRole]}</strong> · {post.reply}</p>}
    </div>}
    {post.own && ['open', 'coordinating'].includes(post.status) && <button className="rb-secondary" disabled={busy} onClick={() => send('communityClose')}>{post.status === 'open' ? 'Cerrar publicación' : 'Confirmar entrega o apoyo'}</button>}
    {post.own && post.status === 'coordinating' && <button className="rb-secondary" disabled={busy} onClick={() => send('communityCancel')}>Cancelar coordinación</button>}
    {post.joined && post.status === 'coordinating' && <button className="rb-secondary" disabled={busy} onClick={() => send('communityRelease')}>Liberar coordinación</button>}
    {post.status === 'open' && !post.own && canTakeCommunity(profile, post.kind) && (
      responding
        ? <form className="rb-form" onSubmit={event => {
          event.preventDefault();
          send('communityTake', Object.fromEntries(new FormData(event.currentTarget)));
        }}>
          <label>Propón un horario o un lugar público de encuentro<textarea name="reply" required maxLength={600} /></label>
          <div className="rb-actions"><button className="rb-primary" disabled={busy}>Enviar y reservar</button><button type="button" className="rb-secondary" disabled={busy} onClick={() => setResponding(false)}>Cancelar</button></div>
        </form>
        : <button className="rb-primary" onClick={() => setResponding(true)}>{communityKinds[post.kind].action}</button>
    )}
  </article>;
}

export default function Community({ posts, profile, mutate, onReport, token, initialPublishing = false }) {
  const [filter, setFilter] = useState('open');
  const [publishing, setPublishing] = useState(initialPublishing);
  const [kind, setKind] = useState('need');
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState('');
  const [photoPending, setPhotoPending] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState(null);
  const [draftError, setDraftError] = useState('');
  const [drafting, setDrafting] = useState(false);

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

  const shown = posts.filter(post => filter === 'open' ? post.status === 'open' : post[filter]);
  const empty = { open: 'No hay solicitudes comunitarias abiertas en este momento.', own: 'Todavía no has publicado solicitudes ni ofrecido material.', joined: 'Aquí aparecerán las publicaciones en las que participes.' };

  async function publish(event) {
    event.preventDefault();
    if (photoPending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      if (await mutate('communityPublish', { ...fields, photo })) {
        setPublishing(false);
        setPhoto('');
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
    <div className="rb-between rb-citizen-tracking-head">
      <h2><Handshake size={23} aria-hidden="true" /> {onReport ? 'Publicaciones de la comunidad' : 'Solicitudes y aliados'}</h2>
      <div className="rb-actions">
      {onReport && <button className="rb-secondary" onClick={onReport}><MapPin size={17} aria-hidden="true" /> Reportar plástico</button>}
      {profile === 'citizen' && <button className="rb-primary" onClick={() => { if (publishing) setPhoto(''); setPublishing(!publishing); }} disabled={photoPending} aria-expanded={publishing}><Plus size={17} aria-hidden="true" /> {publishing ? 'Cerrar formulario' : 'Nueva publicación'}</button>}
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
      <PhotoField allowCapture description="Elegir foto (opcional)" onPhoto={setPhoto} onPending={setPhotoPending} />
      <label>Instrucciones privadas de coordinación<textarea name="meeting" required maxLength={600} placeholder="Indica un horario y un punto público seguro. Se comparte con quien coordine contigo." /></label>
      <button className="rb-primary" disabled={busy || drafting || photoPending}>Publicar</button>
    </form>}
    <div className="rb-actions" role="group" aria-label="Filtrar solicitudes comunitarias">
      {filters.filter(([key]) => key !== 'own' || profile === 'citizen').map(([key, label]) => <button type="button" className="rb-secondary" aria-pressed={filter === key} key={key} onClick={() => setFilter(key)}>{label}</button>)}
    </div>
    {filter === 'allies' ? <div className="rb-grid">
      <article className="rb-card"><h3>Centros de acopio</h3><p>Pueden aportar material, coordinar un retiro o responder solicitudes de apoyo.</p></article>
      <article className="rb-card"><h3>Aliados logísticos y puntos REBUSKA</h3><p>Pueden responder solicitudes de apoyo para coordinar traslados y jornadas.</p></article>
      <article className="rb-card"><h3>Recicladores y empresas</h3><p>Los recicladores pueden aportar o retirar material. Las empresas participan según su perfil de generador o transformador.</p></article>
    </div> : shown.length
      ? <div className="rb-grid">{shown.map(post => <CommunityPost key={post.id} post={post} profile={profile} mutate={mutate} />)}</div>
      : (filter === 'open' && profile === 'citizen' && !publishing)
        ? <div className="rb-section"><small>Datos de prueba</small><CommunityExampleCards /></div>
        : <p className="rb-empty">{empty[filter]}</p>}
  </section>;
}
