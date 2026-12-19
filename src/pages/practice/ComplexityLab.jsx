import { useEffect, useRef, useState } from 'react';
import { patternFor } from '../train/patternCatalog';
import { judgeOptions, loadJudgeSuite } from './judge/judgeSuite';
import { runPythonTestsAsync } from './pythonRunner';
import { runTestsAsync } from './testRunner';
import { ladderSizes, referenceCurves, verdict } from './complexityLab';

const REPEATS = 3;
const W = 520;
const H = 260;
const PAD = { l: 52, r: 16, t: 22, b: 38 };

async function measure({ code, language, inputs, options, onPoint, isCancelled }) {
  const points = [];
  const run = language === 'python' ? runPythonTestsAsync : runTestsAsync;
  for (const { n, input } of inputs) {
    if (isCancelled()) return { points, stoppedAt: null };
    const cases = Array.from({ length: REPEATS }, () => ({ input, expected: null }));
    // eslint-disable-next-line no-await-in-loop
    const results = await run(code, cases, { ...options, timeoutMs: language === 'python' ? 20_000 : 6000 });
    if (results[0]?.kind === 'timeout') return { points, stoppedAt: n };
    const failed = results.find((r) => r.kind === 'runtime' || r.kind === 'syntax');
    if (failed) return { points, error: failed.error || 'The code stopped with an error.' };
    const ms = Math.min(...results.map((r) => Number(r.durationMs) || 0));
    points.push({ n, ms });
    onPoint([...points]);
  }
  return { points, stoppedAt: null };
}

