'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Droplets, ScanLine, Zap } from 'lucide-react';
import { parseReceiptLayout } from '../lib/receipt-text.mjs';

const empty = { consumption: '', days: '', tariff: '', total: '' };
const fields = { consumption: 'Consumo del período', days: 'Días facturados', tariff: 'Tarifa variable por unidad (COP)', total: 'Total facturado (COP)' };
const format = new Intl.NumberFormat('es-CO', {maximumFractionDigits: 2});
const pesos = new Intl.NumberFormat('es-CO', {style:'currency', currency:'COP', maximumFractionDigits:0});
const actions = {
  luz: {
    Hogar: ['Identifica qué equipos quedan encendidos sin uso y apágalos cuando termines.', 'Si usas aire acondicionado, reduce el tiempo de uso en los espacios desocupados.'],
    Emprendimiento: ['Revisa qué equipos consumen entre turnos y programa su apagado cuando sea viable.', 'Agrupa tareas que requieren precalentar equipos y compara el consumo semanal.'],
    Organización: ['Revisa iluminación y climatización al cierre de la jornada.', 'Organiza horarios por zonas según la ocupación y asigna un responsable.'],
  },
  agua: {
    Hogar: ['Revisa grifos y sanitarios. Prioriza cualquier fuga visible.', 'Usa cargas completas al lavar ropa y registra cuántas haces por semana.'],
    Emprendimiento: ['Revisa fugas en los puntos de lavado y corrige las que encuentres.', 'Mide cuánta agua se usa en un servicio habitual y ajusta el proceso de limpieza sin afectar la higiene.'],
    Organización: ['Inspecciona sanitarios y grifos en baños de uso frecuente.', 'Registra la lectura al final de la jornada y antes de abrir para detectar consumos fuera de horario.'],
  },
};

async function readInBrowser(image, service, alternateImage) {
  let worker;
  let expired = false;
  let timer;
  try {
    const read = async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      if (expired) return null;
      worker = await createWorker('spa');
      if (expired) {
        await worker.terminate();
        return null;
      }
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
      const { data } = await worker.recognize(image, {}, { text:true, tsv:true });
      const first = parseReceiptLayout(data.text, data.tsv, service);
      if (first.consumption != null && first.days != null && first.total != null) return first;
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      const alternate = await worker.recognize(alternateImage());
      const second = parseReceiptLayout(alternate.data.text, null, service);
      return Object.fromEntries(Object.keys(first).map(key => [key, first[key] ?? second[key]]));
    };
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => { expired = true; reject(new Error('OCR timeout')); }, 45000);
    });
    return await Promise.race([read(), timeout]);
  } finally {
    clearTimeout(timer);
    if (worker) await worker.terminate();
  }
}

