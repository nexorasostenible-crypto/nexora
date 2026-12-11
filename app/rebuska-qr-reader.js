'use client';

import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, ImageUp } from 'lucide-react';

function decode(source, width, height, canvas) {
  const scale = Math.min(1, 1200 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(pixels.data, pixels.width, pixels.height)?.data?.trim();
}

export default function CardQRReader({ onRead }) {
  const video = useRef(null);
  const stream = useRef(null);
  const timer = useRef(0);
  const generation = useRef(0);
  const [mode, setMode] = useState('idle');
  const [message, setMessage] = useState('');

  function release() {
    generation.current += 1;
    window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  }

  useEffect(() => () => {
    generation.current += 1;
    window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
  }, []);

  function accept(result) {
    if (!/^RB-[A-F\d]{12}$/i.test(result ?? '')) {
      setMessage(result ? 'Ese QR no corresponde a una tarjeta REBUSKA.' : 'No encontré un QR legible. Intenta con una imagen más clara.');
      return false;
    }
    setMessage('');
    onRead(result.toUpperCase());
    return true;
  }

  async function start() {
    release();
    const request = generation.current;
    setMessage('');
    setMode('starting');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('Cámara no disponible.');
      const source = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (request !== generation.current) { source.getTracks().forEach(track => track.stop()); return; }
      stream.current = source;
      video.current.srcObject = source;
      await video.current.play();
      if (request !== generation.current) return;
      setMode('camera');
      const canvas = document.createElement('canvas');
      function scan() {
        if (request !== generation.current) return;
        const player = video.current;
        const result = player?.videoWidth && decode(player, player.videoWidth, player.videoHeight, canvas);
        if (result && accept(result)) {
          release();
          setMode('idle');
          return;
        }
        timer.current = window.setTimeout(scan, 220);
      }
      scan();
    } catch {
      if (request !== generation.current) return;
      release();
      setMode('idle');
      setMessage('No se pudo abrir la cámara. Revisa el permiso, carga una foto del QR o escribe el código.');
    }
  }

  async function readPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    release();
    setMode('idle');
    setMessage('');
    const request = generation.current;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8000000) {
      setMessage('Elige una foto JPG, PNG o WebP de hasta 8 MB.');
      return;
    }
    try {
      const picture = await createImageBitmap(file);
      try {
        if (request === generation.current) accept(decode(picture, picture.width, picture.height, document.createElement('canvas')));
      } finally { picture.close(); }
    } catch {
      if (request === generation.current) setMessage('No se pudo leer la foto. Prueba con otra imagen.');
    }
  }

  return <div className="rb-qr-reader">
    <div className="rb-actions">
      {mode === 'idle' ? <button type="button" className="rb-secondary" onClick={start}><Camera size={18} aria-hidden="true" /> Escanear con cámara</button> :
        <button type="button" className="rb-secondary" onClick={() => { release(); setMode('idle'); }}>Cerrar cámara</button>}
      <label className="rb-secondary rb-qr-upload"><ImageUp size={18} aria-hidden="true" /> Cargar foto del QR
        <input type="file" aria-label="Cargar foto del QR" accept="image/jpeg,image/png,image/webp" onChange={readPhoto} />
      </label>
    </div>
    {mode !== 'idle' && <video ref={video} className="rb-qr-video" playsInline muted aria-label="Cámara para leer la tarjeta" />}
    {mode === 'starting' && <p role="status">Abriendo la cámara…</p>}
    {mode === 'camera' && <p role="status">Coloca el QR de la tarjeta frente a la cámara.</p>}
    {message && <p role="status">{message}</p>}
  </div>;
}
