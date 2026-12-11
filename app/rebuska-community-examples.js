import { CheckCircle2 } from 'lucide-react';

// Resumen sin datos privados de la ejecución ciudadania-20261211-01.
const cases = [
  {
    type: 'Donación', title: 'Botellas PET para donar',
    detail: '8 kg de PET · Retiro en Cartagena',
    status: 'Entrega confirmada', complete: true, photo: '/rebuska/ejemplo-donacion-pet.webp', alt: 'Botellas PET usadas en un costal junto a una pared de barrio',
  },
  {
    type: 'Solicitud de material', title: 'Botellas PET limpias y sin tapa',
    detail: '8 kg solicitados · Acopio en Cartagena',
    status: 'En coordinación', photo: '/rebuska/ejemplo-solicitud-pet.webp', alt: 'Botellas PET limpias y sin tapa sobre una mesa de clasificación',
  },
  {
    type: 'Apoyo logístico', title: 'Transporte para recoger plástico',
    detail: 'Recogida de material separado · Cartagena',
    status: 'En coordinación', photo: '/rebuska/ejemplo-apoyo-logistico.webp', alt: 'Un trabajador asegura costales sobre un triciclo de carga',
  },
];

const views = {
  open: cases,
  own: [cases[0], cases[2]],
  joined: [{
    type: 'Retiro de material', title: 'Envases PET para recoger',
    detail: '6 kg de PET · Cartagena',
    status: 'En coordinación',
    next: 'Acordar el horario de recogida en el punto comunitario.',
  }],
};

export default function CommunityExampleCards({ view = 'open' }) {
  return <div className="rb-grid rb-example-cases">
        {views[view].map(({ type, title, detail, status, complete, photo, alt, next }) => <article key={title} className="rb-card rb-community-post">
          {photo && <figure className="rb-example-photo"><img className="rb-community-image" src={photo} alt={alt} /></figure>}
          <small>{type}</small>
          <h2>{title}</h2>
          <p>{detail}</p>
          {next && <p>{next}</p>}
          <span className="rb-tag" data-complete={Boolean(complete)}>{complete && <CheckCircle2 size={15} aria-hidden="true" />}{status}</span>
        </article>)}
      </div>;
}
