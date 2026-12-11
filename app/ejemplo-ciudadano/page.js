import { ArrowLeft, Plus } from 'lucide-react';
import CommunityExampleCards from '../rebuska-community-examples';
import '../rebuska-platform.css';

export const metadata = { title: 'Ejemplo ciudadano | REBUSKA' };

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
      <CommunityExampleCards />
    </main>
  </div>;
}
