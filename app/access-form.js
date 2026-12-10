'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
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
      setMessage(admin ? 'Tu contraseña quedó configurada.' : 'Acceso guardado. Puedes entregar el correo y la contraseña por un canal privado.');
    } catch (error) {
      setMessage(error.message || 'No se pudo guardar el acceso.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="access-form" onSubmit={submit}>
    <h3>{admin ? 'Configurar mi contraseña de administración' : 'Acceso de la organización'}</h3>
    <p>{admin ? 'Usa el mismo correo con el que verificaste tu acceso.' : 'Elige el correo de acceso y define la contraseña que entregarás a la persona responsable. El acceso da una vista de su propio portal.'}</p>
    <div className="fields">
      <label>Correo de acceso<input type="email" required value={email} readOnly={admin} onChange={event => setEmail(event.target.value)} /></label>
      <label>Contraseña<input type={show ? 'text' : 'password'} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="new-password" value={pin}
        onChange={event => setPin(event.target.value.replace(/\D/g, ''))} /></label>
    </div>
    <div className="project-actions">
      <button type="button" className="secondary" onClick={generate}>Generar contraseña</button>
      <button type="button" className="secondary" onClick={() => setShow(value => !value)}>{show ? 'Ocultar contraseña' : 'Mostrar contraseña'}</button>
      <button className="primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar credenciales'}</button>
    </div>
    {message && <p role="status">{message}</p>}
  </form>;
}

function AccessLayout({ children }) {
  return <main className="login-layout">
    <div className="login-landscape">
      <p>Decisiones sostenibles. Resultados que se pueden medir.</p>
      <svg className="login-divider" viewBox="0 0 120 800" preserveAspectRatio="none" aria-hidden="true">
        <path d="M118 0 C56 84 15 180 23 334 C29 491 106 620 40 800 H120 V0 Z" fill="#151211" />
        <path d="M118 0 C56 84 15 180 23 334 C29 491 106 620 40 800" fill="none" stroke="#b97950" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
    <section className="login-content">
      <div className="login-inner">
        <img className="login-logo" src="/nexora-logo-oficial.webp" alt="NEXORA. Motor inteligente de oportunidades sostenibles" width={1378} height={308} />
        {children}
      </div>
    </section>
  </main>;
}

function PasswordInput({ value, onChange, label = 'Contraseña', newPassword = false }) {
  const [show, setShow] = useState(false);
  return <label>{label}
    <span className="login-password">
      <input type={show ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required
        autoComplete={newPassword ? 'new-password' : 'current-password'} value={value}
        onChange={event => onChange(event.target.value.replace(/\D/g, ''))} />
      <button type="button" className="login-eye" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={show}
        onClick={() => setShow(current => !current)}>{show ? <EyeOff size={21} /> : <Eye size={21} />}</button>
    </span>
  </label>;
}

export default function AccessForm({ organizationId, organizationName } = {}) {
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('login');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!organizationId && params.get('modo') === 'primer-acceso') setMode('first');
    if (params.get('cambio') === 'confirmado') {
      setNotice('Contraseña actualizada. Ya puedes iniciar sesión.');
    }
  }, [organizationId]);

  function switchMode(next) {
    setNotice('');
    setPin('');
    setMode(next);
  }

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
        body: JSON.stringify({ action: 'entrar', email, pin, organizationId }),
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

  async function sendLink(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const client = getSupabase();
      if (!client) throw new Error('El sistema de acceso todavía no está configurado.');
      const firstAccess = mode === 'first';
      const origin = window.location.origin;
      const { error } = firstAccess
        ? await client.auth.signInWithOtp({
          email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: `${origin}/?vista=ecosistema` },
        })
        : await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${origin}/acceso/restablecer` });
      if (error) throw new Error(firstAccess ? 'No se pudo enviar el enlace. Usa el correo autorizado de administración.'
        : 'No se pudo enviar el enlace. Si perteneces a una organización, puedes solicitar una contraseña nueva a quien administra tu portal.');
      setNotice(firstAccess ? 'Revisa tu correo de administración para confirmar el acceso.'
        : 'Si el correo está habilitado para recuperación, recibirás un enlace para cambiar tu contraseña.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <AccessLayout>
    <h1>{mode === 'login' ? organizationName || 'Inicia sesión' : mode === 'recover' ? 'Recupera tu contraseña' : 'Primer acceso de administración'}</h1>
    <p className="login-intro">{mode === 'login' ? organizationName ? 'Ingresa con el correo y la contraseña de tu organización.' : 'Usa tu correo y tu contraseña.'
      : mode === 'recover' ? 'Escribe el correo con el que entras a NEXORA.' : 'Verifica el correo autorizado para configurar tu acceso.'}</p>
    <form className="login-form" onSubmit={mode === 'login' ? authenticate : sendLink}>
      <label>Correo de acceso<input type="email" required autoComplete={mode === 'login' ? 'username' : 'email'}
        value={email} onChange={event => setEmail(event.target.value)} /></label>
      {mode === 'login' && <PasswordInput value={pin} onChange={setPin} />}
      <button className="primary login-submit" disabled={busy}>{busy ? 'Un momento…' : mode === 'login' ? 'Entrar' : 'Enviar enlace'} <ArrowRight size={19} aria-hidden="true" /></button>
    </form>
    {mode === 'login' ? <div className="login-links">
      <button type="button" className="login-link" onClick={() => switchMode('recover')}>¿Olvidaste tu contraseña?</button>
      {!organizationId && <button type="button" className="login-link" onClick={() => switchMode('first')}>Primer acceso de administración</button>}
    </div> : <>
      {mode === 'recover' && <p className="login-help">Si el enlace no llega y tu cuenta es de una organización, pide a quien administra tu portal que cambie tu contraseña.</p>}
      <button type="button" className="login-link" onClick={() => switchMode('login')}>Volver al acceso</button>
    </>}
    {notice && <p className="login-notice" role="status">{notice}</p>}
  </AccessLayout>;
}

export function PasswordReset() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const client = getSupabase();
    if (!client) { setReady(true); return; }
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function reset(event) {
    event.preventDefault();
    if (pin !== confirmation) { setNotice('Las contraseñas no coinciden.'); return; }
    setNotice('');
    setBusy(true);
    try {
      const response = await fetch('/api/acceso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ action: 'restablecer', email: session.user.email, pin }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await getSupabase().auth.signOut();
      window.location.assign('/acceso?cambio=confirmado');
    } catch (error) {
      setNotice(error.message || 'No se pudo cambiar la contraseña.');
    } finally {
      setBusy(false);
    }
  }

  return <AccessLayout>
    <h1>Crea una contraseña nueva</h1>
    {!ready ? <p role="status">Comprobando el enlace…</p> : session ? <form className="login-form" onSubmit={reset}>
      <PasswordInput label="Nueva contraseña" value={pin} onChange={setPin} newPassword />
      <PasswordInput label="Repite la contraseña" value={confirmation} onChange={setConfirmation} newPassword />
      <button className="primary login-submit" disabled={busy}>Guardar contraseña</button>
    </form> : <p>Abre el enlace de recuperación que recibiste por correo.</p>}
    <a className="login-link" href="/acceso">Volver al acceso</a>
    {notice && <p className="login-notice" role="status">{notice}</p>}
  </AccessLayout>;
}
