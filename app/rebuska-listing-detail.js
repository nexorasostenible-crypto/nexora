'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, Camera, Link2, MapPin, Package } from 'lucide-react';
import { communityKinds } from '../lib/rebuska-operations.mjs';

const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function listingTerms(kind, budgetCop) {
  if (kind === 'offer') return 'Gratis · Donación';
  if (budgetCop === 0) return kind === 'need' ? 'Solicitud de donación · $0 COP' : 'Apoyo voluntario · $0 COP';
  if (budgetCop != null) return 'Presupuesto total · ' + currency.format(budgetCop) + ' COP';
  return kind === 'need' ? 'Presupuesto sin informar' : 'El precio del traslado se cotiza antes de confirmar';
}

export default function ListingDetail({
  title, photo, photos, alt, kind, details, budgetCop, status, material, kg, zone,
  description, questions, children, onClose, saved, onSave, shareHref, autoOpen,
}) {
  const images = photo ? [photo, ...(photos ?? [])] : [];
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState('');
  const dialog = useRef(null);
  const id = useId();
  const shown = images[active] ?? images[0];
  const open = () => {
    if (!dialog.current?.open) dialog.current?.showModal();
    setCopied('');
  };
  useEffect(() => { if (autoOpen) open(); }, [autoOpen]);

  async function share() {
    const url = new URL(shareHref, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Enlace copiado.');
    } catch {
      setCopied(url);
    }
  }

  return <>
    {images.length > 0 && <button type="button" className="rb-listing-photo" onClick={open} aria-label={'Ampliar foto de ' + title}>
      <img className="rb-community-image" src={images[0]} alt={alt} loading="lazy" />
    </button>}
    <button type="button" className="rb-listing-title" onClick={open}>{title}</button>
    <button type="button" className="rb-secondary rb-listing-open" onClick={open} aria-label={'Ver detalles de ' + title}>Ver detalles</button>
    <dialog ref={dialog} className="rb-listing-dialog" aria-labelledby={id} onClose={onClose}>
      <header className="rb-listing-toolbar">
        <div className="rb-listing-brand">
          <img src="/rebuska/logo_claro.png" width="312" height="133" alt="REBUSKA" />
          <button type="button" className="rb-secondary" aria-label="Cerrar detalle" onClick={() => dialog.current.close()}>
          <ArrowLeft size={17} aria-hidden="true" /> Volver a publicaciones
          </button>
        </div>
        <div className="rb-actions">
          {onSave && <button type="button" className="rb-secondary" aria-pressed={Boolean(saved)} onClick={onSave}>
            <Bookmark size={17} aria-hidden="true" /> {saved ? 'Guardada' : 'Guardar'}
          </button>}
          {shareHref && <button type="button" className="rb-secondary" onClick={share}><Link2 size={17} aria-hidden="true" /> Copiar enlace</button>}
        </div>
      </header>
      {copied && <p className="rb-listing-share" role="status">{copied}</p>}
      <div className="rb-listing-layout">
        <div className="rb-listing-main">
          <div className="rb-listing-gallery">
            {shown ? <img className="rb-listing-preview" src={shown} alt={alt} /> :
              <div className="rb-listing-placeholder"><Camera size={24} aria-hidden="true" /> Sin fotos adjuntas</div>}
            {images.length > 1 && <div className="rb-listing-thumbnails" role="group" aria-label="Fotos de la publicación">
              {images.map((image, index) => <button type="button" key={index} onClick={() => setActive(index)} aria-label={'Ver foto ' + (index + 1)} aria-pressed={index === active}>
                <img src={image} alt="" />
              </button>)}
            </div>}
          </div>
          {description && <section className="rb-listing-description"><h3>Sobre esta publicación</h3>{description}</section>}
          {questions}
        </div>
        <aside className="rb-listing-panel" aria-label="Datos y coordinación">
          <div className="rb-between"><small className="rb-listing-kind">{communityKinds[kind].title}</small>{status && <span className="rb-tag">{status}</span>}</div>
          <h2 id={id}>{title}</h2>
          <strong className="rb-listing-price">{listingTerms(kind, budgetCop)}</strong>
          <dl className="rb-listing-specs">
            <div><dt><MapPin size={16} aria-hidden="true" /> {zone ? 'Sector' : 'Ubicación y material'}</dt><dd>{zone || details}</dd></div>
            {material && <div><dt><Package size={16} aria-hidden="true" /> Material</dt><dd>{material}{kg != null && ' · ' + kg + ' kg'}</dd></div>}
          </dl>
          {children}
        </aside>
      </div>
    </dialog>
  </>;
}
