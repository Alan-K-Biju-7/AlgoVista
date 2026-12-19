import { useState, useEffect, useRef } from 'react';
import usePrediction from '../shared/prediction/usePrediction';
import PredictionPanel from '../shared/prediction/PredictionPanel';

const card = {
  background: 'var(--bg-card)',
  border: '1px solid #1e293b',
  borderRadius: '0.75rem',
  padding: '1.25rem',
};

const cardLabel = {
  fontSize: '0.7rem',
  fontWeight: '700',
  textTransform: 'uppercase',
  letterSpacing: '0.1em',
  color: 'var(--text-muted)',
  marginBottom: '0.75rem',
};

function BinarySearchVisualizer() {
  const [values, setValues] = useState([2, 5, 8, 12, 16, 23, 38, 45, 56, 72]);
  const [target, setTarget] = useState('');
  const [low, setLow] = useState(null);
  const [high, setHigh] = useState(null);
  const [mid, setMid] = useState(null);
  const [foundIndex, setFoundIndex] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isPrepared, setIsPrepared] = useState(false);
  const [speed, setSpeed] = useState(700);
  const [message, setMessage] = useState('Enter a target value and click "Prepare" to set up binary search, then step through or auto run.');
  const [history, setHistory] = useState([]);
  const [activePseudoLine, setActivePseudoLine] = useState(null);
  const [comparisonCount, setComparisonCount] = useState(0);
  const intervalRef = useRef(null);
  const stateRef = useRef({ low: 0, high: 0, target: 0 });

  const pushHistory = (text) => {
    setHistory((prev) => [{ id: prev.length + 1, text }, ...prev.slice(0, 9)]);
  };

  const clearSearch = () => {
    setLow(null); setHigh(null); setMid(null);
    setFoundIndex(null); setNotFound(false);
    setIsPrepared(false); setIsRunning(false);
    setActivePseudoLine(null); setComparisonCount(0);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const handleReset = () => {
    setValues([2, 5, 8, 12, 16, 23, 38, 45, 56, 72]);
    setTarget('');
    clearSearch();
    setMessage('Array reset. Enter a target and click "Prepare".');
    setHistory([]);
  };

  const handleRandomize = () => {
    const arr = Array.from({ length: 10 }, () => Math.floor(Math.random() * 99) + 1);
    arr.sort((a, b) => a - b);
    setValues(arr);
    setTarget('');
    clearSearch();
    setMessage('New sorted array generated. Enter a target and click "Prepare".');
    setHistory([]);
  };

  const handlePrepare = () => {
    if (target.trim() === '') { setMessage('Please enter a target value first.'); return; }
    const t = Number(target);
    const l = 0;
    const h = values.length - 1;
    setLow(l); setHigh(h); setMid(null);
    setFoundIndex(null); setNotFound(false);
    setIsPrepared(true); setIsRunning(false);
    setActivePseudoLine(0); setComparisonCount(0);
    stateRef.current = { low: l, high: h, target: t };
    setMessage('Ready. low = 0, high = ' + h + '. Click "Step" or "Auto run".');
    pushHistory('Prepared search for ' + t + ' in array of length ' + values.length + '.');
  };

  const doStep = (l, h, t) => {
    if (l > h) {
      setLow(null); setHigh(null); setMid(null);
      setNotFound(true); setIsRunning(false);
      setActivePseudoLine(6);
      setMessage(t + ' is not in the array. Search exhausted all possibilities.');
      pushHistory('Not found: ' + t + ' — low exceeded high.');
      return { done: true };
    }

    const m = Math.floor((l + h) / 2);
    setMid(m); setLow(l); setHigh(h);
    setComparisonCount((c) => c + 1);
    setActivePseudoLine(1);

    if (values[m] === t) {
      setFoundIndex(m); setIsRunning(false);
      setActivePseudoLine(2);
      setMessage('Found ' + t + ' at index ' + m + ' after checking mid = ' + m + '.');
      pushHistory('Found ' + t + ' at index ' + m + '.');
      return { done: true };
    } else if (values[m] < t) {
      setActivePseudoLine(4);
      const nextL = m + 1;
      setMessage('A[' + m + '] = ' + values[m] + ' < ' + t + '. Discard left half. New low = ' + nextL + '.');
      pushHistory('mid ' + m + ': ' + values[m] + ' < ' + t + ', moved low to ' + nextL + '.');
      stateRef.current = { low: nextL, high: h, target: t };
      return { done: false, nextL, nextH: h };
    } else {
      setActivePseudoLine(5);
      const nextH = m - 1;
      setMessage('A[' + m + '] = ' + values[m] + ' > ' + t + '. Discard right half. New high = ' + nextH + '.');
      pushHistory('mid ' + m + ': ' + values[m] + ' > ' + t + ', moved high to ' + nextH + '.');
      stateRef.current = { low: l, high: nextH, target: t };
      return { done: false, nextL: l, nextH };
    }
  };

  const prediction = usePrediction('binary-search');
  const nextQuestion = () => {
    const { low: l, high: h, target: t } = stateRef.current;
    if (l > h) return null;
    const m = Math.floor((l + h) / 2);
    const v = values[m];
    return {
      prompt: `low = ${l}, high = ${h}, so mid = ${m} and A[mid] = ${v}. Target ${t}: what happens?`,
      options: [
        { key: 'found', label: 'Found it' },
        { key: 'right', label: 'Search the right half' },
        { key: 'left', label: 'Search the left half' },
      ],
      answer: v === t ? 'found' : v < t ? 'right' : 'left',
      explain: v === t ? '' : v < t ? `${v} < ${t}: everything left of mid is too small.` : `${v} > ${t}: everything right of mid is too big.`,
    };
  };
  const handleStep = () => {
    if (!isPrepared || isRunning) return;
    prediction.guard(nextQuestion(), () => {
      const { low: l, high: h, target: t } = stateRef.current;
      doStep(l, h, t);
    });
  };

  const toggleAutoRun = () => {
    if (!isPrepared || foundIndex !== null || notFound) return;
    setIsRunning((prev) => !prev);
  };

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        const { low: l, high: h, target: t } = stateRef.current;
        const result = doStep(l, h, t);
        if (result.done) {
          setIsRunning(false);
          clearInterval(intervalRef.current);
        }
      }, speed);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, speed]);

  return (
    <div>
      <p style={{ fontSize: '0.95rem', fontWeight: '600', color: 'var(--accent)', marginBottom: '1rem' }}>
        Binary search
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 3fr 1.8fr', gap: '1rem' }}>

        <div style={card}>
          <p style={cardLabel}>Controls</p>
          <PredictionPanel prediction={prediction} />

          <div style={{ marginBottom: '0.85rem' }}>
            <label style={{ fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: '0.35rem', display: 'block' }}>
              Target value
            </label>
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="number to find"
              disabled={isRunning}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
            <button onClick={handlePrepare} disabled={isRunning}>Prepare</button>
            <button onClick={handleStep} disabled={!isPrepared || isRunning || foundIndex !== null || notFound || Boolean(prediction.pending)}>Step</button>
            <button onClick={toggleAutoRun} disabled={!isPrepared || foundIndex !== null || notFound}>
              {isRunning ? 'Pause' : 'Auto run'}
            </button>
            <button onClick={handleRandomize} disabled={isRunning}>Randomize</button>
            <button onClick={handleReset} disabled={isRunning}>Reset</button>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <p style={{ ...cardLabel, marginBottom: '0.4rem' }}>Speed</p>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {[{ label: 'Slow', value: 1000 }, { label: 'Normal', value: 700 }, { label: 'Fast', value: 250 }].map((s) => (
                <button
                  key={s.value}
                  onClick={() => setSpeed(s.value)}
                  style={{
                    padding: '0.3rem 0.65rem',
                    fontSize: '0.75rem',
                    background: speed === s.value ? '#4f46e5' : 'transparent',
                    color: speed === s.value ? '#fff' : 'var(--text-muted)',
                    border: '1px solid',
                    borderColor: speed === s.value ? '#4f46e5' : 'var(--border-default)',
                    borderRadius: '0.4rem',
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <p role="status" aria-live="polite" style={{ fontSize: '0.82rem', color: '#a5b4fc', lineHeight: 1.6 }}>{message}</p>

          <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.9 }}>
            <div>low = <span style={{ color: '#60a5fa' }}>{low !== null ? low : '—'}</span>
              &nbsp;|&nbsp; high = <span style={{ color: '#f97316' }}>{high !== null ? high : '—'}</span>
              &nbsp;|&nbsp; mid = <span style={{ color: '#a78bfa' }}>{mid !== null ? mid : '—'}</span>
            </div>
            <div>Comparisons: <span style={{ color: '#818cf8' }}>{comparisonCount}</span></div>
          </div>
        </div>

        <div style={card}>
          <p style={cardLabel}>Array — sorted</p>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', minHeight: '9rem', flexWrap: 'wrap' }}>
            {values.map((value, index) => {
              const isLow = index === low;
              const isHigh = index === high;
              const isMid = index === mid;
              const isFound = index === foundIndex;
              const isEliminated = isPrepared && low !== null && high !== null && (index < low || index > high) && !isFound;

              let bg = 'var(--bg-elevated)';
              let borderColor = 'var(--border-default)';
              let textColor = 'var(--text-secondary)';
              let labelColor = '#475569';

              if (isEliminated) { bg = 'var(--bg-base)'; borderColor = 'var(--bg-elevated)'; textColor = 'var(--border-default)'; }
              if (isLow && !isFound)  { borderColor = '#3b82f6'; }
              if (isHigh && !isFound) { borderColor = '#f97316'; }
              if (isMid && !isFound)  { bg = '#312e81'; borderColor = '#a78bfa'; textColor = '#e0e7ff'; }
              if (isFound)            { bg = '#14532d'; borderColor = '#16a34a'; textColor = '#86efac'; }

              return (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                  <div style={{ fontSize: '0.6rem', height: '0.9rem', color: isMid ? '#a78bfa' : 'transparent', fontWeight: '700' }}>
                    {isMid ? 'mid' : '·'}
                  </div>
                  <div
                    style={{
                      width: '2.75rem',
                      height: (value * 3 + 20) + 'px',
                      background: bg,
                      borderRadius: '0.4rem 0.4rem 0 0',
                      border: '1px solid ' + borderColor,
                      transition: 'all 0.25s ease',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                      paddingBottom: '4px',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', color: textColor, fontWeight: '600' }}>{value}</span>
                  </div>
                  <span style={{ fontSize: '0.6rem', color: labelColor }}>{index}</span>
                  <div style={{ fontSize: '0.6rem', height: '0.9rem', color: isLow && isHigh ? '#fbbf24' : isLow ? '#60a5fa' : isHigh ? '#f97316' : 'transparent', fontWeight: '700' }}>
                    {isLow && isHigh ? 'L/H' : isLow ? 'L' : isHigh ? 'H' : '·'}
                  </div>
                  {isFound && (
                    <div style={{ fontSize: '0.6rem', color: '#4ade80', fontWeight: '700' }}>✓</div>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: '1.1rem', display: 'flex', gap: '1.25rem', fontSize: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ color: '#60a5fa' }}>L = low</span>
            <span style={{ color: '#f97316' }}>H = high</span>
            <span style={{ color: '#a78bfa' }}>mid = checked element</span>
            <span style={{ color: 'var(--border-default)' }}>faded = eliminated half</span>
            <span style={{ color: '#4ade80' }}>✓ = found</span>
          </div>
        </div>

        <div style={card}>
          <p style={cardLabel}>Steps</p>
          {history.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: '#475569' }}>Prepare a search to see each decision here.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              {history.map((item) => (
                <p key={item.id} style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', borderLeft: '2px solid #334155', paddingLeft: '0.5rem', lineHeight: 1.6 }}>
                  {item.text}
                </p>
              ))}
            </div>
          )}
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>

        <div style={card}>
          <p style={cardLabel}>How binary search works</p>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
            Binary search only works on a <strong style={{ color: 'var(--text-primary)' }}>sorted array</strong>.
            It picks the <strong style={{ color: '#a78bfa' }}>middle element</strong> and compares it to the target.
            If the target is smaller, discard the right half. If larger, discard the left half.
            Each step halves the search space — making it dramatically faster than linear search for large arrays.
          </p>
          <div style={{ marginTop: '0.85rem', display: 'flex', gap: '1.5rem', fontSize: '0.78rem', flexWrap: 'wrap' }}>
            <span style={{ color: 'var(--text-muted)' }}>Best: <span style={{ color: '#34d399' }}>O(1)</span></span>
            <span style={{ color: 'var(--text-muted)' }}>Worst: <span style={{ color: '#fbbf24' }}>O(log n)</span></span>
            <span style={{ color: 'var(--text-muted)' }}>Average: <span style={{ color: '#fbbf24' }}>O(log n)</span></span>
            <span style={{ color: 'var(--text-muted)' }}>Space: <span style={{ color: '#60a5fa' }}>O(1)</span></span>
          </div>
          <div style={{ marginTop: '0.85rem', padding: '0.75rem', borderRadius: '0.5rem', background: 'var(--bg-base)', border: '1px solid #1e293b', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Example — </strong>
            Searching 100 items with linear search needs up to 100 checks.
            Binary search needs at most <span style={{ color: '#a78bfa' }}>7 checks</span> (log₂ 100 ≈ 7).
          </div>
        </div>

        <div style={card}>
          <p style={cardLabel}>Pseudocode</p>
          <div style={{ fontFamily: 'monospace', fontSize: '0.78rem', lineHeight: 1.9 }}>
            {[
              'low = 0, high = n - 1',
              'while low <= high:',
              '  mid = (low + high) / 2',
              '  if A[mid] == target: return mid',
              '  if A[mid] < target:  low = mid + 1',
              '  else:                high = mid - 1',
              'return -1  // not found',
            ].map((line, index) => {
              const isActive = activePseudoLine !== null && index === activePseudoLine;
              return (
                <div
                  key={index}
                  style={{
                    background: isActive ? 'var(--bg-elevated)' : 'transparent',
                    color: isActive ? '#818cf8' : '#475569',
                    padding: '1px 6px',
                    borderRadius: '3px',
                    borderLeft: isActive ? '2px solid #818cf8' : '2px solid transparent',
                  }}
                >
                  {line}
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}

export default BinarySearchVisualizer;
