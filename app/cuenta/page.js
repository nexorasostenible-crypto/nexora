'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { getSupabase } from '../../lib/supabase';
import { personRoles, organizationRoles, registrationRoles } from '../../lib/rebuska-registration.mjs';
import { roles } from '../../lib/rebuska-operations.mjs';
import '../rebuska-platform.css';


const copy = {
  login: ['Entrar a REBUSKA', 'Usa tu correo y la contraseña de tu cuenta. Si ya tienes un PIN de REBUSKA, escríbelo en el mismo campo.'],
  request: ['Solicitar una cuenta', 'Indica cómo quieres participar. Cuando administración apruebe tu solicitud, podrás crear tu contraseña.'],
  activate: ['Crear mi contraseña', 'Si tu solicitud ya está aprobada, usa el mismo correo y elige una contraseña de al menos 10 caracteres.'],
};

export default function AccountPage() {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [email, setEmail] = useState('');
  const [shown, setShown] = useState(false);
  const [sharedId, setSharedId] = useState('');
  const [destination, setDestination] = useState('operaciones');
  const [accountType, setAccountType] = useState('person');
  const [requestedProfile, setRequestedProfile] = useState('citizen');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get('destino');
    const listing = params.get('publicacion');
    if (listing && /^[a-f0-9-]{36}$/i.test(listing)) setSharedId(listing);
    if (['mapa','operaciones','publicar'].includes(target)) setDestination(target);
    const role = params.get('perfil');
    if (registrationRoles.includes(role)) {
      setAccountType(organizationRoles.includes(role) ? 'organization' : 'person');
      setRequestedProfile(role);
    }
    if (params.get('modo') === 'solicitud') setMode('request');
    if (params.get('modo') === 'activar') setMode('activate');
    if (params.get('cambio') === 'confirmado') setFeedback({ text: 'Contraseña actualizada. Ya puedes entrar.' });
  }, []);

  const returnPath = sharedId ? '/?publicacion=' + sharedId : '/?destino=' + destination;

  function open(next) {
    setMode(next);
    setFeedback(null);
    setShown(false);
  }

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const account = email.trim().toLowerCase();
    setBusy(true);
    setFeedback(null);
    try {
      if (mode === 'request') {
        const result = await fetch('/api/rebuska/solicitudes', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'request', email: account, name: fields.name, role: requestedProfile, consent: fields.consent === 'on' }),
        });
        const data = await result.json();
        if (!result.ok) throw Error(data.error);
        setFeedback({ complete: true, text: 'Solicitud recibida. Cuando administración te confirme la aprobación, vuelve a esta pantalla y elige «Mi solicitud fue aprobada».' });
        return;
      }
      const client = getSupabase();
      if (!client) throw Error('El acceso no está configurado.');
      if (mode === 'activate') {
        const { data, error } = await client.auth.signUp({
          email: account, password: fields.password, options: { emailRedirectTo: window.location.origin + '/cuenta' + (destination ? '?destino=' + destination : '') },
        });
        if (error) throw Error('Revisa que el correo sea el de tu solicitud aprobada y que la contraseña cumpla el mínimo indicado.');
        if (data.session) { window.location.assign(returnPath); return; }
        setFeedback({ complete: true, text: 'Revisa tu correo y confirma el registro. Después podrás entrar con tu nueva contraseña.' });
        return;
      }
      const credential = fields.password;
      if (/^[0-9]{6}$/.test(credential)) {
        const response = await fetch('/api/acceso', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'entrar', email: account, pin: credential }),
        });
        const data = await response.json();
        if (!response.ok) throw Error(data.error);
        const { error } = await client.auth.setSession(data.session);
        if (error) throw Error('No pudimos abrir tu sesión. Inténtalo de nuevo.');
      } else {
        const { error } = await client.auth.signInWithPassword({ email: account, password: credential });
        if (error) throw Error('Revisa tu correo confirmado y tu contraseña.');
      }
      window.location.assign(returnPath);
    } catch (error) {
      setFeedback({ error: true, text: error.message });
    } finally { setBusy(false); }
  }

  return <div className="rb-app rb-account-scene"><main className="rb-main rb-account">
    <div className="rb-account-art">
      <img src="/rebuska/acceso-playa-cartagena.webp" alt="Escena inspirada en Cartagena, con plástico recuperado a orillas del Caribe" width="960" height="1200" />
    </div>
    <div className="rb-account-content">
    <div className="rb-account-brand">
      <a href="/" aria-label="Volver a REBUSKA"><img src="/rebuska/logo_claro.png" alt="REBUSKA" width="180" /></a>
      <a href="/" className="rb-account-back"><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio</a>
    </div>
    <section className="rb-card rb-account-card">
      <div className="rb-account-switch" aria-label="Acceso a REBUSKA">
        <button type="button" aria-pressed={mode === 'login'} onClick={() => open('login')} disabled={busy}>Entrar</button>
        <button type="button" aria-pressed={mode !== 'login'} onClick={() => open('request')} disabled={busy}>Solicitar cuenta</button>
      </div>
      <h1>{copy[mode][0]}</h1>
      <p>{copy[mode][1]}</p>
      {!feedback?.complete && <form className="rb-form" key={mode} onSubmit={submit}>
        {mode === 'request' && <>
          <fieldset className="rb-registration-type">
            <legend>Tipo de cuenta</legend>
            <label><input type="radio" name="accountType" value="person" checked={accountType === 'person'} onChange={() => { setAccountType('person'); setRequestedProfile('citizen'); }} /> Persona</label>
            <label><input type="radio" name="accountType" value="organization" checked={accountType === 'organization'} onChange={() => { setAccountType('organization'); setRequestedProfile(''); }} /> Organización</label>
          </fieldset>
          <label>{accountType === 'organization' ? 'Nombre de la organización' : 'Tu nombre'}<input name="name" minLength={2} maxLength={100} required /></label>
        </>}
        <label>Correo electrónico<input name="email" type="email" autoComplete="username" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required /></label>
        {mode === 'request' ? <>
          {accountType === 'organization' ? <label>¿Qué hace tu organización?
            <select name="role" value={requestedProfile} onChange={event => setRequestedProfile(event.target.value)} required>
              <option value="">Selecciona la actividad principal</option>
              {organizationRoles.map(role => <option key={role} value={role}>{roles[role]}</option>)}
            </select>
          </label> : <label className="rb-consent"><input name="recycler" type="checkbox" checked={requestedProfile === personRoles[1]} onChange={event => setRequestedProfile(event.target.checked ? 'recycler' : 'citizen')} /> También recupero plástico como reciclador</label>}
          <label className="rb-consent"><input name="consent" type="checkbox" required /> Autorizo a REBUSKA a usar estos datos para gestionar mi solicitud de acceso.</label>
        </> : <label>{mode === 'activate' ? 'Nueva contraseña' : 'Contraseña o PIN'}
          <span className="rb-account-password"><input name="password" type={shown ? 'text' : 'password'} autoComplete={mode === 'activate' ? 'new-password' : 'current-password'} minLength={mode === 'activate' ? 10 : undefined} maxLength={72} required />
          <button type="button" aria-label={shown ? 'Ocultar clave' : 'Mostrar clave'} onClick={() => setShown(!shown)}>{shown ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
        </label>}
        <button className="rb-primary" disabled={busy}>{busy ? 'Procesando…' : mode === 'request' ? 'Enviar solicitud' : mode === 'activate' ? 'Crear contraseña' : 'Entrar'}</button>
      </form>}
      {feedback && <p className={feedback.error ? 'rb-warning' : 'rb-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      {mode !== 'activate' && <button className="rb-account-text" type="button" disabled={busy} onClick={() => open('activate')}>Mi solicitud fue aprobada</button>}
      {mode === 'activate' && <button className="rb-account-text" type="button" disabled={busy} onClick={() => open('login')}>Volver a entrar</button>}
      {mode === 'login' && <details className="rb-account-help"><summary>Ayuda para entrar</summary>
        <a href="/acceso?modo=recuperar">Recuperar acceso con PIN</a>
        <a href="/acceso?modo=primer-acceso">Primer acceso de administración</a>
      </details>}
    </section>
    <p className="rb-account-in-person">Si eres reciclador y no tienes correo o celular, puedes inscribirte presencialmente en un <a href="/#rebuska-puntos">punto REBUSKA</a>.</p>
    </div>
  </main></div>;
}
