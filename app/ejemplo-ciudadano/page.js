import { ArrowLeft, CheckCircle2, Plus } from 'lucide-react';
import '../rebuska-platform.css';

export const metadata = { title: 'Ejemplo ciudadano | REBUSKA' };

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

export default function CitizenExample() {
  return <div className="rb-app">
    <header className="rb-header"><div className="rb-footer rb-example-header">
      <a className="rb-brand" href="/" aria-label="Volver a REBUSKA"><img src="/rebuska/logo_claro.png" width="312" height="133" alt="REBUSKA" /></a>
      <a className="rb-secondary" href="/"><ArrowLeft size={16} aria-hidden="true" /> Volver a REBUSKA</a>
    </div></header>
    <main className="rb-main rb-example">
      <div className="rb-between rb-example-list-heading">
        <h1>Publicaciones</h1>
        <div className="rb-actions">
          <small>Ejemplos ilustrativos</small>
          <a className="rb-primary" href="/?destino=publicar"><Plus size={17} aria-hidden="true" /> Nueva publicación</a>
        </div>
      </div>
      <div className="rb-grid rb-example-cases">
        {cases.map(({ type, title, detail, status, complete, photo, alt }) => <article key={title} className="rb-card rb-community-post">
          <figure className="rb-example-photo"><img className="rb-community-image" src={photo} alt={alt} /></figure>
          <small>{type}</small>
          <h2>{title}</h2>
          <p>{detail}</p>
          <span className="rb-tag" data-complete={Boolean(complete)}>{complete && <CheckCircle2 size={15} aria-hidden="true" />}{status}</span>
        </article>)}
      </div>
    </main>
  </div>;
}
