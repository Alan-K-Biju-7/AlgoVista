import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllProblemsFlat, getTopicList } from '../practice/allProblems';
import { TECHNIQUES } from './patternCatalog';
import {
  ROUND_SIZE,
  buildRound,
  loadTrainerStats,
  saveTrainerStats,
  scoreAnswer,
  summariseRound,
  updateStats,
} from './patternTrainer';

const QUESTIONS = [
  { field: 'technique', label: 'Which technique fits?', hint: 'Worth 2 points', key: '1' },
  { field: 'structure', label: 'Which data structure carries it?', hint: '1 point', key: '2' },
  { field: 'complexity', label: 'Target time complexity?', hint: '1 point', key: '3' },
];

function OptionGroup({ question, field, label, hint, value, onChange, revealed, number }) {
  const correct = question.answer[field];
  return (
    <fieldset className="drill-group">
      <legend>
        <span className="drill-group__number" aria-hidden="true">{number}</span>
        {label}
        <span className="drill-group__hint">{hint}</span>
      </legend>
      <div className="drill-options">
        {question.options[field].map((option, index) => {
          const chosen = value === option.key;
          let state = '';
          if (revealed && option.key === correct) state = 'is-correct';
          else if (revealed && chosen) state = 'is-wrong';
          else if (chosen) state = 'is-chosen';
          return (
            <label key={option.key} className={`drill-option ${state}`}>
              <input
                type="radio"
                name={`${question.problemId}-${field}`}
                value={option.key}
                checked={chosen}
                disabled={revealed}
                onChange={() => onChange(field, option.key)}
              />
              <span className="drill-option__letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
              <span>{option.label}</span>
              {revealed && option.key === correct && <span className="sr-only"> (correct answer)</span>}
              {revealed && chosen && option.key !== correct && <span className="sr-only"> (your answer, wrong)</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Reveal({ question, result }) {
  const { technique, clue, complexity, catalogComplexity } = question.explain;
  return (
    <section className={`drill-reveal ${result.perfect ? 'is-perfect' : ''}`} aria-live="polite">
      <p className="drill-reveal__score">
        <strong>{result.points}/{result.max}</strong>
        {result.perfect ? ' Spot on.' : result.parts.technique ? ' Right technique.' : ` It's ${technique.name}.`}
      </p>
      <p>
        <strong>{question.title}</strong> ({question.difficulty}). The signal: <em>{clue}</em>.
      </p>
      <dl className="drill-reveal__facts">
        <div><dt>Why this technique</dt><dd>{technique.idea}</dd></div>
        <div><dt>Recognise it next time</dt><dd>Look for {technique.cue}.</dd></div>
        <div>
          <dt>Complexity</dt>
          <dd>
            {complexity}
            {catalogComplexity && catalogComplexity.replace(/\s/g, '') !== complexity.replace(/\s/g, '') && (
              <> (precisely {catalogComplexity})</>
            )}
          </dd>
        </div>
      </dl>
      <Link className="drill-link" to={`/practice/${question.problemId}`}>Solve {question.title} now</Link>
    </section>
  );
}

function RoundSummary({ summary, onRestart, stats }) {
  const weakest = Object.entries(stats)
    .filter(([, s]) => s.seen >= 2)
    .map(([key, s]) => ({ key, name: TECHNIQUES[key].name, accuracy: s.correct / s.seen }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);
  return (
    <section className="drill-summary" aria-labelledby="drill-summary-title">
      <h2 id="drill-summary-title">Round complete: {summary.pct}%</h2>
      <p>
        You named the right technique {summary.techniqueCorrect} of {summary.techniqueCorrect + summary.missed.length} times
        ({summary.points}/{summary.max} points).
      </p>
      {summary.confusions.length > 0 && (
        <>
          <h3>What you mixed up</h3>
          <ul className="drill-summary__list">
            {summary.confusions.map((c) => (
              <li key={`${c.chosen}-${c.actual}`}>
                You chose <strong>{c.chosen}</strong> where <strong>{c.actual}</strong> was needed
                {c.count > 1 ? ` (${c.count} times)` : ''}.
              </li>
            ))}
          </ul>
        </>
      )}
      {summary.missed.length > 0 && (
        <>
          <h3>Solve these to lock it in</h3>
          <ul className="drill-summary__list">
            {summary.missed.map((q) => (
              <li key={q.problemId}><Link to={`/practice/${q.problemId}`}>{q.title}</Link> · {q.explain.technique.name}</li>
            ))}
          </ul>
        </>
      )}
      {weakest.length > 0 && (
        <p className="drill-summary__weak">
          Your next rounds lean towards your weakest techniques: {weakest.map((w) => `${w.name} (${Math.round(w.accuracy * 100)}%)`).join(', ')}.
        </p>
      )}
      <button type="button" className="drill-button" onClick={onRestart}>Start another round</button>
    </section>
  );
}

export default function PatternDrill() {
  const problems = useMemo(() => getAllProblemsFlat(), []);
  const topics = useMemo(() => getTopicList().map((t) => t.problems?.[0]?.pattern).filter(Boolean), []);
  const [topic, setTopic] = useState('all');
  const [stats, setStats] = useState(() => loadTrainerStats());
  const [round, setRound] = useState(() => buildRound(problems, { stats }));
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState({});
  const [results, setResults] = useState([]);
  const headingRef = useRef(null);

  const question = round[index];
  const current = results[index];
  const finished = index >= round.length;

  const restart = useCallback((nextTopic = topic) => {
    setRound(buildRound(problems, { stats, topic: nextTopic, size: ROUND_SIZE }));
    setIndex(0);
    setResponse({});
    setResults([]);
  }, [problems, stats, topic]);

  const choose = (field, key) => setResponse((prev) => ({ ...prev, [field]: key }));
  const complete = QUESTIONS.every(({ field }) => response[field]);

  const check = () => {
    if (!complete || current) return;
    const result = scoreAnswer(question, response);
    const nextStats = updateStats(stats, question, result);
    setStats(nextStats);
    saveTrainerStats(nextStats);
    setResults((prev) => [...prev, { question, response, result }]);
  };

  const next = () => {
    setIndex((i) => i + 1);
    setResponse({});
  };

  useEffect(() => {
    headingRef.current?.focus();
  }, [index]);

  // Keyboard: 1/2/3 pick the group, A–D pick the option, Enter checks or moves on.
  const [activeGroup, setActiveGroup] = useState(0);
  useEffect(() => {
    const onKey = (event) => {
      if (finished || !question || event.target.closest?.('input[type="text"], textarea, select')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (['1', '2', '3'].includes(event.key)) setActiveGroup(Number(event.key) - 1);
      const letter = event.key.toUpperCase();
      if (!current && letter >= 'A' && letter <= 'D') {
        const { field } = QUESTIONS[activeGroup];
        const option = question.options[field][letter.charCodeAt(0) - 65];
        if (option) {
          choose(field, option.key);
          setActiveGroup((g) => Math.min(QUESTIONS.length - 1, g + 1));
        }
      }
      if (event.key === 'Enter' && event.target.tagName !== 'BUTTON' && event.target.tagName !== 'A') {
        if (current) next(); else check();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!round.length) {
    return <p>No problems match this topic yet.</p>;
  }

  return (
    <div className="drill">
      <div className="drill-toolbar">
        <label>
          Topic
          <select
            value={topic}
            onChange={(e) => { setTopic(e.target.value); restart(e.target.value); }}
          >
            <option value="all">All 150 problems</option>
            {topics.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        {!finished && (
          <span className="drill-progress" role="img" aria-label={`Question ${index + 1} of ${round.length}`}>
            {round.map((q, i) => (
              <span
                key={q.problemId}
                className={`drill-progress__dot ${i === index ? 'is-current' : ''} ${results[i] ? (results[i].result.parts.technique ? 'is-right' : 'is-miss') : ''}`}
              />
            ))}
          </span>
        )}
      </div>

      {finished ? (
        <RoundSummary summary={summariseRound(results)} onRestart={() => restart()} stats={stats} />
      ) : (
        <article className="drill-card" aria-labelledby="drill-statement">
          <h2 id="drill-statement" ref={headingRef} tabIndex={-1} className="drill-card__title">
            Problem {index + 1} of {round.length}
            <span className={`drill-badge drill-badge--${question.difficulty.toLowerCase()}`}>{question.difficulty}</span>
          </h2>
          <p className="drill-card__statement">{question.statement}</p>
          {question.example && (
            <p className="drill-card__example">
              <code>{question.example.input}</code> → <code>{question.example.output}</code>
            </p>
          )}

          {QUESTIONS.map(({ field, label, hint }, i) => (
            <OptionGroup
              key={field}
              number={i + 1}
              question={question}
              field={field}
              label={label}
              hint={hint}
              value={response[field]}
              onChange={choose}
              revealed={Boolean(current)}
            />
          ))}

          {current ? (
            <>
              <Reveal question={question} result={current.result} />
              <button type="button" className="drill-button" onClick={next}>
                {index + 1 < round.length ? 'Next problem' : 'See my round'}
              </button>
            </>
          ) : (
            <button type="button" className="drill-button" onClick={check} disabled={!complete}>
              Check my answer
            </button>
          )}
          <p className="drill-keys">Keys: 1–3 choose a question, A–D answer it, Enter checks.</p>
        </article>
      )}
    </div>
  );
}
