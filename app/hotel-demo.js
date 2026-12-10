'use client';

import { useState } from 'react';
import { PortalNavigation } from './portal-navigation';
import AchievementBadges from './achievement-badges';
import { OrganizationPortal } from './organizations';
import NeedsPanel from './portal/needs';
import { ProjectContent } from './portal/projects';

export const hotelDemoId = 'dfac6f9b-6d5e-47e2-90c3-0dc6861fd2cd';

const hotel = {
  organization: {
    name: 'Hotel Bahía Circular · Demostración',
    type: 'Hostal u hotel',
    demo: true,
    location: 'Cartagena, Bolívar',
    cover: '/cartagena.webp',
    environmentalGoal: 'Aprovechar 60 de cada 100 kilos de restos de comida durante el primer mes.',
  },
};

const project = {
  initiativeId:hotelDemoId,
  challenge:'Ejemplo · Aprovechar los restos de comida de la cocina',
  summary:'En la cocina sobran cáscaras y restos de comida. El hotel quiere separarlos y buscar quién pueda convertirlos en abono.',
  solution:{title:'Restos de comida para compostaje',detail:'Separar, pesar y entregar los restos aprovechables a un aliado.'},
  actionPlan:`## Propósito
Aprovechar los restos de comida de la cocina y explorar una entrega para compostaje.

## Semana 1 · Separar y pesar
Ubica un recipiente señalizado y pesa los restos aprovechables al final de cada jornada.

## Semana 2 · Revisar qué se está separando
Comprueba qué materiales pueden aprovecharse y ajusta las instrucciones para el equipo de cocina.

## Semana 3 · Consultar a un aliado
Pregunta qué restos recibe, en qué condiciones y si puede recogerlos en la zona del hotel.

## Semana 4 · Evaluar la prueba
Suma los kilos aprovechados y compara el resultado con la meta de 60 kg. Revisa qué parte del proceso necesita ajustes.`,
  connections:[{
    id:'ecoplanet',
    organization:'Ecoplanet Soluciones Integrales',
    status:'Por contactar',
    notes:'Consultar qué restos aceptan y si ofrecen recogida en la zona del hotel.\n\nCanales del aliado\n'+JSON.stringify({website:'https://ecoplanetsi.com/servicios/'}),
  }],
  simulations:[{id:'piloto',scenario:{volume:100,rate:60,price:1000,cost:20000,unit:'kg'},estimate:{recovered:60,net:40000}}],
  progress:[{id:'avance-piloto',indicator:'Restos de comida aprovechados',target:60,actual:42,unit:'kg',verification:'dato de demostración',
    notes:'Faltan 18 kg para alcanzar la meta de este ejemplo.'}],
};

export default function HotelDemo({section,setSection}) {
  const [weekRoute,setWeekRoute] = useState(null);

  function choose(next,route = null) {
    setWeekRoute(route);
    setSection(next);
  }

  return <div className="member-portal-shell">
    <div className="member-workspace">
      <OrganizationPortal item={hotel} projects={[project]} standalone onMetricSelect={choose} />
      <section className="panel member-content">
        <PortalNavigation current={section} onSelect={choose} />
        <div className="project-actions"><p className="member-example">Demostración de consulta · cifras de ejemplo</p><a className="primary" href="/hotel-bahia-circular">Entrar al portal privado del hotel</a></div>
        {section === 'Buscar'
          ? <NeedsPanel projects={[project]} onOpenPlan={()=>choose('Generar')} />
          : <ProjectContent tab={section} project={project} onSelect={choose} weekRoute={weekRoute} />}
        {section === 'Monitorear' && <AchievementBadges records={project.progress} />}
      </section>
    </div>
  </div>;
}
