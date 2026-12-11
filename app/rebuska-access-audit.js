'use client';

import { useState } from 'react';
import { roles } from '../lib/rebuska-operations.mjs';

const time = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });

export default function AccessAudit({ token, mode }) {
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState(null);
  const [events, setEvents] = useState(null);
  const [profile, setProfile] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [confirm, setConfirm] = useState(null);

  async function run(action, fields = {}, confirmation) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch('/api/rebuska?espacio=cuenta', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ action, fields }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      if (result.account) setAccount(result.account);
      if (result.events) setEvents(result.events);
      if (confirmation) setMessage({ text: confirmation });
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return <section className="rb-section" aria-label={mode === 'audit' ? 'Consulta de auditoría' : 'Control de accesos'}>
    {mode === 'accounts' && <section className="rb-card">
      <h2>Gestionar acceso</h2>
      <form className="rb-form" onSubmit={event => { event.preventDefault(); setAccount(null); run('accessLookup', { email }); }}>
        <label>Correo registrado<input type="email" required maxLength={254} value={email} onChange={event => { setEmail(event.target.value); setAccount(null); setConfirm(null); }} /></label>
        <button className="rb-secondary" disabled={busy}>Buscar cuenta</button>
      </form>
      {account && <>
        <p><strong>{account.email}</strong> · {roles[account.role]} · {account.suspended ? 'Suspendida' : 'Activa'}{account.operator && ' · Permiso de operador'}</p>
        {!confirm && <div className="rb-actions">
          <button type="button" className="rb-secondary" disabled={busy} onClick={() => setConfirm('access')}>{account.suspended ? 'Reactivar acceso' : 'Suspender acceso'}</button>
          {account.operator && <button type="button" className="rb-secondary" disabled={busy} onClick={() => setConfirm('operator')}>Retirar permiso de operador</button>}
        </div>}
        {confirm && <div className="rb-card">
          <p>{confirm === 'operator' ? '¿Retirar el permiso de operador de esta cuenta?' : account.suspended ? '¿Reactivar el acceso de esta cuenta a REBUSKA?' : '¿Suspender el acceso de esta cuenta a REBUSKA?'}</p>
          <div className="rb-actions">
            <button type="button" className="rb-primary" disabled={busy} onClick={() => confirm === 'operator'
              ? run('accessRevokeOperator', { email: account.email }, 'Permiso de operador retirado.')
              : run('accessSet', { email: account.email, suspended: !account.suspended }, account.suspended ? 'Acceso reactivado.' : 'Acceso suspendido.')}>Confirmar</button>
            <button type="button" className="rb-secondary" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</button>
          </div>
        </div>}
      </>}
    </section>}
    {mode === 'audit' && <section className="rb-card">
      <form className="rb-form" onSubmit={event => { event.preventDefault(); run('accessAudit', { profile }); }}>
        <label>Filtrar por perfil<select value={profile} onChange={event => setProfile(event.target.value)}>
          <option value="">Todos los perfiles</option>
          {Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button className="rb-secondary" disabled={busy}>{events ? 'Actualizar auditoría' : 'Consultar auditoría'}</button>
      </form>
      {events && (events.length ? <div className="rb-audit-table"><table>
        <thead><tr><th>Cuenta</th><th>Perfil</th><th>Entrada</th><th>Cierre de sesión</th></tr></thead>
        <tbody>{events.map((event, index) => <tr key={index}>
          <td>{event.email}</td><td>{roles[event.profile] ?? event.profile}</td>
          <td>{time.format(new Date(event.entered_at))}</td>
          <td>{event.signed_out_at ? time.format(new Date(event.signed_out_at)) : 'Sin cierre registrado'}</td>
        </tr>)}</tbody>
      </table></div> : <p>Aún no hay sesiones registradas para este filtro.</p>)}
    </section>}
    {message && <p className={message.error ? 'rb-warning' : 'rb-success'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
  </section>;
}
