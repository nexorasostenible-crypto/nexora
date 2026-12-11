'use client';

import { useState } from 'react';

export default function ListingQuestions({ questions, own = false, open = false, send, busy = false }) {
  const [question, setQuestion] = useState('');
  return <section className="rb-listing-questions">
    <h3>Preguntas y respuestas</h3>
    {questions.length === 0 && <p>Aún no hay preguntas.</p>}
    {questions.map(item => <div key={item.id} className="rb-community-coordination">
      <strong>{item.text}</strong>
      {item.answer ? <p>{item.answer}</p> : <small>Esperando respuesta</small>}
      {own && open && !item.answer && <form className="rb-form" onSubmit={event => {
        event.preventDefault();
        send('communityAnswer', { questionId: item.id, text: new FormData(event.currentTarget).get('text') });
      }}>
        <label>Tu respuesta<input name="text" maxLength={300} required /></label>
        <button className="rb-secondary" disabled={busy}>Responder</button>
      </form>}
    </div>)}
    {open && !own && !questions.some(item => item.mine && !item.answer) && <form className="rb-form" onSubmit={async event => {
      event.preventDefault();
      if (await send('communityAsk', { text: question })) setQuestion('');
    }}>
      <label>Tu pregunta<input value={question} onChange={event => setQuestion(event.target.value)} maxLength={300} required placeholder="Ej. ¿En qué horario se puede entregar?" /></label>
      <small>Evita escribir direcciones privadas o datos de contacto.</small>
      <button className="rb-secondary" disabled={busy}>Enviar pregunta</button>
    </form>}
  </section>;
}
