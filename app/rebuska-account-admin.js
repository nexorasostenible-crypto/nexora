'use client';
import { useState } from 'react';
import { roles } from '../lib/rebuska-operations.mjs';

export default function AccountAdmin({ token }) {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function load(review) {
    setBusy(true);
    setMessage('');
    const headers = { Authorization: 'Bearer ' + token };
    try {
      if (review) {
        const result = await fetch('/api/rebuska/solicitudes', {
          method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'review', ...review }),
        });
        if (!result.ok) throw Error((await result.json()).error);
      }
      const response = await fetch('/api/rebuska/solicitudes', { headers });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      setRows(data.requests);
      if (review) setMessage(review.status === 'approved' ? 'Cuenta autorizada. La persona puede activarla con su correo.' : 'Solicitud rechazada.');
      else if (!data.requests.length) setMessage('Aún no hay solicitudes.');
    } catch (error) {
      setMessage(error.message);
    } finally { setBusy(false); }
  }
  return <details className="rb-details"><summary>Revisar solicitudes de cuenta</summary>
    <button className="rb-secondary" disabled={busy} onClick={() => load()}>Consultar solicitudes</button>
    {message && <p role="status">{message}</p>}
    {rows.map(row => <article className="rb-card" key={row.email}>
      <strong>{row.name} · {roles[row.requested_role]}</strong>
      <small>{row.email} · {{ pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada' }[row.status]}</small>
      {row.status === 'pending' && <div className="rb-actions">
        <button className="rb-primary" disabled={busy} onClick={() => load({ email: row.email, status: 'approved' })}>Autorizar cuenta</button>
        <button className="rb-secondary" disabled={busy} onClick={() => load({ email: row.email, status: 'rejected' })}>Rechazar solicitud</button>
      </div>}
    </article>)}
  </details>;
}
