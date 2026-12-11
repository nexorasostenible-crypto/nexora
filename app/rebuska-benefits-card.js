import { QrCode } from 'lucide-react';

export const cardArtwork = '/rebuska/tarjeta-cartagena.webp';

export function BenefitsCard({ name, code, qr, sample = false, draft = false }) {
  return <div className="rb-benefits-card" aria-label={draft ? 'Vista previa REBUSKA Puntos' : sample ? 'Ejemplo de la tarjeta REBUSKA Puntos' : 'Tarjeta REBUSKA Puntos'}>
    <div className="rb-benefits-art">
      <img src={cardArtwork} alt="" width="1000" height="410" />
      <div><strong>REBUSKA <span>Puntos</span></strong><small>Tarjeta de beneficios</small></div>
    </div>
    <div className="rb-benefits-holder">
      <div><span>Reciclador</span><strong>{name}</strong><code>{code}</code></div>
      {qr ? <img src={qr} width="82" height="82" alt={'QR de la tarjeta ' + code} /> :
        <div className="rb-benefits-qr-example"><QrCode size={37} aria-hidden="true" /><small>{draft ? 'QR pendiente' : sample ? 'QR de ejemplo' : 'Preparando QR'}</small></div>}
    </div>
    <div className="rb-benefits-footer"><span>Lo que tienes vale.</span><span>Cartagena de Indias</span></div>
  </div>;
}

export default function PointsGuide() {
  return <section id="rebuska-puntos" className="rb-points-guide" aria-labelledby="rb-points-guide-title">
    <figure className="rb-points-preview">
      <BenefitsCard name="José Martínez" code="RB-XXXXXXXXXXXX" sample />
      <figcaption>Ejemplo ilustrativo de la tarjeta física.</figcaption>
    </figure>
    <div className="rb-points-guide-copy">
      <h2 id="rb-points-guide-title">Tu plástico recuperado también suma puntos</h2>
      <p>La tarjeta de REBUSKA Puntos identifica al reciclador en el centro de acopio. Para usarla basta presentarla en persona.</p>
      <ol>
        <li><strong>Solicita tu tarjeta en el punto de atención.</strong> El operador te registra con tu autorización y la imprime.</li>
        <li><strong>Acumula puntos al recuperar plástico.</strong> Los kilos verificados y las actividades elegibles suman puntos adicionales al pago por el material.</li>
        <li><strong>Consulta el saldo o canjea en persona.</strong> El operador escanea tu QR o escribe el código y revisa qué recompensas patrocinadas están disponibles.</li>
      </ol>
      <small>El QR contiene el código de la tarjeta. Puedes usarla sin celular, correo ni conexión propia.</small>
    </div>
  </section>;
}