function Chart({ series, curves }) {
  const all = [...series.flatMap((s) => s.points), ...curves.flatMap((c) => c.points)].filter((p) => p.ms > 0);
  if (!all.length) return null;
  const ns = all.map((p) => p.n);
  const ms = series.flatMap((s) => s.points).map((p) => Math.max(p.ms, 0.05));
  const [xMin, xMax] = [Math.min(...ns), Math.max(...ns)];
  const yMin = Math.max(0.05, Math.min(...ms) / 2);
  const yMax = Math.max(...ms) * 3;
  const x = (n) => PAD.l + ((Math.log(n) - Math.log(xMin)) / (Math.log(xMax) - Math.log(xMin) || 1)) * (W - PAD.l - PAD.r);
  const y = (v) => {
    const clamped = Math.min(Math.max(v, yMin), yMax);
    return H - PAD.b - ((Math.log(clamped) - Math.log(yMin)) / (Math.log(yMax) - Math.log(yMin) || 1)) * (H - PAD.t - PAD.b);
  };
  const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.n).toFixed(1)},${y(Math.max(p.ms, 0.05)).toFixed(1)}`).join(' ');
  const ticks = [...new Set(series[0].points.map((p) => p.n))];
  return (
    <svg className="complexity-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Running time against input size on log scales">
      <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} className="complexity-chart__axis" />
      <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H - PAD.b} className="complexity-chart__axis" />
      {ticks.map((n) => (
        <text key={n} x={x(n)} y={H - PAD.b + 16} textAnchor="middle" className="complexity-chart__tick">{n >= 1000 ? `${Math.round(n / 1000)}k` : n}</text>
      ))}
      {[yMin, Math.sqrt(yMin * yMax), yMax].map((v) => (
        <text key={v} x={PAD.l - 6} y={y(v) + 4} textAnchor="end" className="complexity-chart__tick">{v < 1 ? v.toFixed(2) : Math.round(v)}</text>
      ))}
      <text x={(W + PAD.l) / 2} y={H - 4} textAnchor="middle" className="complexity-chart__label">input size n (log scale)</text>
      <text x={PAD.l} y={PAD.t - 4} className="complexity-chart__label">ms (log scale)</text>
      {(() => {
        // Label each curve at its end, skipping labels that would overlap.
        const placed = [];
        return curves.map((c) => {
          const last = c.points[c.points.length - 1];
          const ly = y(last.ms) - 4;
          const show = placed.every((py) => Math.abs(py - ly) > 11);
          if (show) placed.push(ly);
          return (
            <g key={c.label}>
              <path d={path(c.points)} className="complexity-chart__curve" />
              {show && <text x={x(last.n) - 2} y={ly} textAnchor="end" className="complexity-chart__tick">{c.label}</text>}
            </g>
          );
        });
      })()}
      {series.map((s) => (
        <g key={s.label} className={`complexity-chart__series complexity-chart__series--${s.id}`}>
          <path d={path(s.points)} />
          {s.points.map((p) => <circle key={p.n} cx={x(p.n)} cy={y(Math.max(p.ms, 0.05))} r={3.5} />)}
        </g>
      ))}
    </svg>
  );
}

export default function ComplexityLab({ problem, code, language }) {
  const [state, setState] = useState({ status: 'idle' });
  const [mine, setMine] = useState([]);
  const [reference, setReference] = useState([]);
  const cancelled = useRef(false);
  const target = patternFor(problem.id)?.complexity;

  useEffect(() => () => { cancelled.current = true; }, []);
  useEffect(() => { setState({ status: 'idle' }); setMine([]); setReference([]); }, [problem.id, language]);

  const start = async (withReference) => {
    cancelled.current = false;
    setState({ status: 'running' });
    setMine([]);
    setReference([]);
    const suite = await loadJudgeSuite(problem.id);
    if (!suite?.performance) {
      setState({ status: 'unavailable' });
      return;
    }
    const [{ JUDGE_SPECS }, { createRandom }] = await Promise.all([import('./judge/specs'), import('./judge/random')]);
    const spec = JUDGE_SPECS[problem.id];
    const { n, seed, opts } = suite.performance;
    const top = language === 'python' ? Math.min(n, 20_000) : n;
    const inputs = ladderSizes(top).map((size, i) => ({ n: size, input: spec.gen(createRandom(seed + i), size, opts || {}) }));
    const options = { ...judgeOptions(suite), collectOutputs: false };
    const isCancelled = () => cancelled.current;
    const outcome = await measure({ code, language, inputs, options, onPoint: setMine, isCancelled });
    let refPoints = [];
    if (withReference && !outcome.error) {
      const ref = await measure({ code: problem.solution, language: 'javascript', inputs, options, onPoint: setReference, isCancelled });
      refPoints = ref.points;
    }
    if (cancelled.current) return;
    setReference(refPoints);
    setState({ status: 'done', ...outcome });
  };

  const result = state.status === 'done' && !state.error ? verdict(state.points, target, { stoppedAt: state.stoppedAt }) : null;
  const series = [
    { id: 'mine', label: 'Your code', points: mine },
    ...(reference.length ? [{ id: 'reference', label: 'Reference (JavaScript)', points: reference }] : []),
  ];

  return (
    <section className="complexity-lab" aria-labelledby="complexity-lab-title">
      <h3 id="complexity-lab-title">Complexity lab</h3>
      <p className="complexity-lab__intro">
        Runs your current code on inputs that double in size and plots the time on log scales, next to O(n), O(n log n)
        and O(n²). A line parallel to O(n) means linear growth{target ? `; the target for this problem is ${target}` : ''}.
      </p>
      <div className="complexity-lab__actions">
        <button type="button" className="complexity-lab__run" disabled={state.status === 'running'} onClick={() => start(false)}>
          {state.status === 'running' ? 'Measuring…' : 'Measure my code'}
        </button>
        {language === 'javascript' && (
          <button type="button" className="complexity-lab__run complexity-lab__run--ghost" disabled={state.status === 'running'} onClick={() => start(true)}>
            Measure and compare with the reference
          </button>
        )}
      </div>
      {state.status === 'unavailable' && (
        <p className="complexity-lab__note">This problem has no large-input test (its inputs stay small by design), so there is no curve to draw.</p>
      )}
      {state.error && <p className="complexity-lab__note complexity-lab__note--bad">{state.error} Fix the error, then measure again.</p>}
      {mine.length > 0 && (
        <>
          <Chart series={series} curves={referenceCurves(mine)} />
          <ul className="complexity-lab__legend">
            {series.map((s) => <li key={s.id} className={`complexity-lab__key complexity-lab__key--${s.id}`}>{s.label}</li>)}
            <li className="complexity-lab__key complexity-lab__key--curve">Reference growth curves</li>
          </ul>
          <table className="complexity-lab__table">
            <caption className="sr-only">Measured times</caption>
            <thead><tr><th scope="col">n</th>{series.map((s) => <th key={s.id} scope="col">{s.label} (ms)</th>)}</tr></thead>
            <tbody>
              {mine.map((p, i) => (
                <tr key={p.n}><td>{p.n.toLocaleString()}</td>{series.map((s) => <td key={s.id}>{s.points[i] ? s.points[i].ms.toFixed(2) : '—'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {result && <p className={`complexity-lab__verdict is-${result.tone}`} role="status">{result.text}</p>}
    </section>
  );
}
