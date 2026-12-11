'use client';

import { CheckCircle2 } from 'lucide-react';
import ListingDetail, { listingTerms } from './rebuska-listing-detail';

// Resumen sin datos privados de la ejecución ciudadania-20261211-01.
const cases = [
  {
    kind: 'offer', type: 'Donación', title: 'Botellas PET para donar',
    detail: '8 kg de PET · Retiro en Cartagena',
    status: 'Entrega confirmada', complete: true, photo: '/rebuska/ejemplo-donacion-pet.webp', alt: 'Botellas PET usadas en un costal junto a una pared de barrio',
  },
  {
    kind: 'need', type: 'Solicitud de material', title: 'Botellas PET limpias y sin tapa',
    detail: '8 kg solicitados · Acopio en Cartagena',
    status: 'En coordinación', photo: '/rebuska/ejemplo-solicitud-pet.webp', alt: 'Botellas PET limpias y sin tapa sobre una mesa de clasificación',
  },
  {
    kind: 'support', type: 'Apoyo logístico', title: 'Transporte para recoger plástico',
    detail: 'Recogida de material separado · Cartagena',
    status: 'En coordinación', photo: '/rebuska/ejemplo-apoyo-logistico.webp', alt: 'Un trabajador asegura costales sobre un triciclo de carga',
  },
];

const views = {
  open: cases,
  own: [cases[0], cases[2]],
  joined: [{
    kind: 'offer', type: 'Retiro de material', title: 'Envases PET para recoger',
    detail: '6 kg de PET · Cartagena',
    status: 'En coordinación',
    next: 'Acordar el horario de recogida en el punto comunitario.',
  }],
};

export default function CommunityExampleCards({ view = 'open', taken = false, onAccept }) {
  const request = cases[1];
  const selected = view === 'joined' && taken
    ? [...views.joined, { ...request, status: 'En coordinación', next: 'Acuerda la entrega del material con quien hizo la solicitud.' }]
    : views[view];
  return <div className="rb-grid rb-example-cases">
    {selected.map(({ kind, type, title, detail, status, complete, photo, alt, next }) => {
      const canTry = Boolean(onAccept) && view === 'open' && title === request.title && !taken;
      return <article key={title} className="rb-card rb-community-post">
        <small>{type}</small>
        <p>{detail}</p>
        <strong>{listingTerms(kind)}</strong>
        <span className="rb-tag" data-complete={Boolean(complete)}>{complete && <CheckCircle2 size={15} aria-hidden="true" />}{canTry ? 'Disponible' : status}</span>
        <ListingDetail title={title} photo={photo} alt={alt} kind={kind} details={detail}>
          {next && <p>{next}</p>}
          {canTry && <form method="dialog" onSubmit={event => {
            event.preventDefault();
            event.currentTarget.closest('dialog')?.close();
            onAccept();
          }}>
            <button className="rb-primary">Ofrecer material</button>
          </form>}
        </ListingDetail>
      </article>;
    })}
  </div>;
}
