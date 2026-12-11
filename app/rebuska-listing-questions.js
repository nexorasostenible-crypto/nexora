'use client';

import { useId, useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';

export default function ListingQuestions({ questions, own = false, open = false, send, busy = false }) {
  const [question, setQuestion] = useState('');
  const hintId = useId();
  const pending = questions.some(item => item.mine && !item.answer);
  return <section className="rb-listing-questions">
    <header className="rb-questions-heading">
      <span className="rb-questions-icon"><MessageSquareText size={19} aria-hidden="true" /></span>
      <h3>Preguntas y respuestas</h3>
    </header>
    {questions.length === 0 && !open && <p>Aún no hay preguntas.</p>}
    {questions.map(item => <div key={item.id} className="rb-question-thread">
      <strong>{item.text}</strong>
      {item.answer ? <p>{item.answer}</p> : <small className="rb-question-pending">Esperando respuesta</small>}
      {own && open && !item.answer && <form className="rb-form" onSubmit={event => {
        event.preventDefault();
        send('communityAnswer', { questionId: item.id, text: new FormData(event.currentTarget).get('text') });
      }}>
        <label>Tu respuesta<input name="text" maxLength={300} required /></label>
        <button className="rb-secondary" disabled={busy}>Responder</button>
      </form>}
    </div>)}
    {open && !own && pending && <p role="status">Tu pregunta está publicada y espera respuesta.</p>}
    {open && !own && !pending && <form className="rb-form rb-question-composer" onSubmit={async event => {
      event.preventDefault();
      if (await send('communityAsk', { text: question })) setQuestion('');
    }}>
      <label>Escribe tu pregunta<textarea rows={3} aria-describedby={hintId} value={question} onChange={event => setQuestion(event.target.value)} maxLength={300} required /></label>
      <div className="rb-question-meta">
        <small id={hintId}>Evita incluir direcciones privadas o datos de contacto.</small>
        <small aria-hidden="true">{question.length}/300</small>
      </div>
      <button className="rb-primary" disabled={busy || !question.trim()}><Send size={16} aria-hidden="true" /> Publicar pregunta</button>
    </form>}
  </section>;
}
