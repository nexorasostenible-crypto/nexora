'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { getSupabase } from '../lib/supabase';

export function CredentialFields({ organization, session, adminEmail }) {
  const admin = !organization;
  const [email, setEmail] = useState(organization?.organization.email || adminEmail || '');
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  function generate() {
    const values = new Uint32Array(1);
    do { crypto.getRandomValues(values); } while (values[0] >= 4294000000);
    setPin(String(values[0] % 1000000).padStart(6, '0'));
    setShow(true);
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/acceso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          action: admin ? 'pin-administracion' : 'pin-organizacion',
          organizationId: organization?.initiativeId, email, pin,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPin('');
      setShow(false);
      setMessage(admin ? 'Tu PIN quedó configurado.' : 'Acceso guardado. Puedes entregar el correo y el PIN por un canal privado.');
    } catch (error) {
      setMessage(error.message || 'No se pudo guardar el acceso.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="access-form" onSubmit={submit}>
    <h3>{admin ? 'Configurar mi PIN de administración' : 'Acceso de la organización'}</h3>
    <p>{admin ? 'Usa el mismo correo con el que verificaste tu acceso.' : 'Elige el correo de acceso y define el PIN que entregarás a la persona responsable. El acceso da una vista de su propio portal.'}</p>
    <div className="fields">
      <label>Correo de acceso<input type="email" required value={email} readOnly={admin} onChange={event => setEmail(event.target.value)} /></label>
      <label>PIN de seis dígitos<input type={show ? 'text' : 'password'} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="new-password" value={pin}
        onChange={event => setPin(event.target.value.replace(/\D/g, ''))} /></label>
    </div>
    <div className="project-actions">
      <button type="button" className="secondary" onClick={generate}>Generar PIN</button>
      <button type="button" className="secondary" onClick={() => setShow(value => !value)}>{show ? 'Ocultar PIN' : 'Mostrar PIN'}</button>
      <button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar credenciales'}</button>
    </div>
    {message && <p role="status">{message}</p>}
  </form>;
}

export default function AccessForm() {
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function authenticate(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const client = getSupabase();
      if (!client) throw new Error('El sistema de acceso todavía no está configurado.');
      const response = await fetch('/api/acceso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'entrar', email, pin }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const { error } = await client.auth.setSession(data.session);
      if (error) throw new Error('No se pudo abrir la sesión.');
      window.location.assign(data.role === 'admin' ? '/?vista=ecosistema' : '/portal');
    } catch (error) {
      setNotice(error.message || 'No pudimos iniciar sesión. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function bootstrapAdmin(event) {
    event.preventDefault();
    const address = new FormData(event.currentTarget).get('adminEmail').trim();
    setBusy(true);
    setNotice('');
    try {
      const client = getSupabase();
      if (!client) throw new Error('El sistema de acceso todavía no está configurado.');
      const { error } = await client.auth.signInWithOtp({
        email: address, options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/?vista=ecosistema` },
      });
      if (error) throw new Error('No se pudo enviar el enlace. Usa el correo autorizado de administración.');
      setNotice('Revisa tu correo de administración para confirmar el acceso.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="access-page">
    <section className="panel">
      <KeyRound className="access-icon" size={31} aria-hidden="true" />
      <h1>Acceso a NEXORA</h1>
      <p>Usa tu correo y PIN para entrar al panel de administración o al portal de tu organización.</p>
      <form onSubmit={authenticate}>
        <div className="fields">
          <label>Correo de acceso<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>PIN de seis dígitos<input type={show ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
            required autoComplete="current-password" value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, ''))} /></label>
        </div>
        <div className="project-actions">
          <button className="primary" disabled={busy}>{busy ? 'Verificando…' : 'Entrar'}</button>
          <button type="button" className="secondary" onClick={() => setShow(value => !value)}>{show ? 'Ocultar PIN' : 'Mostrar PIN'}</button>
        </div>
      </form>
      <details>
        <summary>Primer acceso o recuperación de administración</summary>
        <form className="fields" onSubmit={bootstrapAdmin}>
          <label>Correo autorizado de administración<input name="adminEmail" type="email" required /></label>
          <button className="secondary" disabled={busy}>Enviar enlace de verificación</button>
        </form>
      </details>
      {notice && <p role="status">{notice}</p>}
    </section>
  </main>;
}
