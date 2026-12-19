import { NavLink, Navigate, useParams } from 'react-router-dom';
import PatternDrill from './train/PatternDrill';
import ReviewQueue from './train/ReviewQueue';
import MockInterview from './train/MockInterview';
import MasteryMap from './train/MasteryMap';
import MistakeNotebook from './train/MistakeNotebook';
import './train/Train.css';

const SECTIONS = [
  { id: 'patterns', label: 'Pattern drill', blurb: 'See only the problem. Name the technique, the data structure and the target complexity.', Component: PatternDrill },
  { id: 'review', label: 'Review', blurb: 'Problems come back just before you would forget them. Clean, fast solves push them further out.', Component: ReviewQueue },
  { id: 'interview', label: 'Mock interview', blurb: 'Explain, code against the clock, and get an interviewer-style report.', Component: MockInterview },
  { id: 'mistakes', label: 'Mistakes', blurb: 'Every failed submission, with the case it failed on. Replay them until they stop happening.', Component: MistakeNotebook },
  { id: 'mastery', label: 'Mastery map', blurb: 'What you have shown for each technique, and the best problem to do next.', Component: MasteryMap },
];

export default function TrainPage() {
  const { section = 'patterns' } = useParams();
  const active = SECTIONS.find((s) => s.id === section);
  if (!active) return <Navigate to="/train" replace />;
  const { Component } = active;
  return (
    <div className="train-page">
      <header className="train-header">
        <p className="train-eyebrow">Interview training</p>
        <h1>{active.label}</h1>
        <p className="train-blurb">{active.blurb}</p>
        <nav className="train-tabs" aria-label="Training sections">
          {SECTIONS.map((s) => (
            <NavLink key={s.id} to={s.id === 'patterns' ? '/train' : `/train/${s.id}`} end className={({ isActive }) => (isActive ? 'is-active' : '')}>
              {s.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className="train-body">
        <Component />
      </div>
    </div>
  );
}
