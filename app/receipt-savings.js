'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Droplets, ScanLine, Zap } from 'lucide-react';
import SavingsPlanDetail from './savings-plan-detail';
import { largePdfLimit, readLargeReceiptPdf } from '../lib/large-receipt-pdf';
import { parseReceiptLayout } from '../lib/receipt-text.mjs';

const empty = { consumption: '', days: '', tariff: '', total: '' };
const fields = { consumption: 'Consumo del período', days: 'Días facturados', tariff: 'Tarifa variable por unidad (COP)', total: 'Total facturado (COP)' };
const format = new Intl.NumberFormat('es-CO', {maximumFractionDigits: 2});
const pesos = new Intl.NumberFormat('es-CO', {style:'currency', currency:'COP', maximumFractionDigits:0});
const actions = {
  luz: {
    Hogar: ['Durante una semana, apaga las luces de los cuartos vacíos. Empieza por la habitación donde más se quedan encendidas.', 'Elige un equipo que suelas dejar prendido sin usar y pon un recordatorio para apagarlo cuando termines.'],
    Emprendimiento: ['Durante una semana, anota qué equipos se quedan encendidos entre turnos y cuántos minutos podrías reducir de forma segura.', 'Si tu proceso requiere precalentar equipos, agrupa las tareas del mismo turno y registra cuántos precalentamientos ahorras.'],
    Organización: ['Revisa iluminación y climatización al cierre de la jornada.', 'Organiza horarios por zonas según la ocupación y asigna un responsable.'],
  },
  agua: {
    Hogar: ['Revisa grifos y sanitarios. Prioriza cualquier fuga visible.', 'Usa cargas completas al lavar ropa y registra cuántas haces por semana.'],
    Emprendimiento: ['Revisa fugas en los puntos de lavado y corrige las que encuentres.', 'Mide cuánta agua se usa en un servicio habitual y ajusta el proceso de limpieza sin afectar la higiene.'],
    Organización: ['Inspecciona sanitarios y grifos en baños de uso frecuente.', 'Registra la lectura al final de la jornada y antes de abrir para detectar consumos fuera de horario.'],
  },
};

