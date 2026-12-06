import { Leaf, Route, Trophy } from 'lucide-react';
import { achievedMilestones } from '../lib/milestones.mjs';

const milestones = [
  ['first', 'Primer paso', 'Registra una cantidad aprovechada mayor que cero.', Leaf],
  ['half', 'Mitad del camino', 'Alcanza al menos el 50 % de tu meta.', Route],
  ['goal', 'Meta cumplida', 'Registra el 100 % de tu meta o más.', Trophy],
];

export default function AchievementBadges({ records, compact = false }) {
  const unlocked = achievedMilestones(records);
  if (compact) {
    const earned = milestones.filter(([key]) => unlocked[key]);
    return earned.length > 0 && <ul className="achievement-pills" aria-label="Insignias ganadas">
      {earned.map(([key, title, , Icon]) => <li key={key}><Icon size={15} aria-hidden="true" />{title}</li>)}
    </ul>;
  }

  return <section className="achievement-section">
    <h2>Insignias del proyecto</h2>
    <p>{unlocked.goal ? '¡Lograste la meta! Guardaste un resultado que demuestra tu avance.' : 'Cada avance registrado te acerca a una insignia.'}</p>
    <ul className="achievement-grid">{milestones.map(([key, title, description, Icon]) =>
      <li key={key} className={`achievement-card ${unlocked[key] ? 'earned' : ''}`}>
        <span className="achievement-icon"><Icon size={23} aria-hidden="true" /></span>
        <div><h3>{title}</h3><small>{unlocked[key] ? 'Insignia ganada' : 'Por ganar'}</small><p>{description}</p></div>
      </li>)}</ul>
  </section>;
}
