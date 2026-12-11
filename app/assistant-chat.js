'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';

const starters = [
  '¿Cómo puedo mejorar la producción?',
  '¿Por dónde empiezo a ahorrar recursos?',
  '¿Cómo puedo medir mi impacto ambiental?',
];

export default function AssistantChat({ organization, project, space }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const toggle = useRef(null);
  const input = useRef(null);
  const log = useRef(null);
  const id = useId();

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, history, busy]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => toggle.current?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy) return;
    setBusy(true);
    setStatus('Preparando una respuesta…');
    try {
      const latest = project?.progress?.[0];
      const context = {
        name: organization?.name,
        type: organization?.type,
        location: organization?.location,
        goal: organization?.environmentalGoal,
        challenge: project?.challenge,
        plan: project?.actionPlan || project?.solution?.title,
        progress: latest ? `${latest.actual} de ${latest.target} ${latest.unit || 'kg'} en el registro de ${latest.date}` : undefined,
      };
      const response = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history: history.slice(-6).map(({ role, content }) => ({
          role, content: content.slice(0, 1000),
        })), context: Object.fromEntries(Object.entries(context).filter(([, value]) => typeof value === 'string')
          .map(([key, value]) => [key, value.slice(0, 500)])) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setHistory(previous => [...previous, { role: 'user', content: question },
        { role: 'assistant', content: result.answer, mode: result.mode }]);
      setDraft('');
      setStatus('');
    } catch {
      setStatus('No pudimos responder. Puedes intentar de nuevo con la misma pregunta.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="nexora-chat" onKeyDown={event => {
    if (open && event.key === 'Escape') { event.stopPropagation(); close(); }
  }}>
    {open && <section className="nexora-chat-panel" aria-labelledby={`${id}-title`} id={id}>
      <header><div><h2 id={`${id}-title`}>Asistente REBUSKA</h2><p>{organization?.name || space}</p></div>
        <button type="button" onClick={close} aria-label="Cerrar asistente"><X size={20} /></button>
      </header>
      <div className="nexora-chat-log" role="log" aria-label="Conversación" ref={log}>
        {!history.length && <>
          <p>Pregunta cómo mejorar un proceso, ahorrar recursos o medir tu impacto.</p>
          <div className="nexora-chat-starters">{starters.map(question => <button type="button" key={question} disabled={busy}
            onClick={() => { setDraft(question); input.current?.focus(); }}>{question}</button>)}</div>
        </>}
        {history.map((message, index) => <article key={index} className={`nexora-chat-${message.role}`}>
          <strong>{message.role === 'user' ? 'Tú' : message.mode === 'IA generativa' ? 'REBUSKA · IA' : 'REBUSKA · Orientación local'}</strong>
          <p>{message.content}</p>
        </article>)}
      </div>
      <form onSubmit={submit}>
        <label htmlFor={`${id}-question`}>Tu pregunta</label>
        <textarea id={`${id}-question`} ref={input} rows={2} maxLength={800} value={draft}
          readOnly={busy} onChange={event => setDraft(event.target.value)} placeholder="Ej. ¿Cómo puedo reducir el desperdicio?" />
        <button className="primary" disabled={busy || !draft.trim()}><Send size={16} aria-hidden="true" /> Enviar</button>
      </form>
      {status && <p className="nexora-chat-status" role="status">{status}</p>}
      <p className="nexora-chat-note">Al enviar, compartes la consulta y datos del proyecto abierto con el servicio de IA. Evita incluir información personal.</p>
    </section>}
    <button ref={toggle} type="button" className="nexora-chat-toggle" aria-label={open ? 'Cerrar asistente REBUSKA' : 'Abrir asistente REBUSKA'}
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => open ? close() : setOpen(true)}>
      {open ? <X size={25} /> : <Sparkles size={25} />}
    </button>
  </div>;
}
