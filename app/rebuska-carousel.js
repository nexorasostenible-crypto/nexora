'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, MapPin, Recycle, Factory } from 'lucide-react';

const slides = [
  { title: 'Recuperar', Icon: MapPin, image: 'plastico-playa.webp', alt: 'Recolección de botellas de plástico en una playa', caption: 'Recuperar el plástico antes de que llegue al mar' },
  { title: 'Clasificar', Icon: Recycle, image: 'plastico-recuperado.webp', alt: 'Botellas y tapas separadas en cajas de acopio', caption: 'Separar el material para facilitar su aprovechamiento' },
  { title: 'Transformar', Icon: Factory, image: 'plastico-industria.webp', alt: 'Fardos de plástico clasificado listos para su entrega', caption: 'Conectar el plástico recuperado con la industria' },
];

export default function RebuskaCarousel() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    function sync() { setPlaying(!preference.matches); }
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (!playing || hover) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) setActive((current) => (current + 1) % slides.length);
    }, 5200);
    function resume() {
      if (!document.hidden) setActive((current) => (current + 1) % slides.length);
    }
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [active, hover, playing]);
  const select = (index) => {
    setPlaying(false);
    setActive((index + slides.length) % slides.length);
  };
  return <section className="rb-carousel" aria-label="El recorrido del plástico recuperado"
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
    <div className="rb-carousel-images">
      {slides.map((slide, index) => <figure key={slide.image} className={index === active ? 'rb-slide-current' : ''} aria-hidden={index !== active}>
        <img src={'/rebuska/' + slide.image} alt={slide.alt} width="900" height="600" />
        <figcaption>{slide.caption}</figcaption>
      </figure>)}
    </div>
    <div className="rb-carousel-controls">
      <button type="button" onClick={() => select(active - 1)} aria-label="Imagen anterior"><ChevronLeft size={19} aria-hidden="true" /></button>
      <div className="rb-carousel-stages" aria-label="Etapas del recorrido">
        {slides.map(({ image, title, Icon }, index) => <button type="button" key={image} onClick={() => select(index)}
          aria-current={index === active ? 'step' : undefined}><Icon size={17} aria-hidden="true" /><span>{title}</span></button>)}
      </div>
      <button type="button" onClick={() => select(active + 1)} aria-label="Siguiente imagen"><ChevronRight size={19} aria-hidden="true" /></button>
      <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pausar carrusel' : 'Reproducir carrusel'}>
        {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
      </button>
    </div>
  </section>;
}
