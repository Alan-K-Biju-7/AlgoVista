import { useId, useMemo, useState } from 'react';
import { LEVELS, buildExplanationLayers, readLevel, saveLevel } from './explanationLayers';

export default function ExplanationLevels({ problem, color = 'var(--accent)' }) {
  const layers = useMemo(() => buildExplanationLayers(problem), [problem]);
  const [level, setLevel] = useState(() => readLevel());
  const id = useId();
  const index = LEVELS.findIndex((l) => l.id === level);
  const layer = layers[level];

  const choose = (next) => {
    setLevel(next);
    saveLevel(next);
  };

  return (
    <section className="explain-levels" aria-labelledby={`${id}-title`} style={{ '--explain-color': color }}>
      <div className="explain-levels__head">
        <h3 id={`${id}-title`}>Explain it</h3>
        <label className="explain-levels__slider">
          <span className="sr-only">Explanation depth</span>
          <input
            type="range"
            min={0}
            max={LEVELS.length - 1}
            step={1}
            value={index}
            aria-valuetext={LEVELS[index].label}
            onChange={(e) => choose(LEVELS[Number(e.target.value)].id)}
          />
        </label>
      </div>
      <div className="explain-levels__tabs" role="tablist" aria-label="Explanation depth">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            type="button"
            role="tab"
            aria-selected={l.id === level}
            className={l.id === level ? 'is-active' : ''}
            onClick={() => choose(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className="explain-levels__body" role="tabpanel" aria-label={LEVELS[index].label}>
        <h4>{layer.title}</h4>
        {layer.paragraphs?.map((p) => <p key={p}>{p}</p>)}
        {layer.example && (
          <p className="explain-levels__example">
            For example: <code>{layer.example.input}</code> → <code>{layer.example.output}</code>
          </p>
        )}
        {layer.steps && (
          <ol>{layer.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        )}
        {layer.facts && (
          <dl className="explain-levels__facts">
            {layer.facts.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        )}
        {layer.script && (
          <blockquote className="explain-levels__script">
            <strong>Say it in 30 seconds:</strong> {layer.script}
          </blockquote>
        )}
        {layer.takeaway && <p className="explain-levels__takeaway">{layer.takeaway}</p>}
      </div>
    </section>
  );
}
