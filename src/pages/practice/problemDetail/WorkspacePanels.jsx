import { useEffect, useState } from 'react';
import { notesKey, customCaseKey, readLocalJson, formatClock } from './storage';

export function PracticeSessionBar({ mode, onModeChange, seconds, running, onToggleTimer, onResetTimer, topicColor }) {
  const modeCopy = {
    learn: ['Learn', 'Visual guidance on'],
    focus: ['Focus', 'Interview simulation'],
    review: ['Review', 'Recall from memory'],
  };
  return (
    <div className="practice-session-bar">
      <div className="practice-session-bar__mode">
        <span>Session</span>
        <div>
          {Object.entries(modeCopy).map(([id, copy]) => (
            <button key={id} type="button" className={mode === id ? 'is-active' : ''} aria-pressed={mode === id} onClick={() => onModeChange?.(id)} style={mode === id ? { borderColor: `${topicColor}65`, color: topicColor } : null}>{copy[0]}</button>
          ))}
        </div>
        <small>{modeCopy[mode]?.[1]}</small>
      </div>
      <div className="practice-session-bar__timer">
        <span className={running ? 'is-live' : ''} />
        <div><small>Session time</small><b className="mono">{formatClock(seconds)}</b></div>
        <button type="button" onClick={onToggleTimer}>{running ? 'Pause' : 'Resume'}</button>
        <button type="button" onClick={onResetTimer} aria-label="Reset session timer">↺</button>
      </div>
      <div className="practice-shortcut-hint"><kbd>Ctrl</kbd><span>+</span><kbd>Enter</kbd><span>run tests</span></div>
    </div>
  );
}

export function LearningScratchpad({ problem, topicColor, accountScope = '' }) {
  const storageKey = notesKey(problem.id, accountScope);
  const initial = readLocalJson(storageKey, {});
  const [plan, setPlan] = useState(initial.plan || '');
  const [complexity, setComplexity] = useState(initial.complexity || '');
  const [edgeCase, setEdgeCase] = useState(initial.edgeCase || '');

  useEffect(() => {
    const next = readLocalJson(notesKey(problem.id, accountScope), {});
    setPlan(next.plan || '');
    setComplexity(next.complexity || '');
    setEdgeCase(next.edgeCase || '');
  }, [accountScope, problem.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ plan, complexity, edgeCase }));
    } catch {
      // The scratchpad remains usable if local persistence is unavailable.
    }
  }, [complexity, edgeCase, plan, storageKey]);

  return (
    <section className="learning-scratchpad" style={{ borderColor: `${topicColor}35` }}>
      <div><p style={{ color: topicColor }}>Think before typing</p><span>Retrieving the plan first makes the implementation easier to remember.</span></div>
      <label><span>Invariant in one sentence</span><textarea rows="3" value={plan} onChange={(event) => setPlan(event.target.value)} placeholder="What remains true after every iteration?" /></label>
      <div className="learning-scratchpad__row">
        <label><span>Target complexity</span><select value={complexity} onChange={(event) => setComplexity(event.target.value)}><option value="">Predict…</option><option>O(1)</option><option>O(log n)</option><option>O(n)</option><option>O(n log n)</option><option>O(n²)</option></select></label>
        <label><span>Edge case to protect</span><input value={edgeCase} onChange={(event) => setEdgeCase(event.target.value)} placeholder="empty, duplicate, overflow…" /></label>
      </div>
      <small>Autosaved on this device</small>
    </section>
  );
}

export function CustomTestcasePanel({ problem, onRun, disabled, accountScope = '' }) {
  const firstCase = problem.testCases?.[0] || { input: [], expected: null };
  const storageKey = customCaseKey(problem.id, accountScope);
  const stored = readLocalJson(storageKey, {});
  const [input, setInput] = useState(stored.input || JSON.stringify(firstCase.input));
  const [expected, setExpected] = useState(stored.expected || JSON.stringify(firstCase.expected));
  const [error, setError] = useState('');

  useEffect(() => {
    const next = readLocalJson(customCaseKey(problem.id, accountScope), {});
    const fallback = problem.testCases?.[0] || { input: [], expected: null };
    setInput(next.input || JSON.stringify(fallback.input));
    setExpected(next.expected || JSON.stringify(fallback.expected));
    setError('');
  }, [accountScope, problem.id, problem.testCases]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ input, expected }));
    } catch {
      // Custom cases still work when storage is unavailable.
    }
  }, [expected, input, storageKey]);

  const run = () => {
    try {
      const parsedInput = JSON.parse(input);
      if (!Array.isArray(parsedInput)) throw new Error('Input must be a JSON array of function arguments.');
      const parsedExpected = JSON.parse(expected);
      setError('');
      onRun?.({ input: parsedInput, expected: parsedExpected });
    } catch (parseError) {
      setError(parseError.message);
    }
  };

  return (
    <div className="custom-testcase-panel">
      <div className="custom-testcase-panel__intro"><b>Design an edge case</b><span>Input is a JSON array containing the arguments passed to <code>solve(...)</code>.</span></div>
      <div className="custom-testcase-grid">
        <label><span>Input arguments</span><textarea aria-label="Custom testcase input" rows="3" value={input} onChange={(event) => setInput(event.target.value)} spellCheck="false" /></label>
        <label><span>Expected output</span><textarea aria-label="Custom testcase expected output" rows="3" value={expected} onChange={(event) => setExpected(event.target.value)} spellCheck="false" /></label>
      </div>
      <div className="custom-testcase-panel__actions"><button type="button" onClick={run} disabled={disabled}>▶ Run custom case</button><span>{error || 'Custom cases are cached locally.'}</span></div>
    </div>
  );
}

export function SubmissionHistory({ submissions, onRestore }) {
  if (!submissions.length) {
    return <div className="submission-empty"><b>No runs yet</b><span>Run your code to create a local history. You can restore any earlier attempt.</span></div>;
  }
  return (
    <div className="submission-history">
      {submissions.map((submission) => (
        <article key={submission.id}>
          <span className={submission.accepted ? 'is-accepted' : submission.label.includes('passed') ? 'is-passed' : 'is-failed'}>{submission.accepted ? 'Accepted' : submission.label}</span>
          <div><b>{submission.languageLabel}</b><small>{new Date(submission.createdAt).toLocaleString()}</small></div>
          <code>{submission.passed}/{submission.total} cases · {submission.runtimeMs} ms</code>
          <button type="button" onClick={() => onRestore(submission)}>Restore code</button>
        </article>
      ))}
    </div>
  );
}
