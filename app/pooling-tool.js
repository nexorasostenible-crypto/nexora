'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { calculatePooling } from '../lib/pooling.mjs';

const format = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const initialRows = [{ id: 'first', name: '', kilos: '' }, { id: 'second', name: '', kilos: '' }];
const example = {
  minimum: '250', rows: [
    { id: 'hotel', name: 'Hotel', kilos: '80' },
    { id: 'school', name: 'Colegio', kilos: '70' },
    { id: 'restaurant', name: 'Restaurante', kilos: '50' },
  ],
};

export default function PoolingTool({ draft, onChange, onSave, saved }) {
  const [notice, setNotice] = useState('');
  const [showMessage, setShowMessage] = useState(false);
  const data = draft || saved || { minimum: '', rows: initialRows };
  const result = calculatePooling(data.rows, data.minimum);
  const inquiry = `Varios lugares de la zona reunimos aproximadamente ${format.format(result.total)} kg al mes del mismo tipo de material. ¿Ofrecen recogida compartida? ¿Qué materiales reciben y cuáles son sus condiciones y costos?`;

  function change(next) {
    onChange(next);
    setNotice('');
    setShowMessage(false);
  }

  function changeRow(id, field, value) {
    change({ ...data, rows: data.rows.map(row => row.id === id ? { ...row, [field]: value } : row) });
  }

  return <section className="panel module-section pooling-tool" id="unir-cantidades">
    <div className="section-heading"><h2>Unir cantidades</h2>
      {!data.minimum && data.rows.every(row => !row.kilos && !row.name) &&
        <button type="button" className="secondary" onClick={() => change(example)}>Usar ejemplo del hotel</button>}
    </div>
    <p>Si por separado reúnen poco, sumen lo que aporta cada lugar. Usen cantidades del mismo material y del mismo mes.</p>
    <form onSubmit={event => {
      event.preventDefault();
      if (!result.valid || !onSave) return;
      onSave({ minimum: data.minimum, rows: data.rows });
      setNotice('Cálculo guardado en este proyecto.');
    }}>
      <div className="pooling-rows">
        {data.rows.map((row, index) => <div className="pooling-row" key={row.id}>
          <label>Lugar {index + 1} (opcional)<input value={row.name} maxLength={100} placeholder="Ej. Colegio" onChange={event => changeRow(row.id, 'name', event.target.value)} /></label>
          <label>Kilos al mes · lugar {index + 1}<input type="number" min="0" max="100000000" step="0.1" placeholder="0" value={row.kilos} onChange={event => changeRow(row.id, 'kilos', event.target.value)} /></label>
          {data.rows.length > 2 && <button className="secondary" type="button" aria-label={`Quitar lugar ${index + 1}`}
            onClick={() => change({ ...data, rows: data.rows.filter(item => item.id !== row.id) })}><Trash2 size={16} aria-hidden="true" /></button>}
        </div>)}
      </div>
      <div className="fields">
        <button type="button" className="secondary" disabled={data.rows.length >= 20}
          onClick={() => change({ ...data, rows: [...data.rows, { id: crypto.randomUUID(), name: '', kilos: '' }] })}><Plus size={16} aria-hidden="true" /> Añadir otro lugar</button>
        <label>¿Cuántos kilos necesitan reunir al mes?<input type="number" min="0.1" max="100000000" step="0.1" required
          placeholder="Ej. 250" value={data.minimum} onChange={event => change({ ...data, minimum: event.target.value })} /></label>
      </div>
      <p className="pooling-hint">Usa el mínimo que indique quien haría la recogida, o una cantidad de prueba para explorar la idea.</p>
      <div className="pooling-result" aria-live="polite">
        <strong>Juntos reúnen {format.format(result.total)} kg al mes</strong>
        {result.valid && (result.ready
          ? <p><strong>Ya llegaron a la cantidad propuesta.</strong> Pueden preguntar por una recogida compartida y confirmar cuánto costaría.</p>
          : <p><strong>Faltan {format.format(result.remaining)} kg.</strong> Si otro lugar aporta esa cantidad, pueden consultar por una recogida conjunta.</p>)}
      </div>
      <div className="project-actions">
        {onSave && <button type="submit" className="primary" disabled={!result.valid}>Guardar con el proyecto</button>}
        {result.ready && <button type="button" className="secondary" aria-expanded={showMessage} onClick={() => setShowMessage(value => !value)}>Ver qué preguntar</button>}
      </div>
    </form>
    {notice && <p role="status">{notice}</p>}
    {showMessage && <blockquote>{inquiry}</blockquote>}
  </section>;
}
