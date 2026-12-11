'use client';

import { useId, useRef } from 'react';
import { X } from 'lucide-react';
import { communityKinds } from '../lib/rebuska-operations.mjs';

const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

export function listingTerms(kind, budgetCop) {
  if (kind === 'offer') return 'Gratis · Donación';
  if (budgetCop === 0) return kind === 'need' ? 'Solicitud de donación · $0 COP' : 'Apoyo voluntario · $0 COP';
  if (budgetCop != null) return 'Presupuesto total · ' + currency.format(budgetCop) + ' COP';
  return kind === 'need' ? 'Presupuesto sin informar' : 'El precio del traslado se cotiza antes de confirmar';
}

export default function ListingDetail({ title, photo, alt, kind, details, budgetCop, children, onClose }) {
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
      <div className="rb-listing-facts">
        <div><small>Ubicación y material</small><p>{details}</p></div>
        <div><small>Costo o presupuesto</small><p>{listingTerms(kind, budgetCop)}</p></div>
      </div>
      {children}
    </dialog>
  </>;
}
