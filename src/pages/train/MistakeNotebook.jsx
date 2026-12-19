import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../../context/AuthContext';
import { kindLabel, loadMistakes, summariseMistakes, updateMistake } from '../practice/mistakeNotebook';

function normalise(text) {
  try {
    return JSON.stringify(JSON.parse(String(text).trim()));
  } catch {
    return String(text).trim().replace(/\s+/g, '');
  }
}

function Replay({ mistake, onUpdate }) {
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const check = () => {
    const right = normalise(answer) === normalise(mistake.expected);
    setResult(right);
    onUpdate({ replays: (mistake.replays || 0) + 1, replaysRight: (mistake.replaysRight || 0) + (right ? 1 : 0) });
  };
  return (
    <div className="mistake-replay">
      <label className="mock-field">
        Replay it in your head: what should this input return?
        <input type="text" value={answer} onChange={(e) => { setAnswer(e.target.value); setResult(null); }} placeholder="e.g. [0,1]" />
      </label>
      <button type="button" className="drill-button drill-button--ghost" disabled={!answer.trim()} onClick={check}>Check</button>
      {result !== null && (
        <p className={`predict__feedback ${result ? 'is-right' : 'is-wrong'}`} role="status">
          <strong>{result ? 'Right.' : 'Not quite.'}</strong> Expected <code>{mistake.expected}</code>
          {mistake.kind === 'wrong-answer' && mistake.got ? <>; your code returned <code>{mistake.got}</code></> : null}.
        </p>
      )}
    </div>
  );
}

function MistakeCard({ mistake, onUpdate }) {
  const [note, setNote] = useState(mistake.note || '');
  return (
    <li className={`mistake-card ${mistake.resolved ? 'is-fixed' : ''}`}>
      <div className="mistake-card__head">
        <h2>{mistake.title}</h2>
        <span className="review-item__meta">
          {kindLabel(mistake.kind)}{mistake.hidden ? ' · hidden test' : ''}
          {mistake.count > 1 ? ` · ${mistake.count} times` : ''}
          {mistake.resolved ? ' · fixed' : ''}
        </span>
      </div>
      {mistake.inputShape && <p className="mistake-card__shape">It broke on {mistake.inputShape}.</p>}
      <dl className="mistake-card__case">
        <div><dt>Input</dt><dd><code>{mistake.input}</code></dd></div>
        {mistake.kind === 'wrong-answer' && <div><dt>Your output</dt><dd><code>{mistake.got || '(nothing)'}</code></dd></div>}
        {mistake.error && <div><dt>Error</dt><dd>{mistake.error}</dd></div>}
      </dl>
      {!mistake.resolved && <Replay mistake={mistake} onUpdate={onUpdate} />}
      <details>
        <summary>The code that failed ({mistake.language})</summary>
        <pre className="mistake-card__code">{mistake.code}</pre>
      </details>
      <label className="mock-field">
        What went wrong, in one line
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== (mistake.note || '') && onUpdate({ note: note.slice(0, 300) })}
          placeholder="e.g. I forgot the empty array"
        />
      </label>
      <div className="mock-report__actions">
        <Link className="drill-link" to={`/practice/${mistake.problemId}`}>{mistake.resolved ? 'Open again' : 'Fix it now'}</Link>
      </div>
    </li>
  );
}

export default function MistakeNotebook() {
  const auth = useOptionalAuth();
  const scope = auth?.isAuthenticated ? String(auth.user?.id || auth.user?.email || '').trim() : '';
  const [list, setList] = useState(() => loadMistakes(scope));
  const [show, setShow] = useState('open');
  const summary = summariseMistakes(list);
  const visible = list.filter((m) => (show === 'open' ? !m.resolved : m.resolved));

  if (!list.length) {
    return (
      <section className="review-empty">
        <h2>No mistakes yet</h2>
        <p>
          When a submission fails, the case it failed on is saved here with your code. Replaying those cases is one of
          the fastest ways to stop repeating the same bug.
        </p>
        <Link className="drill-button" to="/practice">Go practise</Link>
      </section>
    );
  }

  return (
    <div className="mistakes">
      <p className="review-note">
        <strong>{summary.open}</strong> open, <strong>{summary.fixed}</strong> fixed.
        {summary.shapes.length > 0 && <> Your code most often breaks on {summary.shapes.map((s) => `${s.name} (${s.count})`).join(', ')}.</>}
      </p>
      <div className="train-tabs mistakes__filter" role="group" aria-label="Show">
        {[['open', `Open (${summary.open})`], ['fixed', `Fixed (${summary.fixed})`]].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={show === id} className={show === id ? 'is-active' : ''} onClick={() => setShow(id)}>{label}</button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="review-note">{show === 'open' ? 'Everything is fixed. Nice work.' : 'Nothing fixed yet.'}</p>
      ) : (
        <ul className="mistake-list">
          {visible.map((m) => (
            <MistakeCard key={m.id} mistake={m} onUpdate={(patch) => setList(updateMistake(m.id, patch, scope))} />
          ))}
        </ul>
      )}
    </div>
  );
}
