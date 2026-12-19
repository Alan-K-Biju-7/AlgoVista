import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllProblemsFlat, getTopicList } from '../practice/allProblems';
import { buildStarterCode } from '../practice/languageConfig';
import { judgeCode } from '../practice/judge/runSubmission';
import { loadJudgeSuite } from '../practice/judge/judgeSuite';
import TestResults from '../practice/TestResults';
import { usePracticeProgress } from '../practice/usePracticeProgress';
import { COMPLEXITY_CLASSES } from './patternCatalog';
import {
  HINT_COST,
  TIME_LIMIT_MINUTES,
  buildReport,
  evaluatePlan,
  loadMockHistory,
  pickInterviewProblem,
  saveMockReport,
} from './mockInterview';

const CodeEditor = lazy(() => import('../practice/CodeEditor'));

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function Clock({ elapsed, limit }) {
  const left = limit - elapsed;
  const over = left < 0;
  return (
    <div className={`mock-clock ${over ? 'is-over' : left < 300 ? 'is-low' : ''}`} role="timer" aria-live="off">
      <span>{over ? 'Over time' : 'Time left'}</span>
      <strong>{over ? `+${formatClock(-left)}` : formatClock(left)}</strong>
    </div>
  );
}

function Setup({ onStart, history }) {
  const [difficulty, setDifficulty] = useState('Medium');
  const [topic, setTopic] = useState('all');
  const [language, setLanguage] = useState('javascript');
  const topics = useMemo(() => getTopicList().map((t) => t.problems?.[0]?.pattern).filter(Boolean), []);
  return (
    <section className="mock-setup" aria-labelledby="mock-setup-title">
      <h2 id="mock-setup-title">Run a mock interview</h2>
      <ol className="mock-steps">
        <li><strong>Plan out loud.</strong> Explain your approach, its complexity and edge cases before you code, as you would to an interviewer.</li>
        <li><strong>Code against the clock.</strong> Run as often as you like. Each hint costs {HINT_COST} points; each failed submission costs 3.</li>
        <li><strong>Get a report</strong> on communication, correctness, complexity and edge cases, with a hire/no-hire verdict.</li>
      </ol>
      <div className="mock-setup__fields">
        <label>
          Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            {Object.entries(TIME_LIMIT_MINUTES).map(([d, m]) => <option key={d} value={d}>{d} · {m} min</option>)}
          </select>
        </label>
        <label>
          Topic
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="all">Any topic (realistic)</option>
            {topics.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Language
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="javascript">JavaScript</option>
            <option value="python">Python 3</option>
          </select>
        </label>
      </div>
      <button type="button" className="drill-button" onClick={() => onStart({ difficulty, topic, language })}>
        Start the interview
      </button>
      {history.length > 0 && (
        <div className="mock-history">
          <h3>Past interviews</h3>
          <ul>
            {history.slice(0, 5).map((r) => (
              <li key={r.at}>
                <span>{r.title} · {r.difficulty}</span>
                <strong>{r.total}/100</strong>
                <span className="review-item__meta">{r.verdict}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function PlanStep({ plan, setPlan, onDone }) {
  const ready = plan.approach.trim().split(/\s+/).length >= 10 && plan.complexity;
  return (
    <section className="mock-plan" aria-labelledby="mock-plan-title">
      <h3 id="mock-plan-title">Before you code: talk me through it</h3>
      <label className="mock-field">
        Your approach (say what you would say out loud)
        <textarea
          rows={6}
          value={plan.approach}
          onChange={(e) => setPlan({ ...plan, approach: e.target.value })}
          placeholder="First I would… then for each element… finally I return…"
        />
      </label>
      <div className="mock-plan__row">
        <label className="mock-field">
          Time complexity
          <select value={plan.complexity} onChange={(e) => setPlan({ ...plan, complexity: e.target.value })}>
            <option value="">Choose…</option>
            {COMPLEXITY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="mock-field mock-field--grow">
          Edge cases you would test
          <input
            type="text"
            value={plan.edgeCases}
            onChange={(e) => setPlan({ ...plan, edgeCases: e.target.value })}
            placeholder="empty input, one element, duplicates…"
          />
        </label>
      </div>
      <button type="button" className="drill-button" disabled={!ready} onClick={onDone}>
        Start coding
      </button>
      {!ready && <p className="drill-keys">Write at least a sentence or two and choose a complexity to continue.</p>}
    </section>
  );
}

function Report({ report, planReview, onAgain }) {
  return (
    <section className="mock-report" aria-labelledby="mock-report-title">
      <h2 id="mock-report-title">
        {report.total}/100 · {report.verdict}
      </h2>
      <p>
        {report.title} ({report.difficulty}) · {report.accepted ? 'Accepted' : 'Not accepted'} ·{' '}
        {formatClock(report.elapsedSeconds)} of {formatClock(report.limitSeconds)}
      </p>
      <div className="mock-report__bars">
        {[
          ['communication', 'Communication'],
          ['correctness', 'Correctness'],
          ['complexity', 'Complexity'],
          ['edges', 'Edge cases'],
        ].map(([key, label]) => (
          <div key={key} className="mock-bar">
            <span>{label}</span>
            <span className="mock-bar__track" aria-hidden="true">
              <span className="mock-bar__fill" style={{ width: `${(report.scores[key] / report.max[key]) * 100}%` }} />
            </span>
            <strong>{report.scores[key]}/{report.max[key]}</strong>
          </div>
        ))}
      </div>
      {(report.penalties.hints + report.penalties.failedSubmits + report.penalties.late) > 0 && (
        <p className="review-note">
          Deductions: {[
            report.penalties.hints && `hints −${report.penalties.hints}`,
            report.penalties.failedSubmits && `failed submissions −${report.penalties.failedSubmits}`,
            report.penalties.late && `over time −${report.penalties.late}`,
          ].filter(Boolean).join(', ')}.
        </p>
      )}
      <h3>How your explanation landed</h3>
      <ul className="mock-checklist">
        {planReview.checks.map((c) => (
          <li key={c.id} className={c.ok ? 'is-ok' : 'is-miss'}>
            <span aria-hidden="true">{c.ok ? '✓' : '✗'}</span> {c.label}
            {!c.ok && c.tip && <span className="review-item__meta"> {c.tip}</span>}
          </li>
        ))}
      </ul>
      {report.nextSteps.length > 0 && (
        <>
          <h3>Do next</h3>
          <ul className="drill-summary__list">{report.nextSteps.map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      )}
      <div className="mock-report__actions">
        <button type="button" className="drill-button" onClick={onAgain}>Another interview</button>
        <Link className="drill-link" to={`/practice/${report.problemId}`}>Open {report.title} in practice</Link>
      </div>
    </section>
  );
}

export default function MockInterview() {
  const problems = useMemo(() => getAllProblemsFlat(), []);
  const { markSolved, markAttempted } = usePracticeProgress();
  const [stage, setStage] = useState('setup');
  const [session, setSession] = useState(null);
  const [plan, setPlan] = useState({ approach: '', complexity: '', edgeCases: '' });
  const [code, setCode] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [submits, setSubmits] = useState(0);
  const [hintsShown, setHintsShown] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState(() => loadMockHistory());
  const startRef = useRef(0);
  const finishedRef = useRef(false);

  const problem = session?.problem;
  const limit = problem ? (TIME_LIMIT_MINUTES[problem.difficulty] || 35) * 60 : 0;

  useEffect(() => {
    if (stage !== 'plan' && stage !== 'code') return undefined;
    const id = setInterval(() => setElapsed((Date.now() - startRef.current) / 1000), 500);
    return () => clearInterval(id);
  }, [stage]);

  const start = ({ difficulty, topic, language }) => {
    const chosen = pickInterviewProblem(problems, { difficulty, topic, recentIds: history.map((h) => h.problemId) });
    if (!chosen) return;
    setSession({ problem: chosen, language });
    setPlan({ approach: '', complexity: '', edgeCases: '' });
    setCode(buildStarterCode(chosen.solution, language, chosen.testCases?.[0]));
    setResults(null);
    setSubmits(0);
    setHintsShown(0);
    setReport(null);
    finishedRef.current = false;
    startRef.current = Date.now();
    setElapsed(0);
    setStage('plan');
    loadJudgeSuite(chosen.id);
  };

  const finish = (finalResults, finishedBy) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const seconds = (Date.now() - startRef.current) / 1000;
    const planReview = evaluatePlan(problem, plan);
    const built = buildReport({
      problem,
      plan,
      planReview,
      results: finalResults,
      submits: finishedBy === 'submit' ? submits + 1 : submits,
      hintsUsed: hintsShown,
      elapsedSeconds: seconds,
      finishedBy,
    });
    if (built.accepted) {
      markSolved(problem.id, {
        mode: hintsShown ? 'focus' : 'interview',
        durationSeconds: Math.round(seconds),
        language: session.language,
        difficulty: problem.difficulty,
        sessionHintDepth: hintsShown,
        sessionSolutionViewed: false,
      });
    } else {
      markAttempted(problem.id, { durationSeconds: Math.round(seconds), language: session.language });
    }
    setHistory(saveMockReport(built));
    setReport({ report: built, planReview });
    setStage('report');
  };

  const run = async (kind) => {
    setBusy(true);
    const judged = await judgeCode({ problem, code, language: session.language, kind });
    setBusy(false);
    setResults(judged.results);
    if (kind === 'submit') {
      if (judged.accepted) finish(judged.results, 'submit');
      else setSubmits((n) => n + 1);
    }
  };

  if (stage === 'setup') return <Setup onStart={start} history={history} />;
  if (stage === 'report') return <Report report={report.report} planReview={report.planReview} onAgain={() => setStage('setup')} />;

  const hints = problem.hints || [];
  return (
    <div className="mock">
      <div className="mock-head">
        <div>
          <h2 className="mock-head__title">{problem.title}</h2>
          <span className={`drill-badge drill-badge--${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
        </div>
        <Clock elapsed={elapsed} limit={limit} />
      </div>
      <p className="drill-card__statement">{problem.description}</p>
      {problem.examples?.slice(0, 2).map((ex) => (
        <p key={ex.input} className="drill-card__example"><code>{ex.input}</code> → <code>{ex.output}</code></p>
      ))}

      {stage === 'plan' ? (
        <PlanStep plan={plan} setPlan={setPlan} onDone={() => setStage('code')} />
      ) : (
        <>
          <details className="mock-plan-recap">
            <summary>Your plan ({plan.complexity})</summary>
            <p>{plan.approach}</p>
          </details>
          <Suspense fallback={<p>Loading editor…</p>}>
            <CodeEditor value={code} onChange={setCode} language={session.language} height="380px" minHeight={260} maxHeight={700} />
          </Suspense>
          <div className="mock-actions">
            <button type="button" className="drill-button drill-button--ghost" disabled={busy} onClick={() => run('run')}>
              Run examples
            </button>
            <button type="button" className="drill-button" disabled={busy} onClick={() => run('submit')}>
              {busy ? 'Judging…' : 'Submit'}
            </button>
            <button
              type="button"
              className="drill-button drill-button--ghost"
              disabled={hintsShown >= hints.length}
              onClick={() => setHintsShown((n) => n + 1)}
            >
              Ask for a hint (−{HINT_COST})
            </button>
            <button type="button" className="drill-button drill-button--ghost" onClick={() => finish(results, 'gave-up')}>
              End interview
            </button>
          </div>
          {hintsShown > 0 && (
            <ol className="mock-hints" aria-label="Hints given">
              {hints.slice(0, hintsShown).map((h) => <li key={h}>{h}</li>)}
            </ol>
          )}
          {submits > 0 && <p className="review-note">Failed submissions so far: {submits}.</p>}
          {results && <TestResults results={results} accepted={false} />}
        </>
      )}
    </div>
  );
}
