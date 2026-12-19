import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { callStackAt, describeStep, narrate, recursionTree } from './traceModel';
import { ArrayView, CallStackView, GridView, ListView, MapView, RecursionTreeView, TreeView, VariablesView } from './TraceVisuals';

const SPEEDS = [
  { label: '0.5×', ms: 1200 },
  { label: '1×', ms: 650 },
  { label: '2×', ms: 300 },
  { label: '4×', ms: 120 },
];

function CodePane({ code, activeLine, markLine, language }) {
  const lines = code.split('\n');
  const activeRef = useRef(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [activeLine]);
  return (
    <pre className="trace-code" aria-label={`${language} code being traced`}>
      {lines.map((text, i) => {
        const n = i + 1;
        const isActive = n === activeLine;
        const isMarked = n === markLine;
        return (
          <div key={n} ref={isActive ? activeRef : null} className={`${isActive ? 'is-active' : ''} ${isMarked ? 'is-marked' : ''}`} aria-current={isActive ? 'step' : undefined}>
            <span className="trace-code__no">{n}</span>
            <code>{text || ' '}</code>
            {isMarked && <span className="trace-code__flag" title="First difference from the reference">≠</span>}
          </div>
        );
      })}
    </pre>
  );
}

/**
 * Step-by-step viewer for one trace.
 * Props: steps, code, language, index, onIndexChange, markStep (step index of
 * the first difference, optional), title.
 */
export default function TraceViewer({ steps, code, language = 'javascript', index, onIndexChange, markStep = null, markLine = null }) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const total = steps.length;
  const current = steps[index] || null;
  const previous = index > 0 ? steps[index - 1] : null;

  const go = useCallback((next) => onIndexChange(Math.max(0, Math.min(total - 1, next))), [onIndexChange, total]);

  useEffect(() => {
    if (!playing) return undefined;
    if (index >= total - 1) { setPlaying(false); return undefined; }
    const timer = window.setTimeout(() => go(index + 1), SPEEDS[speed].ms);
    return () => window.clearTimeout(timer);
  }, [playing, index, total, speed, go]);

  const view = useMemo(() => (current ? describeStep(current, previous) : null), [current, previous]);
  const frames = useMemo(() => callStackAt(steps, index), [steps, index]);
  const recursion = useMemo(() => recursionTree(steps), [steps]);

  const onKeyDown = (event) => {
    if (event.target.closest('input, select, textarea')) return;
    const keys = {
      ArrowRight: () => go(index + 1),
      ArrowLeft: () => go(index - 1),
      Home: () => go(0),
      End: () => go(total - 1),
      ' ': () => setPlaying((p) => !p),
      d: () => { if (markStep !== null) go(markStep); },
    };
    const action = keys[event.key];
    if (action) { event.preventDefault(); action(); }
  };

  if (!total) return null;

  return (
    <div className="trace-viewer" tabIndex={0} onKeyDown={onKeyDown} aria-label="Step-by-step trace. Use the arrow keys to step, space to play or pause, and D to jump to the first difference.">
      <div className="trace-viewer__narration" aria-live="polite">
        <span className="trace-badge">{current.e === 'call' ? 'Call' : current.e === 'return' ? 'Return' : `Line ${current.line}`}</span>
        <span>{narrate(current, previous)}</span>
      </div>

      <div className="trace-viewer__body">
        <CodePane code={code} activeLine={current.line} markLine={markLine} language={language} />
        <div className="trace-viewer__state">
          {view.arrays.map((a) => <ArrayView key={`a-${a.name}`} array={a} />)}
          {view.grids.map((g) => <GridView key={`g-${g.name}`} grid={g} />)}
          {view.lists.map((l, i) => <ListView key={`l-${i}`} list={l} />)}
          {view.trees.map((t, i) => <TreeView key={`t-${i}`} tree={t} />)}
          {view.maps.map((m) => <MapView key={`m-${m.name}`} map={m} />)}
          <VariablesView scalars={view.scalars} others={view.others} />
          {current.e === 'return' && <div className="trace-return">Returned <code>{narrate(current).replace(/^.* returns /, '')}</code></div>}
          <CallStackView frames={frames} />
          <RecursionTreeView tree={recursion} current={index} onJump={go} />
        </div>
      </div>

      <div className="trace-controls" role="toolbar" aria-label="Trace playback">
        <button type="button" onClick={() => go(0)} disabled={index === 0} aria-label="First step">⏮</button>
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous step">◀</button>
        <button type="button" className="is-primary" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '⏸' : '▶'}</button>
        <button type="button" onClick={() => go(index + 1)} disabled={index >= total - 1} aria-label="Next step">▶|</button>
        <button type="button" onClick={() => go(total - 1)} disabled={index >= total - 1} aria-label="Last step">⏭</button>
        <input type="range" min="0" max={total - 1} value={index} onChange={(e) => go(Number(e.target.value))} aria-label="Step" />
        <span className="trace-controls__count">{index + 1} / {total}</span>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Playback speed">
          {SPEEDS.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}
        </select>
        {markStep !== null && <button type="button" className="trace-controls__diff" onClick={() => go(markStep)}>Jump to difference</button>}
      </div>
    </div>
  );
}
