import { ArrowLeft, Bell, CheckCircle2, Handshake, Package, Truck } from 'lucide-react';
import '../rebuska-platform.css';

export const metadata = { title: 'Ejemplo ciudadano | REBUSKA' };

// Resumen sin datos privados de la ejecución ciudadania-20261211-01.
const cases = [
  {
    Icon: Package, type: 'Publicación ciudadana', title: 'Donación de botellas PET',
    detail: 'Un ciudadano ofreció 8 kg de PET. Después de que el primer interesado liberó la reserva, un centro de acopio coordinó el retiro.',
    status: 'Entrega confirmada', complete: true, photo: '/rebuska/ejemplo-donacion-pet.webp', alt: 'Botellas PET usadas en un costal junto a una pared de barrio', caption: 'Material ofrecido para donar',
  },
  {
    Icon: Handshake, type: 'Solicitud de material', title: 'Solicitud de PET',
    detail: 'Un ciudadano solicitó 8 kg de PET y un centro de acopio se comprometió a aportar el material.',
    status: 'En coordinación', photo: '/rebuska/ejemplo-solicitud-pet.webp', alt: 'Botellas PET limpias y sin tapa sobre una mesa de clasificación', caption: 'Referencia del material solicitado',
  },
  {
    Icon: Truck, type: 'Participación de un aliado', title: 'Apoyo logístico para una recogida',
    detail: 'Una solicitud de apoyo recibió respuesta de un aliado logístico, que se ofreció a coordinar el traslado.',
    status: 'En coordinación', photo: '/rebuska/ejemplo-apoyo-logistico.webp', alt: 'Un trabajador asegura costales sobre un triciclo de carga', caption: 'Preparación de la recogida',
  },
];

export default function CitizenExample() {
  return <div className="rb-app">
    <header className="rb-header"><div className="rb-footer rb-example-header">
      <a className="rb-brand" href="/" aria-label="Volver a REBUSKA"><img src="/rebuska/logo_claro.png" width="312" height="133" alt="REBUSKA" /></a>
      <a className="rb-secondary" href="/"><ArrowLeft size={16} aria-hidden="true" /> Volver a REBUSKA</a>
    </div></header>
    <main className="rb-main rb-example">
      <section className="rb-example-intro">
        <p>Ejemplo con datos de prueba</p>
        <h1>Así funciona una publicación ciudadana</h1>
        <p>Tres casos guardados y comprobados en el espacio de pruebas de REBUSKA.</p>
      </section>
      <div className="rb-grid rb-example-cases">
        {cases.map(({ Icon, type, title, detail, status, complete, photo, alt, caption }) => <article key={title} className="rb-card rb-community-post">
          <figure className="rb-example-photo"><img className="rb-community-image" src={photo} alt={alt} /><figcaption>{caption} · Imagen ilustrativa</figcaption></figure>
          <span className="rb-path-icon"><Icon size={23} aria-hidden="true" /></span>
          <small>{type}</small>
          <h2>{title}</h2>
          <p>{detail}</p>
          <span className="rb-tag" data-complete={Boolean(complete)}>{complete && <CheckCircle2 size={15} aria-hidden="true" />}{status}</span>
        </article>)}
      </div>
      <section className="rb-card rb-example-checks">
        <h2>Qué comprobamos</h2>
        <p><Bell size={17} aria-hidden="true" /> Se guardaron seis notificaciones en Supabase.</p>
        <p><CheckCircle2 size={17} aria-hidden="true" /> Se bloqueó una segunda reserva sobre una publicación que ya estaba tomada.</p>
        <p><CheckCircle2 size={17} aria-hidden="true" /> Las instrucciones de encuentro solo quedaron disponibles para quienes coordinaban.</p>
      </section>
    </main>
  </div>;
}
