'use client';

import { useId, useRef } from 'react';
import { X } from 'lucide-react';
import { communityKinds } from '../lib/rebuska-operations.mjs';

const terms = {
  offer: 'Donación gratuita',
  need: 'Solicitud sin precio publicado',
  support: 'Costo por acordar',
};

export function listingTerms(kind) {
  return terms[kind];
}

export default function ListingDetail({ title, photo, alt, kind, details, children, onClose }) {
  const dialog = useRef(null);
  const id = useId();
  const open = () => dialog.current?.showModal();

  return <>
    {photo && <button type="button" className="rb-listing-photo" onClick={open} aria-label={'Ampliar foto de ' + title}>
      <img className="rb-community-image" src={photo} alt={alt} loading="lazy" />
    </button>}
    <button type="button" className="rb-listing-title" onClick={open}>{title}</button>
    <button type="button" className="rb-secondary rb-listing-open" onClick={open} aria-label={'Ver detalles de ' + title}>Ver detalles</button>
    <dialog ref={dialog} className="rb-listing-dialog" aria-labelledby={id} onClose={onClose}>
      <header className="rb-between">
        <small>{communityKinds[kind].title}</small>
        <button type="button" className="rb-secondary" aria-label="Cerrar detalle" onClick={() => dialog.current.close()}><X size={19} aria-hidden="true" /></button>
      </header>
      {photo && <img src={photo} alt={alt} />}
      <h2 id={id}>{title}</h2>
      <p>{details}</p>
      <strong>{terms[kind]}</strong>
      {children}
    </dialog>
  </>;
}
