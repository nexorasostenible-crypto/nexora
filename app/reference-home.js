import { Search, Recycle, ArrowRight } from 'lucide-react';
import { topics } from './module-tools';

const topicBounds = [[305, 231], [548, 230], [790, 216], [1018, 232], [1262, 227], [1501, 221]];
const toolBounds = [[305, 276], [595, 269], [880, 267], [1162, 272], [1448, 274]];

const navigationWidth = 269;
const artworkWidth = 1752 - navigationWidth;

function area(x, y, width, height) {
  return { left: `${(x - navigationWidth) / artworkWidth * 100}%`, top: `${y / 898 * 100}%`, width: `${width / artworkWidth * 100}%`, height: `${height / 898 * 100}%` };
}

function PanelButton({ label, onClick, bounds }) {
  return <button type="button" className="reference-control" style={area(...bounds)} onClick={onClick}>
    <span className="reference-label">{label}</span>
  </button>;
}

export default function ReferenceHome({ accessAction, go, chooseTopic, challenge, setChallenge, onSearch, functions, loaded, busy, error }) {
  return <main className="reference-home">
    <section aria-label="Economía circular inteligente" style={{margin:'12px 16px',padding:'16px',border:'1px solid #a77b58',borderRadius:16,background:'linear-gradient(120deg,#34271d,#23321c)',color:'#f5eee6',display:'flex',flexWrap:'wrap',alignItems:'center',gap:14}}><Recycle size={32} color="#b9d89a"/><div style={{flex:'1 1 200px'}}><small style={{color:'#e7b38d'}}>ECONOMÍA CIRCULAR INTELIGENTE</small><h2 style={{margin:'4px 0',fontSize:22}}>NEXORA Circular</h2><p style={{margin:0}}>Recupera plástico, conecta con la industria y genera oportunidades.</p></div><button type="button" onClick={()=>go('NEXORA Circular')} style={{background:'#d5a17c',color:'#21170e',border:0,borderRadius:12,padding:'12px 18px',fontWeight:700,display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>Abrir Circular <ArrowRight size={18}/></button></section>
    <div className="reference-art">
      <img src="/nexora-panel-referencia.webp" alt="" width={1752} height={898} fetchPriority="high" />
      <h1 className="reference-label">NEXORA · Motor inteligente de oportunidades sostenibles</h1>
      <div className="reference-links">{accessAction}<button type="button" onClick={() => go('Acerca de')}>Cómo funciona</button></div>
      <form onSubmit={event => { event.preventDefault(); onSearch(); }}>
        <label className="reference-search" style={area(783, 195, 770, 50)}>
          <Search aria-hidden="true" />
          <input aria-label="Describe tu desafío empresarial" value={challenge} onChange={event => setChallenge(event.target.value)}
            placeholder="En una escuela sobran alimentos después del almuerzo. ¿Cómo podemos aprovecharlos?" maxLength={1500} required disabled={!loaded} />
        </label>
        <button className="reference-control reference-submit" style={area(1048, 251, 219, 46)} disabled={busy || !loaded}>
          <span className={busy ? 'reference-busy' : 'reference-label'}>{busy ? 'Analizando…' : 'Buscar ideas'}</span>
        </button>
      </form>
      <section aria-label="Explora por tema">{topics.map(([, title, prompt], index) =>
        <PanelButton key={title} label={title} bounds={[topicBounds[index][0], 357, topicBounds[index][1], 62]} onClick={() => chooseTopic(prompt)} />)}
      </section>
      <section aria-label="Oportunidades y ecosistemas">
        <PanelButton label="Explorar oportunidades" bounds={[304, 436, 686, 160]} onClick={() => go('Buscar')} />
        <PanelButton label="Abrir Mi ecosistema" bounds={[1009, 436, 713, 160]} onClick={() => go('Mi ecosistema')} />
      </section>
      <section aria-label="Herramientas para profundizar">{functions.map(([label, , description], index) =>
        <PanelButton key={label} label={`${label}. ${description}`} bounds={[toolBounds[index][0], 646, toolBounds[index][1], 105]} onClick={() => go(label)} />)}
      </section>
      <p className="reference-label">Impacto ambiental, beneficio económico e impacto social.</p>
    </div>
    {error && <p className="reference-error error" role="alert">{error}</p>}
  </main>;
}