async function readInBrowser(image, service, alternateImage, signal) {
  let worker;
  let expired = false;
  let timer;
  let cancel;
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
      cancel = () => { expired = true; reject(new Error('OCR stopped')); };
      timer = setTimeout(cancel, 16000);
      if (signal.aborted) cancel();
      else signal.addEventListener('abort', cancel, {once:true});
    });
    return await Promise.race([read(), timeout]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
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
  const [pdfSources, setPdfSources] = useState(null);
  const [fileName, setFileName] = useState('');
  const [fileProgress, setFileProgress] = useState('');
  const [captures, setCaptures] = useState({});
  const [cameraSide, setCameraSide] = useState('frente');
  const [pct, setPct] = useState(10);
  const camera = useRef(null);
  const receiptInput = useRef(null);
  const stream = useRef(null);
  const operation = useRef(0);
  const activeRead = useRef(null);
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
  useEffect(() => () => { operation.current++; activeRead.current?.abort(); stop(); }, []);
  useEffect(() => {
    if (phase === 'camera' && camera.current) camera.current.srcObject = stream.current;
  }, [phase]);

  const unit = service === 'luz' ? 'kWh' : 'm³';
  const [consumption, days] = [Number(bill.consumption), Number(bill.days)];
  const saved = consumption * pct / 100;
  const currentDaily = days > 0 ? consumption / days : 0;
  const previousDaily = previous ? previous.consumption / previous.days : 0;
  const dailyChange = currentDaily - previousDaily;
  const comparableTotal = previous && previous.total != null && previous.total !== '' && bill.total !== '';
  const billChange = comparableTotal ? Number(bill.total) - Number(previous.total) : 0;
  const usable = consumption >= 0 && bill.consumption !== '' && Number.isInteger(days) && days > 0;

  async function openCamera(side) {
    const id = ++operation.current;
    setError('');
    if (example) setBill(empty);
    setPdfSources(null);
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

  async function readCapture(image, canvas, side, baseBill = bill) {
    if (!image || !canvas) return;
    const id = ++operation.current;
    activeRead.current?.abort();
    const controller = new AbortController();
    activeRead.current = controller;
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
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(24000)]),
      });
      if (response.ok) remote = await response.json();
    } catch {
      // The browser can process the same capture if the remote service fails.
    }
    if (id !== operation.current) return;

    let local;
    const missing = key => remote?.[key] == null && baseBill[key] === '';
    if (missing('consumption') || missing('days') || (side === 'reverso' && missing('tariff') && !remote)) {
      setReadingLocally(true);
      try {
        local = await readInBrowser(image, service, alternateImage, controller.signal);
      } catch {
        if (id !== operation.current) return;
        if (!remote) setError('El lector no está disponible en este momento. Puedes volver a intentar o ingresar los datos a mano.');
      }
    }
    if (id !== operation.current) return;

    const values = Object.fromEntries(Object.keys(empty).map(key => [key, remote?.[key] ?? local?.[key] ?? '']));
    const keys = Object.keys(empty);
    const merged = Object.fromEntries(keys.map(key => [key, baseBill[key] === '' ? values[key] : baseBill[key]]));
    const conflicts = keys.filter(key => values[key] !== '' && baseBill[key] !== '' && Number(values[key]) !== Number(baseBill[key]));
    setBill(merged);
    if (conflicts.length) {
      setError('Encontré cifras distintas en ' + conflicts.map(key => fields[key]).join(', ') + '. Conservé los valores que ya estaban en el formulario. Revisa ambos lados y corrige los campos si hace falta.');
    } else if ((remote || local) && (merged.consumption === '' || merged.days === '')) {
      setError(Object.values(values).some(value => value !== '')
        ? 'Revisa los datos leídos. Puedes escanear el otro lado o completar los campos vacíos.'
        : 'El lector no pudo extraer cifras de esta foto. Puedes revisar la captura o completar los datos del recibo.');
    }
    activeRead.current = null;
    setPhase('review');
  }

  async function openReceiptPhoto(file) {
    const id = ++operation.current;
    setError('');
    setPhase('preparing');
    const url = URL.createObjectURL(file);
    try {
      const photo = new Image();
      photo.src = url;
      await photo.decode();
      if (id !== operation.current) return;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 2200 / Math.max(photo.naturalWidth, photo.naturalHeight));
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
      canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height);
      const highQuality = canvas.toDataURL('image/jpeg', .94);
      const image = highQuality.length <= 3200000 ? highQuality : canvas.toDataURL('image/jpeg', .82);
      const side = captures.frente ? 'reverso' : 'frente';
      setCaptures(current => ({...current, [side]: {image, canvas}}));
      setPdfSources(null);
      setExample(false);
      await readCapture(image, canvas, side, example ? empty : bill);
    } catch {
      if (id !== operation.current) return;
      setError('No pudimos abrir la foto. Selecciona una imagen JPG, PNG o WebP que puedas abrir en tu dispositivo.');
      setPhase('review');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function openDigitalReceipt(file) {
    if (!file) return;
    setFileName(file.name);
    setFileProgress('');
    setPdfSources(null);
    if (/\.(?:jpe?g|png|webp)$/i.test(file.name) || /^image\/(?:jpeg|png|webp)$/.test(file.type)) {
      await openReceiptPhoto(file);
      return;
    }
    const isWord = /\.docx$/i.test(file.name) || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (!isWord && !/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setError('Elige una foto JPG, PNG o WebP, un PDF o un documento Word (.docx).');
      return;
    }
    const limit = isWord ? 3_500_000 : largePdfLimit;
    if (file.size > limit) {
      setError(isWord ? 'El Word supera 3,5 MB. Puedes guardarlo como PDF y seleccionar ese archivo.' : 'El PDF supera 30 MB. Selecciona la factura de un solo período.');
      setPhase('review');
      return;
    }
    const id = ++operation.current;
    stop();
    activeRead.current?.abort();
    const controller = new AbortController();
    activeRead.current = controller;
    setError('');
    setPhase('pdf');
    try {
      let result;
      if (!isWord && file.size > 3_500_000) {
        result = await readLargeReceiptPdf(file, service, controller.signal, progress => {
          if (id === operation.current) setFileProgress(progress);
        });
      } else {
        const response = await fetch('/api/recibos?service=' + service, {
        method: 'POST',
        headers: {'Content-Type': isWord ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf'},
        body: file,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(47000)]),
      });
        result = await response.json().catch(() => null);
        if (!response.ok || !result?.values) throw new Error(result?.error || 'No se pudo leer el archivo en este momento.');
      }
      if (id !== operation.current) return;
      setBill(Object.fromEntries(Object.keys(empty).map(key => [key, result.values[key] ?? ''])));
      setPdfSources(result.sources);
      setCaptures({});
      setExample(false);
      if (result.values.consumption == null || result.values.days == null) {
        setError('Lectura parcial. El archivo se abrió, pero quedaron pendientes el consumo o los días del período. Puedes volver a leer este mismo archivo.');
      }
    } catch (error) {
      if (id !== operation.current) return;
      setError(error.name === 'TimeoutError' ? 'La lectura del archivo tardó demasiado. Intenta con el duplicado de un solo período.' : error.message);
    }
    if (id !== operation.current) return;
    activeRead.current = null;
    setPhase('review');
  }

  function stopReading() {
    operation.current++;
    activeRead.current?.abort();
    activeRead.current = null;
    stop();
    setError('');
    setPhase('review');
  }

  function reset() {
    operation.current++;
    activeRead.current?.abort();
    activeRead.current = null;
    stop();
    setBill(empty);
    setPdfSources(null);
    setCaptures({});
    setExample(false);
    setFileName('');
    setFileProgress('');
    if (receiptInput.current) receiptInput.current.value = '';
    setError('');
    setPhase('start');
  }

  function saveComparison() {
    const reference = {service, profile, consumption, days, total:bill.total, tariff:bill.tariff, target:consumption - saved};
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
.receipt-saved {padding:14px 16px;margin:16px 0;border:1px solid var(--line);border-radius:12px;background:#222e20}
.receipt-saved h2 {margin:0 0 6px}
.receipt-saved summary {cursor:pointer;font-weight:650}
.receipt-saved .secondary {margin-top:8px}
.receipt-options,.receipt-metrics {display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}
.receipt-label {display:grid;gap:5px;margin:12px 0;font-weight:600}
.receipt-label input,.receipt-label select {width:100%;box-sizing:border-box;padding:10px;border:1px solid #876753;border-radius:9px;background:#1a1715;color:var(--ivory)}
.receipt-camera {position:relative;display:grid;justify-items:center;text-align:center;gap:12px;padding:25px 12px;border:1px dashed #788660;border-radius:16px;background:#222e20;color:#f5efe6}
.receipt-upload {border:1px solid var(--line);border-radius:16px;padding:16px}
.receipt-upload h2 {margin-top:0}
.receipt-capture {margin-top:12px}
.receipt-capture summary {cursor:pointer}
.receipt-capture img {display:block;width:100%;max-height:360px;object-fit:contain;margin-top:8px;border-radius:10px}
.receipt-camera video {width:100%;max-height:420px;object-fit:contain;background:#173735;border-radius:10px}
.receipt-form {border-top:1px solid var(--line);padding-top:14px}
.receipt-plan .receipt-kicker {font-size:.78rem;font-weight:700;letter-spacing:.085em;color:#bfcc9a}
.receipt-metrics div {flex:1 1 130px;padding:14px;border-radius:12px;background:#222e20;color:#f5efe6}
.receipt-metrics strong,.receipt-plan > small {display:block;margin-top:7px}
.receipt-plan li+li {margin-top:10px}
.receipt-detail details {margin:16px 0;padding:12px;border:1px solid var(--line);border-radius:12px}
.receipt-detail summary {cursor:pointer;font-weight:650}
.receipt-detail fieldset {min-width:0;border:1px solid var(--line);border-radius:8px;margin:12px 0;padding:10px}
.receipt-input-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,95px),1fr));gap:8px}
.receipt-checkpoints {width:100%;border-collapse:collapse}
.receipt-checkpoints th,.receipt-checkpoints td {padding:7px;text-align:left;border-bottom:1px solid var(--line)}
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
      {previous && <section className="receipt-saved" aria-label="Mi factura guardada">
        <h2>Mi factura guardada</h2>
        <p>Consumiste <strong>{format.format(previous.consumption)} {unit}</strong> en {previous.days} días.
          {previous.total != null && previous.total !== '' && <> El total fue <strong>{pesos.format(Number(previous.total))}</strong>.</>}
        </p>
        <details>
          <summary>Ver lectura y meta guardadas</summary>
          {previous.tariff != null && previous.tariff !== '' && <p>Precio por {unit} usado para el plan <strong>{format.format(Number(previous.tariff))} COP</strong>.</p>}
          {Number.isFinite(previous.target) && <p>Tu meta era usar <strong>{format.format(previous.target)} {unit}</strong> o menos en {previous.days} días.</p>}
          <p>Sube tu próximo recibo debajo de este resumen para compararlos. Esta factura está guardada en este navegador.</p>
          <button className="secondary" onClick={() => {
            if (window.confirm('¿Quieres quitar de este navegador el recibo guardado para comparar?')) clearComparison();
          }}>Quitar recibo guardado</button>
        </details>
      </section>}
      <section className="receipt-upload" aria-label="Subir factura">
        <h2>Subir factura</h2>
        <p>Añade una foto, un PDF o un archivo Word (.docx). Puedes añadir otra foto del mismo recibo para completar los datos.</p>
        <label className="receipt-label">{['pdf','preparing','reading'].includes(phase) ? 'Procesando la factura…' : 'Seleccionar archivo de la factura'}
          <input ref={receiptInput} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.docx"
            disabled={['opening','camera','reading','pdf','preparing'].includes(phase)}
            onChange={event => openDigitalReceipt(event.target.files?.[0])} />
        </label>
        {fileName && <p role="status" style={{overflowWrap:'anywhere'}}>
          {['pdf','preparing','reading'].includes(phase) ? (fileProgress ? fileProgress + ' · ' : 'Leyendo ') : pdfSources ? (usable ? 'Lectura lista para revisar · ' : 'Lectura parcial · ') : 'Archivo seleccionado · '}{fileName}
        </p>}
        {['pdf','preparing','reading'].includes(phase) && <button className="secondary" onClick={stopReading}>Detener lectura</button>}
        {/\.(pdf|docx)$/i.test(fileName) && phase === 'review' && (!pdfSources || !usable) && <button className="secondary"
          onClick={() => openDigitalReceipt(receiptInput.current?.files?.[0])}>Volver a leer este archivo</button>}
        {pdfSources && <ul>{Object.entries(pdfSources).map(([key, source]) => <li key={key}>
          {fields[key]} · {source.page ? 'página ' + source.page + ' (' + source.method + ')' : source.method}
        </li>)}</ul>}
      </section>
      <details className="receipt-capture" open={phase === 'camera' || phase === 'opening' ? true : undefined}>
        <summary>Usar la cámara</summary>
      <div className="receipt-camera">
        {phase === 'camera' ? <>
          <video ref={camera} muted playsInline autoPlay aria-label="Vista de la cámara" />
          <p>{cameraSide === 'reverso' ? 'Dale la vuelta al mismo recibo y enfoca los datos que faltan.' : 'Enfoca el frente del recibo y comprueba que se vean las cifras.'}</p>
          <button className="primary" onClick={scan}><ScanLine size={19}/> Capturar y leer recibo</button>
          <button className="secondary" onClick={() => { operation.current++; stop(); setPhase(Object.keys(captures).length ? 'review' : 'start'); }}>Cerrar cámara</button>
        </> : <>
          <ScanLine size={42} aria-hidden="true"/>
          <strong>{phase === 'reading' ? (readingLocally ? 'Leyendo el texto en este navegador…' : 'Leyendo el recibo…') : 'Escanea con tu cámara'}</strong>
          <small>{phase === 'reading' ? 'Si tienes datos del recibo, puedes continuar mientras conservas las fotos y las cifras ya leídas.' : 'Usa la cámara del celular o del computador. La captura se procesa para extraer los datos.'}</small>
          {phase === 'reading' && <button className="secondary" onClick={stopReading}>Detener lectura y revisar datos</button>}
          <button className="primary" disabled={['opening','reading','pdf','preparing'].includes(phase)} onClick={() => openCamera('frente')}>
            <Camera size={18}/> {phase === 'opening' ? 'Abriendo cámara…' : (captures.frente ? 'Volver a escanear el frente' : 'Escanear el frente')}
          </button>
          <button className="secondary" disabled={['opening','reading','pdf','preparing'].includes(phase)} onClick={() => openCamera('reverso')}>
            <Camera size={18}/> {captures.reverso ? 'Volver a escanear el reverso' : 'Escanear el reverso'}
          </button>
        </>}
      </div>
      </details>
      {Object.entries(captures).map(([side, {image, canvas}]) => <details className="receipt-capture" key={side}>
        <summary>Ver foto del {side}</summary>
        <img alt={'Captura del ' + side + ' del recibo'} src={image} />
        <button className="secondary" disabled={['opening','camera','reading','pdf','preparing'].includes(phase)} onClick={() => readCapture(image, canvas, side)}>
          Volver a leer el {side}
        </button>
      </details>)}
      <div className="receipt-options">
        <button className="secondary" onClick={stopReading}>Escribir datos a mano</button>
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
      {phase !== 'plan' ? <p>{previous ? 'Sube el siguiente recibo y pulsa «Comparar recibos». Puedes consultar la lectura anterior en «Mi factura guardada».' : 'Sube un recibo o prueba el ejemplo para ver cuánto puedes ahorrar y por dónde empezar.'}</p> : previous ? <>
        <h3>{Math.abs(dailyChange) < .005 ? 'Tu consumo diario se mantuvo parecido' : dailyChange < 0 ? 'Usaste menos cada día' : 'Usaste más cada día'}</h3>
        <p>Pasaste de <strong>{format.format(previousDaily)} a {format.format(currentDaily)} {unit} por día</strong>. Así puedes comparar aunque los recibos tengan distinta cantidad de días.</p>
        {comparableTotal && <p>{billChange === 0 ? 'El total de ambos recibos fue igual.' : <>La factura llegó <strong>{pesos.format(Math.abs(billChange))} {billChange < 0 ? 'más barata' : 'más cara'}</strong>.</>}</p>}
      </> : <>
        {example && <p>Datos de ejemplo</p>}
        <p>En este recibo usaste <strong>{format.format(consumption)} {unit}</strong> en {days} días. Para bajar un {pct} %, intenta usar <strong>{format.format(saved)} {unit} menos</strong> en un período igual de largo.</p>
        <div className="receipt-metrics">
          <div><small>Tu meta para {days} días</small><strong>{format.format(consumption - saved)} {unit}</strong></div>
          {bill.tariff !== '' && <div><small>Posible ahorro en el cargo por consumo</small><strong>{pesos.format(saved * Number(bill.tariff))}</strong></div>}
        </div>
        {service === 'luz' && <p>Los kWh son la unidad que usa tu recibo para indicar cuánta electricidad consumiste.</p>}
        <SavingsPlanDetail service={service} profile={profile} consumption={consumption} days={days}
          target={consumption - saved} tariff={bill.tariff} suggestions={actions[service][profile]} />
        {!example && <button className="secondary" onClick={saveComparison}>Guardar en Mi factura guardada</button>}
        {!example && <small>Podrás volver a ver las cifras y la meta guardadas en este navegador.</small>}
      </>}
    </section>
  </div>;
}
