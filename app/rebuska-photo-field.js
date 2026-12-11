'use client';

import { useState } from 'react';

export default function PhotoField({ onPhoto, description = 'Foto del plástico', required = false, onPending, allowCapture = false, maxEncodedLength = 260000 }) {
  const [image, setImage] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function load(event) {
    const input = event.target;
    const file = input.files?.[0];
    setError('');
    setImage('');
    onPhoto('');
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8000000) {
      input.value = '';
      setError('Selecciona una imagen JPG, PNG o WebP de hasta 8 MB.');
      return;
    }
    onPending?.(true);
    setPending(true);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let result = canvas.toDataURL('image/jpeg', 0.72);
      if (result.length > maxEncodedLength) result = canvas.toDataURL('image/jpeg', 0.5);
      if (result.length > maxEncodedLength) throw Error('La fotografía todavía es demasiado grande.');
      setImage(result);
      setError('');
      onPhoto(result);
    } catch (failure) {
      input.value = '';
      setError(failure.message || 'La fotografía no pudo procesarse.');
    } finally {
      setPending(false);
      onPending?.(false);
    }
  }
  return <div className="rb-photo-field">
    {allowCapture && <label>Tomar foto<input type="file" accept="image/*" capture="environment" disabled={pending} onChange={load} /></label>}
    <label>{description}<input type="file" accept="image/jpeg,image/png,image/webp" required={required} disabled={pending} onChange={load} /></label>
    {image && <img src={image} alt="Vista previa del plástico" />}
    {error && <p role="alert">{error}</p>}
  </div>;
}

