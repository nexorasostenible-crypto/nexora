import { ArrowRight } from 'lucide-react';

export default function ReferenceHome({ go, error }) {
  return <main className="reference-home rebuska-market-content">
    <section className="rebuska-market-intro">
      <h1>El plástico recuperado tiene valor</h1>
      <p>Registra el plástico recolectado en playas, canales y zonas turísticas de Cartagena. Dale seguimiento y simula su conexión con la industria local.</p>
      <div className="rebuska-challenge-actions">
        <button type="button" className="primary" onClick={() => go('Circular IA')}>Registrar material <ArrowRight size={18} aria-hidden="true" /></button>
        <button type="button" className="secondary" onClick={() => go('NEXORA Circular')}>Ver lotes en el mercado</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  </main>;
}
