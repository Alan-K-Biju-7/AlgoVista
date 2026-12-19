import { useEffect, useMemo, useState } from 'react';
import usePrediction from '../shared/prediction/usePrediction';
import PredictionPanel from '../shared/prediction/PredictionPanel';
import BellmanFordCanvas from './BellmanFordCanvas';
import BellmanFordControls from './BellmanFordControls';
import BellmanFordDistPanel from './BellmanFordDistPanel';
import BellmanFordPathPanel from './BellmanFordPathPanel';
import BellmanFordNegCycleAlert from './BellmanFordNegCycleAlert';
import BellmanFordHistory from './BellmanFordHistory';
import BellmanFordInfo from './BellmanFordInfo';
import BellmanFordIterTable from './BellmanFordIterTable';
import BellmanFordEdgeList from './BellmanFordEdgeList';
import { generateBellmanFordSteps } from './bellmanFordSteps';
import { reconstructPath } from './bellmanFordLogic';
import { PRESET_GRAPHS, addDirectedEdge } from './bellmanFordData';

const PRESET_OPTIONS = [
  { id: 'default', label: 'Mixed weights' },
  { id: 'simple', label: 'Small graph' },
  { id: 'negCycle', label: 'Negative cycle' },
];

// Nodes reachable from any edge that still relaxes after V-1 passes have no
// defined shortest distance.
function nodesAffectedByCycle(edges, negCycleEdgeIds) {
  const affected = new Set();
  const queue = edges.filter((e) => negCycleEdgeIds.includes(e.id)).map((e) => e.to);
  while (queue.length) {
    const id = queue.shift();
    if (affected.has(id)) continue;
    affected.add(id);
    edges.forEach((e) => { if (e.from === id) queue.push(e.to); });
  }
  return [...affected];
}

