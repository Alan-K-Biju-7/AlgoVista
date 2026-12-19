import { useCallback, useEffect, useState } from 'react';
import TraceViewer from './TraceViewer';
import { runTrace } from './traceRunner';
import { compareRuns, describeDifference, findRepeatedState } from './traceCompare';
import './Trace.css';

const describeInput = (input) => {
  const text = JSON.stringify(input);
  return text.length > 70 ? `${text.slice(0, 70)}…` : text;
};

async function referenceSource(problem, language) {
  if (language !== 'python') return problem.solution;
  const { PYTHON_SOLUTIONS } = await import('../neetcode150/python/index');
  return PYTHON_SOLUTIONS[problem.id] || null;
}

/**
 * Trace tab: run any visible test (or the failing case) through the learner's
 * code and the reference solution, step through either, and jump straight to
 * the first place they differ.
 */
export default function TraceWorkbench({ problem, code, language, cases, judgeOptions, initialCaseIndex = 0, initialSource = 'yours', autoRunKey = 0 }) {
  const [caseIndex, setCaseIndex] = useState(initialCaseIndex);
  const [source, setSource] = useState('yours');
  const [runs, setRuns] = useState({ yours: null, reference: null });
  const [indexes, setIndexes] = useState({ yours: 0, reference: 0 });
  const [status, setStatus] = useState('idle');
  const [diff, setDiff] = useState(null);
  const [loop, setLoop] = useState(null);
  const [referenceCode, setReferenceCode] = useState('');

  const traceable = language === 'javascript' || language === 'python';
  const testCase = cases[caseIndex] || cases[0];

  const run = useCallback(async (index = caseIndex, showSource = 'yours') => {
    const chosen = cases[index];
    if (!chosen || !traceable) return;
    setStatus('running');
    setDiff(null);
    setLoop(null);
    const refCode = await referenceSource(problem, language);
    setReferenceCode(refCode || '');
    const options = { language, input: chosen.input, expected: chosen.expected, ...judgeOptions };
    const [yours, reference] = await Promise.all([
      runTrace({ ...options, code }),
      refCode ? runTrace({ ...options, code: refCode }) : Promise.resolve(null),
    ]);
    const difference = yours.steps.length
      ? compareRuns(yours.steps, reference?.steps, { error: yours.result?.passed ? null : yours.error, stoppedEarly: yours.stoppedEarly })
      : null;
    const repeat = yours.stoppedEarly ? findRepeatedState(yours.steps) : null;
    setLoop(repeat);
    // Only report a difference when the learner's answer is actually wrong.
    const answerWrong = yours.result && !yours.result.passed;
    const shown = answerWrong ? difference : null;
    setRuns({ yours, reference });
    setDiff(shown);
    setIndexes({ yours: repeat ? repeat.repeatStep : shown ? shown.step : 0, reference: shown?.referenceStep ?? 0 });
    setSource(showSource === 'reference' && reference?.steps.length ? 'reference' : 'yours');
    setStatus('done');
  }, [caseIndex, cases, code, judgeOptions, language, problem, traceable]);

  useEffect(() => {
    if (autoRunKey) {
      setCaseIndex(initialCaseIndex);
      run(initialCaseIndex, initialSource);
    }
  }, [autoRunKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeRun = runs[source];
  const activeCode = source === 'yours' ? code : referenceCode;

  return (
    <section className="trace-workbench" aria-label="Step-by-step trace">
      <div className="trace-toolbar">
        <label>
          <span>Test case</span>
          <select value={caseIndex} onChange={(e) => setCaseIndex(Number(e.target.value))}>
            {cases.map((c, i) => <option key={i} value={i}>{c.label ? `${c.label[0].toUpperCase()}${c.label.slice(1)}` : `Case ${i + 1}`}: {describeInput(c.input)}</option>)}
          </select>
        </label>
        <button type="button" className="btn-primary" onClick={() => run()} disabled={!traceable || status === 'running'}>
          {status === 'running' ? 'Tracing…' : runs.yours ? 'Trace again' : 'Trace my code'}
        </button>
        {runs.yours && (
          <div className="trace-source" role="tablist" aria-label="Which code to step through">
            <button type="button" role="tab" aria-selected={source === 'yours'} className={source === 'yours' ? 'is-active' : ''} onClick={() => setSource('yours')}>
              Your code {runs.yours.result ? (runs.yours.result.passed ? '✓' : '✗') : ''}
            </button>
            <button type="button" role="tab" aria-selected={source === 'reference'} className={source === 'reference' ? 'is-active' : ''} onClick={() => setSource('reference')} disabled={!runs.reference}>
              Reference
            </button>
          </div>
        )}
      </div>

      {!traceable && <p className="trace-message">Tracing works for JavaScript and Python. Switch the language to step through your code.</p>}

      {status === 'idle' && traceable && (
        <div className="trace-intro">
          <b>Watch your own code run.</b>
          <p>Pick a test case and press <em>Trace my code</em>. You will see every line run, with arrays, pointers, maps, lists and trees drawn as they change. If your answer is wrong, AlgoVista finds the first place your run departs from a correct solution.</p>
          <p className="trace-intro__input">Input: <code>{testCase ? describeInput(testCase.input) : '—'}</code></p>
        </div>
      )}

      {status === 'done' && runs.yours && (
        <>
          {runs.yours.result?.passed && (
            <p className="trace-message is-pass">Your code returns the expected answer for this case. Step through it to check your reasoning, or compare with the reference.</p>
          )}
          {diff && (
            <div className="trace-diff" role="alert">
              <b>{loop ? 'Never finishes' : 'First difference'}</b>
              {!loop && <p>{describeDifference(diff)}</p>}
              {loop && (
                <p>
                  On line {loop.line} the state <code>{loop.vars || '(same values)'}</code> comes back unchanged (steps {loop.firstStep + 1} and {loop.repeatStep + 1}), so the loop repeats forever. Check that every pass moves a pointer or shrinks the range.
                </p>
              )}
              <div>
                {loop && <button type="button" onClick={() => { setSource('yours'); setIndexes((x) => ({ ...x, yours: loop.repeatStep })); }}>Show the repeat</button>}
                <button type="button" onClick={() => { setSource('yours'); setIndexes((x) => ({ ...x, yours: diff.step })); }}>Show in my code</button>
                {diff.referenceStep !== undefined && runs.reference && (
                  <button type="button" onClick={() => { setSource('reference'); setIndexes((x) => ({ ...x, reference: diff.referenceStep })); }}>Show in reference</button>
                )}
              </div>
            </div>
          )}
          {!diff && runs.yours.result && !runs.yours.result.passed && !runs.yours.error && (
            <p className="trace-message">Your answer differs from the expected one ({runs.yours.result.got} vs {runs.yours.result.expected}), but no single variable could be matched to the reference. Step through and watch the values that build your answer.</p>
          )}
          {runs.yours.error && !runs.yours.stoppedEarly && source === 'yours' && diff?.kind !== 'error' && <p className="trace-message is-error">{runs.yours.error}</p>}
          {activeRun?.truncated && !diff && <p className="trace-message">Showing the first {activeRun.steps.length.toLocaleString()} steps.</p>}
          {activeRun?.steps.length ? (
            <TraceViewer
              key={`${source}-${caseIndex}-${activeRun.steps.length}`}
              steps={activeRun.steps}
              code={activeCode}
              language={language}
              index={indexes[source]}
              onIndexChange={(i) => setIndexes((x) => ({ ...x, [source]: i }))}
              markStep={source === 'yours' && diff ? (loop ? loop.repeatStep : diff.step) : null}
              markLine={source === 'yours' && diff ? (loop ? loop.line : diff.line) : null}
            />
          ) : (
            <p className="trace-message">No steps were recorded. Check that your code defines <code>solve</code>{language === 'python' ? ' with def' : ''}.</p>
          )}
        </>
      )}
    </section>
  );
}
