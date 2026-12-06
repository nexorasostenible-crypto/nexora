'use client';

import { useState } from 'react';
import { PortalNavigation } from './portal-navigation';
import AchievementBadges from './achievement-badges';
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

const demoProgress = [{ target: 60, actual: 42 }];
const project = { connections: [{}], simulations: [{}], progress: demoProgress };

const sections = {
  Buscar: <article>
    <h2>Necesidad del hotel</h2>
    <p>En la cocina sobran cáscaras y restos de comida. El hotel quiere separarlos y buscar quién pueda convertirlos en abono.</p>
  </article>,
  Generar: <article>
    <h2>Ideas y plan</h2>
    <p>La solución elegida es convertir los restos de comida en abono.</p>
    <ol className="walkthrough">
      <li>Separar los restos aprovechables en la cocina.</li>
      <li>Pesarlos al final de cada jornada.</li>
      <li>Consultar quién puede recogerlos y convertirlos en abono.</li>
    </ol>
  </article>,
  Conectar: <article>
    <h2>Aliados</h2>
    <p><strong>Ecoplanet Soluciones Integrales</strong> · Por contactar.</p>
    <p>El hotel podría preguntar qué restos aceptan y si ofrecen recogida en su zona.</p>
    <a className="demo-source" href="https://ecoplanetsi.com/servicios/" target="_blank" rel="noreferrer">Ver servicios de Ecoplanet</a>
  </article>,
  Simular: <article>
    <h2>Simulaciones</h2>
    <p>Con 100 kg de restos al mes y un aprovechamiento del 60 %, el hotel podría recuperar <strong>60 kg al mes</strong>.</p>
    <p>Si recibe o ahorra $1.000 por kilo y el proceso cuesta $20.000, quedarían <strong>$40.000 al mes</strong>.</p>
  </article>,
  Monitorear: <article>
    <h2>Seguimiento del proyecto</h2>
    <p>Meta del primer mes: aprovechar <strong>60 kg de restos de comida</strong>.</p>
    <p>Registro de ejemplo: <strong>42 kg aprovechados</strong> · 70 % de la meta.</p>
    <progress aria-label="Avance de ejemplo" max={60} value={42} />
    <p>Faltan 18 kg para llegar a la meta. El próximo paso es verificar cuánto material queda sin separar al final de cada jornada.</p>
    <AchievementBadges records={demoProgress} />
  </article>,
};

export default function HotelDemo() {
  const [section, setSection] = useState('Mi ecosistema');
  return <section className="panel">
    <OrganizationPortal item={hotel} projects={[project]} standalone />
    <PortalNavigation current={section} onSelect={setSection} />
    <p>Este es un hotel ficticio. Las cifras son de ejemplo.</p>
    {section === 'Mi ecosistema' ? <div className="result-grid">
      <article><h2>Restos de comida en la cocina</h2><p>Separarlos para convertirlos en abono.</p>
        <button className="secondary" onClick={() => setSection('Buscar')}>Ver la necesidad</button></article>
      <article><h2>Avance de la meta</h2><p><strong>42 kg de 60 kg</strong> · 70 %</p>
        <progress aria-label="Avance de ejemplo" max={60} value={42} />
        <button className="secondary" onClick={() => setSection('Monitorear')}>Abrir seguimiento</button></article>
    </div> : <div className="portal-overview">{sections[section]}</div>}
  </section>;
}
