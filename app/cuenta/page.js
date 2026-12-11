'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { roles } from '../../lib/rebuska-operations.mjs';
import '../rebuska-platform.css';

const modes = { login: 'Iniciar sesión', request: 'Solicitar una cuenta', activate: 'Activar una cuenta aprobada' };
const options = ['citizen', 'recycler', 'entrepreneur', 'buyer', 'collection', 'logistics', 'operator'];

export default function AccountPage() {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('modo') === 'solicitud') setMode('request');
  }, []);

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const email = fields.email?.trim().toLowerCase();
    setBusy(true);
    setFeedback(null);
    try {
      if (mode === 'request') {
        const result = await fetch('/api/rebuska/solicitudes', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'request', email, name: fields.name, role: fields.role, consent: fields.consent === 'on' }),
        });
        const data = await result.json();
        if (!result.ok) throw Error(data.error);
        setFeedback({ text: 'Solicitud recibida. Cuando el equipo confirme tu aprobación, vuelve a «Activar una cuenta aprobada».' });
        return;
      }
      const client = getSupabase();
      if (!client) throw Error('El acceso no está configurado.');
      if (mode === 'activate') {
        const { data, error } = await client.auth.signUp({
          email, password: fields.password, options: { emailRedirectTo: window.location.origin + '/cuenta' },
        });
        if (error) throw Error('La cuenta no pudo activarse. Verifica que el correo esté aprobado y cumple los requisitos de contraseña.');
        if (data.session) { window.location.assign('/'); return; }
        setFeedback({ text: 'Revisa tu correo para confirmar el registro y después inicia sesión.' });
        return;
      }
      const { error } = await client.auth.signInWithPassword({ email, password: fields.password });
      if (error) throw Error('Verifica tu correo confirmado y tu contraseña. Las cuentas antiguas pueden usar el acceso con PIN.');
      window.location.assign('/');
    } catch (error) {
      setFeedback({ error: true, text: error.message });
    } finally { setBusy(false); }
  }

  return <div className="rb-app"><main className="rb-main rb-account">
    <a href="/" aria-label="Volver a REBUSKA"><img src="/rebuska/logo_claro.png" alt="REBUSKA" width="180" /></a>
    <div className="rb-card">
      <h1>{modes[mode]}</h1>
      <div className="rb-actions">{Object.entries(modes).filter(([id]) => id !== mode).map(([id, title]) =>
        <button type="button" className="rb-secondary" key={id} onClick={() => { setMode(id); setFeedback(null); }}>{title}</button>)}</div>
      <form className="rb-form" key={mode} onSubmit={submit}>
        {mode === 'request' && <label>Nombre de la persona u organización<input name="name" minLength={2} maxLength={100} required /></label>}
        <label>Correo electrónico<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
        {mode === 'request' ? <>
          <label>¿Cómo quieres participar?<select name="role">{options.map(role => <option key={role} value={role}>{roles[role]}</option>)}</select></label>
          <label className="rb-consent"><input name="consent" type="checkbox" required /> Autorizo a REBUSKA a usar estos datos para evaluar y gestionar mi solicitud de acceso.</label>
        </> : <label>Contraseña<input name="password" type="password" autoComplete={mode !== 'login' ? 'new-password' : 'current-password'} minLength={mode !== 'login' ? 10 : undefined} maxLength={72} required /></label>}
        <button className="rb-primary" disabled={busy}>{busy ? 'Procesando…' : mode === 'request' ? 'Enviar solicitud' : modes[mode]}</button>
      </form>
      {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      <a href="/acceso">Ya tengo una cuenta con PIN</a>
      <small>Si eres reciclador y careces de correo o celular, puedes inscribirte presencialmente en un punto REBUSKA.</small>
    </div>
  </main></div>;
}
