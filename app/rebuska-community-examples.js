'use client';

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import ListingDetail, { listingTerms } from './rebuska-listing-detail';

// Resumen sin datos privados de la ejecución ciudadania-20261211-01.
const cases = [
  {
    id: 'ejemplo-donacion', kind: 'offer', type: 'Donación', title: 'Botellas PET para donar',
    detail: '8 kg de PET · Retiro en Cartagena',
    status: 'Entrega confirmada', complete: true, photo: '/rebuska/ejemplo-donacion-pet.webp', alt: 'Botellas PET usadas en un costal junto a una pared de barrio',
  },
  {
    id: 'ejemplo-solicitud', kind: 'need', budgetCop: 0, type: 'Solicitud de material', title: 'Botellas PET limpias y sin tapa',
    detail: '8 kg solicitados · Sector de Manga, Cartagena',
    status: 'En coordinación', photo: '/rebuska/ejemplo-solicitud-pet.webp', alt: 'Botellas PET limpias y sin tapa sobre una mesa de clasificación',
  },
  {
    id: 'ejemplo-traslado', kind: 'support', budgetCop: 25000, type: 'Apoyo logístico', title: 'Transporte para recoger plástico',
    detail: 'Recogida de material separado · Cartagena',
    status: 'En coordinación', photo: '/rebuska/ejemplo-apoyo-logistico.webp', alt: 'Un trabajador asegura costales sobre un triciclo de carga',
  },
];

const views = {
  open: cases,
  own: [cases[0], cases[2]],
  joined: [{
    id: 'ejemplo-retiro', kind: 'offer', type: 'Retiro de material', title: 'Envases PET para recoger',
    detail: '6 kg de PET · Cartagena',
    status: 'En coordinación',
    next: 'Acordar el horario de recogida en el punto comunitario.',
  }],
};

export default function CommunityExampleCards({ view = 'open', taken = false, onAccept, saved = [], onSave }) {
  const [proposing, setProposing] = useState(false);
  const request = cases[1];
  const selected = view === 'joined' && taken
    ? [...views.joined, { ...request, status: 'En coordinación', next: 'Aporte propuesto: ' + taken + ' kg. Entrega de prueba: entrada del Parque de Manga. Horario por confirmar.' }]
    : view === 'saved' ? [...cases, ...views.joined].filter(item => saved.includes(item.id)) : views[view];
  return <div className="rb-grid rb-example-cases">
    {selected.map(({ id, kind, budgetCop, type, title, detail, status, complete, photo, alt, next }) => {
      const canTry = Boolean(onAccept) && view === 'open' && title === request.title && !taken;
      return <article key={title} className="rb-card rb-community-post">
        <small>{type}</small>
        <p>{detail}</p>
        <strong>{listingTerms(kind, budgetCop)}</strong>
        <span className="rb-tag" data-complete={Boolean(complete)}>{complete && <CheckCircle2 size={15} aria-hidden="true" />}{canTry ? 'Disponible' : status}</span>
        <ListingDetail title={title} photo={photo} alt={alt} kind={kind} details={detail} budgetCop={budgetCop} status={canTry ? 'Disponible' : status} saved={saved.includes(id)} onSave={onSave ? () => onSave(id) : undefined}
          description={next && <p>{next}</p>} questions={kind === 'need' && <section className="rb-listing-questions">
            <h3>Preguntas y respuestas</h3>
            <details><summary>¿Se aceptan cantidades menores?</summary><p>Sí. Puedes ofrecer una parte de los 8 kg.</p></details>
            <details><summary>¿Cómo deben entregarse las botellas?</summary><p>Limpias, secas y sin tapa.</p></details>
            <details><summary>¿Dónde se entrega?</summary><p>En el sector de Manga. El punto exacto se comparte en Mis coordinaciones.</p></details>
          </section>} onClose={() => setProposing(false)}>
          {canTry && (proposing ? <form className="rb-form" onSubmit={event => {
            event.preventDefault();
            const amount = new FormData(event.currentTarget).get('kg');
            event.currentTarget.closest('dialog')?.close();
            onAccept(amount);
          }}>
            <label>¿Cuántos kg puedes aportar?<input name="kg" type="number" min="0.01" max="8" step="0.01" required /></label>
            <button className="rb-primary">Enviar propuesta</button>
          </form> : <button className="rb-primary" type="button" onClick={() => setProposing(true)}>Ofrecer material</button>)}
        </ListingDetail>
      </article>;
    })}
  </div>;
}