export default function ReceiptSavings({ storageScope }) {
  const [service, setService] = useState('luz');
  const [profile, setProfile] = useState('Hogar');
  const [bill, setBill] = useState(empty);
  const [previous, setPrevious] = useState(null);
  const [example, setExample] = useState(false);
  const [phase, setPhase] = useState('start');
  const [error, setError] = useState('');
  const [readingLocally, setReadingLocally] = useState(false);
  const [captures, setCaptures] = useState({});
  const [cameraSide, setCameraSide] = useState('frente');
  const [pct, setPct] = useState(10);
  const camera = useRef(null);
  const stream = useRef(null);
  const operation = useRef(0);
  const stop = () => { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; };
  const storageKey = 'nexora-recibo-base:' + (storageScope || 'personal');
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && actions[saved.service]?.[saved.profile] && saved.days > 0) {
        setService(saved.service);
        setProfile(saved.profile);
        setPrevious(saved);
      }
    } catch {
      // The current scan is still available when browser storage is restricted.
    }
  }, [storageKey]);
  useEffect(() => () => { operation.current++; stop(); }, []);
  useEffect(() => {
    if (phase === 'camera' && camera.current) camera.current.srcObject = stream.current;
  }, [phase]);

  const unit = service === 'luz' ? 'kWh' : 'm³';
  const [consumption, days] = [Number(bill.consumption), Number(bill.days)];
  const saved = consumption * pct / 100;
  const usable = consumption >= 0 && bill.consumption !== '' && Number.isInteger(days) && days > 0;

  async function openCamera(side) {
    const id = ++operation.current;
    setError('');
    if (example) setBill(empty);
    setExample(false);
    setCameraSide(side);
    setPhase('opening');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
      if (id !== operation.current) { media.getTracks().forEach(track => track.stop()); return; }
      stream.current = media;
      setPhase('camera');
    } catch {
      if (id !== operation.current) return;
      setError('No se pudo abrir la cámara. Revisa el permiso en tu navegador o ingresa los datos a mano.');
      setPhase('review');
    }
  }

  async function scan() {
    const video = camera.current;
    if (!video?.videoWidth) { setError('Espera a que aparezca la imagen de la cámara.'); return; }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2000 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', .88);
    setCaptures(current => ({...current, [cameraSide]: { image, canvas }}));
    await readCapture(image, canvas, cameraSide);
  }

  async function readCapture(image, canvas, side) {
    if (!image || !canvas) return;
    const id = ++operation.current;
    const alternateImage = () => {
      const adjusted = document.createElement('canvas');
      adjusted.width = canvas.width;
      adjusted.height = canvas.height;
      const context = adjusted.getContext('2d');
      context.filter = 'grayscale(1) contrast(1.5)';
      context.drawImage(canvas, 0, 0);
      return adjusted.toDataURL('image/jpeg', .9);
    };
    stop();
    setError('');
    setReadingLocally(false);
    setPhase('reading');

    let remote;
    try {
      const response = await fetch('/api/recibos', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ image, service, side }),
        signal: AbortSignal.timeout(36000),
      });
      if (response.ok) remote = await response.json();
    } catch {
      // The browser can process the same capture if the remote service fails.
    }
    if (id !== operation.current) return;

    let local;
    if (remote?.consumption == null || remote?.days == null || remote?.total == null) {
      setReadingLocally(true);
      try {
        local = await readInBrowser(image, service, alternateImage);
      } catch {
        if (id !== operation.current) return;
        if (!remote) setError('El lector no está disponible en este momento. Puedes volver a intentar o ingresar los datos a mano.');
      }
    }
    if (id !== operation.current) return;

    const values = Object.fromEntries(Object.keys(empty).map(key => [key, remote?.[key] ?? local?.[key] ?? '']));
    const keys = Object.keys(empty);
    const merged = Object.fromEntries(keys.map(key => [key, bill[key] === '' ? values[key] : bill[key]]));
    const conflicts = keys.filter(key => values[key] !== '' && bill[key] !== '' && Number(values[key]) !== Number(bill[key]));
    setBill(merged);
    if (conflicts.length) {
      setError('Encontré cifras distintas en ' + conflicts.map(key => fields[key]).join(', ') + '. Conservé los valores que ya estaban en el formulario. Revisa ambos lados y corrige los campos si hace falta.');
    } else if ((remote || local) && (merged.consumption === '' || merged.days === '')) {
      setError(Object.values(values).some(value => value !== '')
        ? 'Revisa los datos leídos. Puedes escanear el otro lado o completar los campos vacíos.'
        : 'El lector no pudo extraer cifras de esta foto. Puedes revisar la captura o completar los datos del recibo.');
    }
    setPhase('review');
  }

  function reset() {
    operation.current++;
    stop();
    setBill(empty);
    setCaptures({});
    setExample(false);
    setError('');
    setPhase('start');
  }

  function saveComparison() {
    const reference = {service, profile, consumption, days, total:bill.total};
    setPrevious(reference);
    reset();
    try {
      localStorage.setItem(storageKey, JSON.stringify(reference));
    } catch {
      setError('Este navegador no pudo guardar la referencia para otra visita.');
    }
  }

  function clearComparison() {
    setPrevious(null);
    reset();
    try {
      localStorage.removeItem(storageKey);
    } catch {
      setError('Este navegador no pudo borrar la referencia guardada.');
    }
  }

  return <div className="receipt-layout"><style>{`
.receipt-layout {display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:20px;align-items:start}
.receipt-layout .panel {margin:0;min-width:0;padding:clamp(16px,3vw,28px)}
.receipt-intro {margin-top:0}
.receipt-options,.receipt-metrics {display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}
.receipt-label {display:grid;gap:5px;margin:12px 0;font-weight:600}
.receipt-label input,.receipt-label select {width:100%;box-sizing:border-box;padding:10px;border:1px solid #876753;border-radius:9px;background:#1a1715;color:var(--ivory)}
.receipt-camera {position:relative;display:grid;justify-items:center;text-align:center;gap:12px;padding:25px 12px;border:1px dashed #788660;border-radius:16px;background:#222e20;color:#f5efe6}
.receipt-capture {margin-top:12px}
.receipt-capture summary {cursor:pointer}
.receipt-capture img {display:block;width:100%;max-height:360px;object-fit:contain;margin-top:8px;border-radius:10px}
.receipt-camera video {width:100%;max-height:420px;object-fit:contain;background:#173735;border-radius:10px}
.receipt-form {border-top:1px solid var(--line);padding-top:14px}
.receipt-plan .receipt-kicker {font-size:.78rem;font-weight:700;letter-spacing:.085em;color:#bfcc9a}
.receipt-metrics div {flex:1 1 130px;padding:14px;border-radius:12px;background:#222e20;color:#f5efe6}
.receipt-metrics strong,.receipt-plan > small {display:block;margin-top:7px}
.receipt-plan li+li {margin-top:10px}
@media(max-width:800px){.receipt-layout{grid-template-columns:1fr}}
`}</style>
    <section className="panel receipt-panel">
      <p className="receipt-intro">Lee tu recibo con la cámara y prepara un plan para reducir el consumo del próximo período.</p>
      <div className="receipt-options" aria-label="Servicio">
        {[['luz', 'Energía eléctrica', Zap], ['agua', 'Agua', Droplets]].map(([key, label, Icon]) =>
          <button className={service === key ? 'primary' : 'secondary'} aria-pressed={service === key} disabled={previous !== null} key={key} onClick={() => {
            if (service !== key) { reset(); setService(key); }
          }}><Icon size={18} /> {label}</button>)}
      </div>
      <label className="receipt-label">¿Dónde quieres ahorrar?
        <select value={profile} disabled={previous !== null} onChange={event => setProfile(event.target.value)}>
          {Object.keys(actions.luz).map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <div className="receipt-camera">
        {phase === 'camera' ? <>
          <video ref={camera} muted playsInline autoPlay aria-label="Vista de la cámara" />
          <p>{cameraSide === 'reverso' ? 'Dale la vuelta al mismo recibo y enfoca los datos que faltan.' : 'Enfoca el frente del recibo y comprueba que se vean las cifras.'}</p>
          <button className="primary" onClick={scan}><ScanLine size={19}/> Capturar y leer recibo</button>
          <button className="secondary" onClick={() => { operation.current++; stop(); setPhase(Object.keys(captures).length ? 'review' : 'start'); }}>Cerrar cámara</button>
        </> : <>
          <ScanLine size={42} aria-hidden="true"/>
          <strong>{phase === 'reading' ? (readingLocally ? 'Leyendo el texto en este navegador…' : 'Leyendo el recibo…') : 'Escanea con tu cámara'}</strong>
          <small>Usa la cámara del celular o del computador. La captura se procesa para extraer los datos.</small>
          <button className="primary" disabled={['opening','reading'].includes(phase)} onClick={() => openCamera('frente')}>
            <Camera size={18}/> {phase === 'opening' ? 'Abriendo cámara…' : (captures.frente ? 'Volver a escanear el frente' : 'Escanear el frente')}
          </button>
          <button className="secondary" disabled={['opening','reading'].includes(phase)} onClick={() => openCamera('reverso')}>
            <Camera size={18}/> {captures.reverso ? 'Volver a escanear el reverso' : 'Escanear el reverso'}
          </button>
        </>}
      </div>
      {Object.entries(captures).map(([side, {image, canvas}]) => <details className="receipt-capture" key={side}>
        <summary>Ver foto del {side}</summary>
        <img alt={'Captura del ' + side + ' del recibo'} src={image} />
        <button className="secondary" disabled={['opening','camera','reading'].includes(phase)} onClick={() => readCapture(image, canvas, side)}>
          Volver a leer el {side}
        </button>
      </details>)}
      <div className="receipt-options">
        <button className="secondary" onClick={() => { operation.current++; stop(); setError(''); setPhase('review'); }}>Escribir datos a mano</button>
        {!previous && <button className="secondary" onClick={() => {
          reset();
          setExample(true);
          setBill(service === 'luz' ? {consumption:240, days:30, tariff:850, total:235000} : {consumption:20, days:30, tariff:4600, total:128000});
          setPhase('review');
        }}>Probar con un ejemplo</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {(phase === 'review' || phase === 'plan') && <form className="receipt-form" onSubmit={event => { event.preventDefault(); if (usable) setPhase('plan'); }}>
        <h2>{example ? 'Recibo de ejemplo' : 'Confirma los datos del recibo'}</h2>
        {Object.entries(fields).map(([key, label]) => <label key={key} className="receipt-label">{label}{key === 'consumption' && ' (' + unit + ')'}
          <input type="number" value={bill[key]} min={key === 'days' ? 1 : 0} max={key === 'days' ? 366 : undefined}
            step={key === 'days' ? 1 : 'any'} required={key === 'days' || key === 'consumption'}
            onChange={event => { setBill({...bill, [key]:event.target.value}); setPhase('review'); }} />
        </label>)}
        {!previous && <label className="receipt-label">Reducción que quieres intentar
          <select value={pct} onChange={event => setPct(Number(event.target.value))}>
            {[5,10,15,20].map(value => <option key={value} value={value}>{value} %</option>)}
          </select>
        </label>}
        <button className="primary" type="submit">{previous ? 'Comparar recibos' : 'Ver mi plan de ahorro'}</button>
      </form>}
    </section>
    <section className="panel receipt-plan" aria-live="polite">
      <span className="receipt-kicker">CONSUMO Y AHORRO</span>
      <h2>{previous ? 'Comparación de recibos' : 'Mi plan de ahorro'}</h2>
      {phase !== 'plan' ? <><p>{previous ? 'Escanea el siguiente recibo y confirma sus datos.' : 'Escanea un recibo o prueba el ejemplo para ver tu meta y las acciones de ahorro.'}</p>
        {previous && <button className="secondary" onClick={clearComparison}>Empezar otro análisis</button>}</> : previous ? <>
        <p>Consumo diario anterior <strong>{format.format(previous.consumption / previous.days)} {unit}/día</strong></p>
        <p>Consumo diario actual <strong>{format.format(consumption / days)} {unit}/día</strong></p>
        <p>Cambio diario <strong>{format.format(consumption / days - previous.consumption / previous.days)} {unit}/día</strong></p>
        {previous.total !== '' && bill.total !== '' && <p>Cambio en el total facturado <strong>{pesos.format(Number(bill.total) - Number(previous.total))}</strong></p>}
        <button className="secondary" onClick={clearComparison}>Empezar otro análisis</button>
      </> : <>
        {example && <p>Datos de ejemplo</p>}
        <div className="receipt-metrics">
          <div><small>Meta para {days} días</small><strong>{format.format(consumption - saved)} {unit}</strong></div>
          <div><small>Ahorro variable estimado</small><strong>{bill.tariff !== '' ? pesos.format(saved * Number(bill.tariff)) : 'Ingresa la tarifa'}</strong></div>
        </div>
        <p>Tu promedio fue de {format.format(consumption / days)} {unit}/día. El valor estimado usa la tarifa variable indicada.</p>
        <ol>{[...actions[service][profile], 'Registra el medidor una vez por semana y compara tu consumo diario con la meta.'].map(action => <li key={action}>{action}</li>)}</ol>
        {!example && <button className="secondary" onClick={saveComparison}>Guardar como referencia</button>}
        {!example && <small>Los datos de referencia se guardan en este navegador.</small>}
      </>}
    </section>
  </div>;
}
