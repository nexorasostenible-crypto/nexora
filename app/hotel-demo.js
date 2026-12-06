import { OrganizationPortal } from './organizations';

export const hotelDemoId = 'dfac6f9b-6d5e-47e2-90c3-0dc6861fd2cd';

const hotel = {
  organization: {
    name: 'Hotel Bahía Circular · Demostración',
    type: 'Hostal u hotel',
    location: 'Cartagena, Bolívar',
    cover: '/cartagena.webp',
    environmentalGoal: 'Aprovechar 60 de cada 100 kilos de restos de comida durante el primer mes.',
  },
};

const project = { connections: [{}], simulations: [{}], progress: [{}] };

export default function HotelDemo() {
  return <section className="panel">
    <OrganizationPortal item={hotel} projects={[project]} standalone />
    <p>Este es un hotel ficticio. Las cifras son de ejemplo.</p>
    <h2>Necesidad del hotel</h2>
    <p>En la cocina sobran cáscaras y restos de comida. El hotel quiere separarlos y buscar quién pueda convertirlos en abono.</p>
    <div className="result-grid">
      <article>
        <h3>Plan de acción</h3>
        <ol className="walkthrough">
          <li>Separar los restos aprovechables en la cocina.</li>
          <li>Pesarlos al final de cada jornada.</li>
          <li>Consultar quién puede recogerlos y convertirlos en abono.</li>
        </ol>
      </article>
      <article>
        <h3>Aliado por consultar</h3>
        <p>Ecoplanet Soluciones Integrales. El hotel podría preguntar qué restos aceptan y si ofrecen recogida en su zona.</p>
        <a className="demo-source" href="https://ecoplanetsi.com/servicios/" target="_blank" rel="noreferrer">Ver servicios de Ecoplanet</a>
      </article>
      <article>
        <h3>Simulación</h3>
        <p>Con 100 kg de restos al mes y un aprovechamiento del 60 %, el hotel podría recuperar <strong>60 kg al mes</strong>.</p>
        <p>Si recibe o ahorra $1.000 por kilo y el proceso cuesta $20.000, quedarían <strong>$40.000 al mes</strong>.</p>
      </article>
      <article>
        <h3>Avance registrado</h3>
        <p><strong>42 kg de 60 kg</strong> · 70 % de la meta</p>
        <progress aria-label="Avance de ejemplo" max={60} value={42} />
      </article>
    </div>
  </section>;
}
