import { ArrowRight, Search } from 'lucide-react';

const tasks = [
  ['NEXORA Circular', 'market', 'Explorar el mercado', 'Consulta los materiales recuperados.'],
  ['NEXORA Scan', 'scan', 'Identificar un material', 'Usa una foto para saber cómo aprovecharlo.'],
  ['Circular IA', 'ia', 'Registrar una recolección', 'Crea una ficha de material recuperado.'],
  ['Trazabilidad', 'conecta', 'Consultar mis materiales', 'Revisa lotes, compradores y entregas.'],
  ['Escanea y ahorra', 'agua_energia', 'Analizar agua y energía', 'Encuentra opciones de ahorro en tus recibos.'],
  ['Mi ecosistema', 'emprende', 'Gestionar mi organización', 'Organiza proyectos y recursos sostenibles.'],
];

export default function ReferenceHome({ go, challenge, setChallenge, onSearch, loaded, busy, error }) {
  return <main className="reference-home rebuska-market-content">
    <section className="rebuska-market-intro">
      <h1>Mercado inteligente de economía circular</h1>
      <p>Explora materiales recuperados, registra lo que puedes aprovechar y conecta con aliados.</p>
      <form className="rebuska-market-search" onSubmit={event => { event.preventDefault(); onSearch(); }}>
        <label>
          <Search size={21} aria-hidden="true" />
          <input aria-label="Describe el material o el reto que quieres resolver" placeholder="Ej. Quiero aprovechar restos de madera" value={challenge}
            onChange={event => setChallenge(event.target.value)} required maxLength={1500} />
        </label>
        <button disabled={busy || !loaded}>{busy ? 'Analizando…' : 'Buscar ideas'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
    <section className="rebuska-market-options" aria-labelledby="rebuska-market-options-title">
      <h2 id="rebuska-market-options-title">¿Qué quieres hacer?</h2>
      <div className="rebuska-market-grid">
        {tasks.map(([key, icon, title, description]) => <button type="button" key={key} onClick={() => go(key)}>
          <img src={`/rebuska/modulo_${icon}.png`} width={108} height={94} alt="" />
          <span><strong>{title}</strong><small>{description}</small></span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>)}
      </div>
    </section>
  </main>;
}