export default function BellmanFordVisualizer() {
  const [presetId, setPresetId] = useState('default');
  const [nodes, setNodes] = useState(PRESET_GRAPHS.default.nodes);
  const [edges, setEdges] = useState(PRESET_GRAPHS.default.edges);
  const [source, setSource] = useState(PRESET_GRAPHS.default.nodes[0].id);
  const [edgeForm, setEdgeForm] = useState({ from: '', to: '', weight: '' });
  const [edgeMessage, setEdgeMessage] = useState('');
  const [speed, setSpeed] = useState(1000);
  const [isPlaying, setIsPlaying] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  const steps = useMemo(() => generateBellmanFordSteps(nodes, edges, source), [nodes, edges, source]);
  const safeStepIdx = Math.min(stepIdx, Math.max(steps.length - 1, 0));
  const currentStep = steps[safeStepIdx] || null;
  const prediction = usePrediction('bellman-ford');
  const nextQuestion = () => {
    const next = steps[safeStepIdx + 1];
    if (!next || !['relax', 'no_relax'].includes(next.phase)) return null;
    const edge = edges.find((e) => e.id === next.activeEdge);
    if (!edge || !Number.isFinite(next.dist[edge.from])) return null;
    const fmt = (d) => (Number.isFinite(d) ? d : '∞');
    return {
      prompt: `Round ${next.iteration}: edge ${edge.from} → ${edge.to} (weight ${edge.weight}). dist[${edge.from}] = ${fmt(next.dist[edge.from])}, dist[${edge.to}] = ${fmt(next.dist[edge.to])}. Does it relax?`,
      options: [{ key: 'relax', label: 'Yes, update' }, { key: 'no_relax', label: 'No change' }],
      answer: next.phase,
      explain: `${next.dist[edge.from]} + ${edge.weight} = ${next.dist[edge.from] + edge.weight}.`,
    };
  };
  const totalIterations = Math.max(nodes.length - 1, 0);

  useEffect(() => {
    setStepIdx(0);
    setIsPlaying(false);
  }, [steps]);

  useEffect(() => {
    if (!isPlaying || steps.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speed);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, steps.length]);

  const activeEdge = useMemo(
    () => edges.find((e) => e.id === currentStep?.activeEdge) || null,
    [edges, currentStep]
  );

  const negCycleEdges = useMemo(() => currentStep?.negCycleEdges || [], [currentStep]);
  const isDone = currentStep?.phase === 'done';
  const hasNegativeCycle = negCycleEdges.length > 0;
  const affectedNodes = useMemo(
    () => (hasNegativeCycle ? nodesAffectedByCycle(edges, negCycleEdges) : []),
    [edges, negCycleEdges, hasNegativeCycle]
  );

  const paths = useMemo(() => {
    if (!currentStep) return {};
    const result = {};
    nodes.forEach((node) => {
      if (affectedNodes.includes(node.id)) return;
      const path = reconstructPath(currentStep.prev, source, node.id);
      if (path.length) result[node.id] = path;
    });
    return result;
  }, [currentStep, nodes, source, affectedNodes]);

  // One row per completed pass: the classic Bellman-Ford iteration table.
  const iterationSteps = useMemo(
    () => steps.filter((s) => s.phase === 'init' || s.phase === 'iter_end'),
    [steps]
  );
  const visibleIterationSteps = iterationSteps.filter((s) => steps.indexOf(s) <= safeStepIdx);

  const historyItems = useMemo(
    () => steps.slice(0, safeStepIdx + 1)
      .filter((s) => s.phase !== 'no_relax' && s.phase !== 'neg_check')
      .map((s, index) => ({
        id: index,
        message: s.message,
        type: s.phase === 'neg_cycle_found' || (s.phase === 'done' && s.negCycleEdges.length) ? 'warning'
          : s.phase === 'updated' ? 'success' : 'info',
      })),
    [steps, safeStepIdx]
  );

  const loadPreset = (id) => {
    const preset = PRESET_GRAPHS[id];
    setPresetId(id);
    setNodes(preset.nodes);
    setEdges(preset.edges);
    setSource(preset.nodes[0].id);
    setEdgeMessage('');
  };

  const handleAddEdge = (event) => {
    event.preventDefault();
    const weight = Number(edgeForm.weight);
    if (edgeForm.weight.trim() === '' || !Number.isFinite(weight)) {
      setEdgeMessage('Enter a finite number for the weight.');
      return;
    }
    const next = addDirectedEdge(edges, nodes, edgeForm.from, edgeForm.to, edgeForm.weight);
    if (next === edges) {
      setEdgeMessage('Edge not added: use two different existing nodes and an edge that does not exist yet.');
      return;
    }
    setEdges(next);
    setEdgeForm({ from: '', to: '', weight: '' });
    setEdgeMessage(`Added ${edgeForm.from.toUpperCase()} → ${edgeForm.to.toUpperCase()} (w=${weight}).`);
  };

  const handleRemoveEdge = (edgeId) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    setEdgeMessage('Edge removed.');
  };

  return (
    <div style={pageStyle} className="bellmanford-visualizer">
      <div style={stackStyle}>
        <div style={toolbarStyle}>
          <label style={fieldStyle}>
            <span style={labelStyle}>Graph</span>
            <select value={presetId} onChange={(e) => loadPreset(e.target.value)} aria-label="Bellman-Ford example graph">
              {PRESET_OPTIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <label style={fieldStyle}>
            <span style={labelStyle}>Source</span>
            <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source node">
              {nodes.map((n) => <option key={n.id} value={n.id}>{n.id}</option>)}
            </select>
          </label>
          <form onSubmit={handleAddEdge} style={edgeFormStyle} aria-label="Add a directed edge">
            <span style={labelStyle}>Add edge</span>
            <input value={edgeForm.from} onChange={(e) => setEdgeForm((f) => ({ ...f, from: e.target.value.toUpperCase() }))} placeholder="From" maxLength={3} aria-label="Edge from node" style={smallInputStyle} />
            <input value={edgeForm.to} onChange={(e) => setEdgeForm((f) => ({ ...f, to: e.target.value.toUpperCase() }))} placeholder="To" maxLength={3} aria-label="Edge to node" style={smallInputStyle} />
            <input value={edgeForm.weight} onChange={(e) => setEdgeForm((f) => ({ ...f, weight: e.target.value }))} placeholder="w" inputMode="numeric" aria-label="Edge weight" style={smallInputStyle} />
            <button type="submit">Add</button>
          </form>
          {edgeMessage ? <p role="status" style={edgeMessageStyle}>{edgeMessage}</p> : null}
        </div>

        <PredictionPanel prediction={prediction} />
        <BellmanFordControls
          isPlaying={isPlaying}
          onPlayPause={() => {
            if (safeStepIdx >= steps.length - 1) setStepIdx(0);
            setIsPlaying((prev) => !prev);
          }}
          onStep={() => {
            setIsPlaying(false);
            prediction.guard(nextQuestion(), () => setStepIdx((prev) => Math.min(prev + 1, steps.length - 1)));
          }}
          onReset={() => {
            setIsPlaying(false);
            setStepIdx(0);
          }}
          speed={speed}
          onSpeedChange={setSpeed}
          hasSteps={steps.length > 0}
          isFinished={safeStepIdx >= steps.length - 1}
          canStep={safeStepIdx < steps.length - 1}
        />

        <div style={statusBarStyle} aria-live="polite">
          <span style={statusPillStyle}>Step {safeStepIdx + 1} / {steps.length}</span>
          <span style={statusTextStyle}>{currentStep?.message}</span>
        </div>

        <BellmanFordNegCycleAlert
          hasNegativeCycle={isDone && hasNegativeCycle}
          cycleNodes={isDone ? affectedNodes : []}
          message={isDone && hasNegativeCycle
            ? `Nodes ${affectedNodes.join(', ')} are reachable from a negative cycle, so their shortest distance is undefined.`
            : ''}
          step={null}
        />

        <BellmanFordCanvas nodes={nodes} edges={edges} step={currentStep} activeEdge={activeEdge} source={source} />

        <div style={gridStyle}>
          <BellmanFordDistPanel distances={currentStep?.dist || {}} source={source} step={currentStep} />
          <BellmanFordPathPanel paths={paths} source={source} />
        </div>

        <BellmanFordIterTable steps={visibleIterationSteps} currentStepIndex={visibleIterationSteps.length - 1} currentIteration={currentStep?.iteration || 0} step={currentStep} />

        <div style={gridStyle}>
          <div>
            <BellmanFordEdgeList
              edges={edges}
              activeEdge={currentStep?.activeEdge}
              relaxedEdge={currentStep?.relaxedEdge}
              negCycleEdges={negCycleEdges}
              iteration={currentStep?.iteration || 0}
              totalIter={totalIterations}
            />
            {edges.length > 0 ? (
              <details style={removeEdgesStyle}>
                <summary>Remove an edge</summary>
                <div style={removeListStyle}>
                  {edges.map((e) => (
                    <button key={e.id} type="button" onClick={() => handleRemoveEdge(e.id)} aria-label={`Remove edge ${e.from} to ${e.to}`}>
                      {e.from}→{e.to} ({e.weight}) ✕
                    </button>
                  ))}
                </div>
              </details>
            ) : null}
          </div>
          <BellmanFordHistory history={historyItems} />
        </div>

        <BellmanFordInfo
          title="Bellman-Ford"
          complexity="O(VE)"
          supportsNegativeEdges
          detectsNegativeCycles
          description="Bellman-Ford relaxes every edge V−1 times, which finds shortest paths even with negative edge weights. One extra pass detects negative cycles: if any edge still improves a distance, some node is reachable from a negative cycle."
        />
      </div>
    </div>
  );
}

const toolbarStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px',
  alignItems: 'flex-end',
  padding: '12px 14px',
  borderRadius: '14px',
  background: 'var(--bg-card, #161b22)',
  border: '1px solid var(--border-color, rgba(255,255,255,0.08))',
};
const fieldStyle = { display: 'grid', gap: '4px' };
const labelStyle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted, #94a3b8)' };
const edgeFormStyle = { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' };
const smallInputStyle = { width: '56px' };
const edgeMessageStyle = { flexBasis: '100%', margin: 0, fontSize: '13px', color: 'var(--text-secondary, #cbd5e1)' };
const removeEdgesStyle = { marginTop: '8px', fontSize: '13px', color: 'var(--text-secondary, #cbd5e1)' };
const removeListStyle = { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' };

const pageStyle = {
  width: '100%',
};

const stackStyle = {
  display: 'grid',
  gap: '16px',
};

const statusBarStyle = {
  display: 'flex',
  gap: '12px',
  alignItems: 'center',
  flexWrap: 'wrap',
  padding: '12px 14px',
  borderRadius: '14px',
  background: 'var(--bg-card, #161b22)',
  border: '1px solid var(--border-color, rgba(255,255,255,0.08))',
};

const statusPillStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '30px',
  padding: '0 10px',
  borderRadius: '999px',
  background: 'rgba(245, 166, 35, 0.14)',
  color: '#f5a623',
  fontWeight: 800,
  fontSize: '12px',
};

const statusTextStyle = {
  color: 'var(--text-secondary, #cbd5e1)',
  fontSize: '14px',
};

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
  gap: '16px',
};
