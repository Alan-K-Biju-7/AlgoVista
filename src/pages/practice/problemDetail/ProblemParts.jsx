import HintSystem from '../HintSystem';

export function EditorModuleLoading({ height = 360 }) {
  return (
    <div className="code-editor-frame editor-module-loading" style={{ height }} role="status" aria-live="polite">
      <span>Loading professional editor…</span>
    </div>
  );
}

export const DIFF_COLOR = { Easy: '#00d4aa', Medium: '#f5a623', Hard: '#ff6b6b' };

export function Badge({ children, color }) {
  return (
    <span
      style={{
        padding: '0.18rem 0.6rem',
        borderRadius: '999px',
        fontSize: '0.72rem',
        fontWeight: 800,
        color,
        background: `${color}16`,
        border: `1px solid ${color}45`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

export function SectionLabel({ children }) {
  return (
    <p
      style={{
        fontSize: '0.68rem',
        fontWeight: 900,
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        color: 'var(--text-muted)',
        marginBottom: '0.6rem',
      }}
    >
      {children}
    </p>
  );
}

export function LearningRail({ tab, topicColor, solved }) {
  const steps = [
    ['story', 'Story'],
    ['visual', 'Visual'],
    ['editor', 'Code'],
    ['trace', 'Trace'],
    ['solution', 'Review'],
  ];

  return (
    <div className="learning-rail" style={{ borderColor: `${topicColor}34`, '--rail-steps': steps.length }}>
      {steps.map(([id, label], index) => {
        const active = tab === id;
        const complete = solved || steps.findIndex(([stepId]) => stepId === tab) > index;
        return (
          <div
            key={`${id}-${label}`}
            className={active ? 'is-active' : complete ? 'is-complete' : ''}
            style={active || complete ? { borderColor: `${topicColor}65`, color: topicColor } : null}
          >
            <span>{index + 1}</span>
            <b>{label}</b>
          </div>
        );
      })}
    </div>
  );
}

export function CompletionPanel({ allPass, topicColor, nextProblem, onNextProblem, onReviewVisual }) {
  if (!allPass) return null;

  return (
    <div className="completion-panel" style={{ borderColor: `${topicColor}45` }}>
      <div>
        <p style={{ color: topicColor }}>Mission cleared</p>
        <h3>Tests are green. Lock the mental model before moving on.</h3>
      </div>
      <div>
        <button
          type="button"
          onClick={onReviewVisual}
          style={{
            background: `${topicColor}16`,
            borderColor: `${topicColor}55`,
            color: topicColor,
            fontWeight: 850,
          }}
        >
          Review Visual
        </button>
        {nextProblem && (
          <button
            type="button"
            onClick={onNextProblem}
            style={{
              background: topicColor,
              borderColor: topicColor,
              color: '#031a14',
              fontWeight: 900,
            }}
          >
            Next: {nextProblem.title}
          </button>
        )}
      </div>
    </div>
  );
}

export function MiniVisual({ type, color }) {
  const accent = color || '#00d4aa';
  const cellStyle = {
    minWidth: '2.25rem',
    height: '2.15rem',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '0.4rem',
    border: `1px solid ${accent}45`,
    background: `${accent}12`,
    color: 'var(--text-primary)',
    fontFamily: 'SF Mono, Fira Code, monospace',
    fontSize: '0.82rem',
    fontWeight: 800,
  };

  if (type === 'hashmap' || type === 'hashset') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        {[
          ['need', '7'],
          ['seen', '2'],
          ['hit', '9'],
          ['return', '[0,1]'],
        ].map(([k, v]) => (
          <div
            key={k}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.55rem 0.65rem',
              borderRadius: '0.45rem',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
              fontSize: '0.78rem',
            }}
          >
            <span className="mono" style={{ color: accent }}>{k}</span>
            <span className="mono" style={{ color: 'var(--text-primary)' }}>{v}</span>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'stack') {
    return (
      <div style={{ display: 'grid', gap: '0.45rem', justifyItems: 'center' }}>
        {[')', ']', '}'].map((item, index) => (
          <div
            key={item}
            style={{
              ...cellStyle,
              width: '62%',
              opacity: 1 - index * 0.15,
            }}
          >
            {item}
          </div>
        ))}
        <span className="mono" style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>top</span>
      </div>
    );
  }

  if (type === 'linked-list') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
        {[1, 2, 3, 4].map((item, index) => (
          <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span style={cellStyle}>{item}</span>
            {index < 3 && <span style={{ color: accent, fontWeight: 900 }}>→</span>}
          </div>
        ))}
      </div>
    );
  }

  if (type === 'tree' || type === 'heap') {
    return (
      <div style={{ display: 'grid', justifyItems: 'center', gap: '0.45rem' }}>
        <span style={cellStyle}>4</span>
        <div style={{ display: 'flex', gap: '2.2rem' }}>
          <span style={cellStyle}>2</span>
          <span style={cellStyle}>7</span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {[1, 3, 6, 9].map((item) => <span key={item} style={cellStyle}>{item}</span>)}
        </div>
      </div>
    );
  }

  if (type === 'graph') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.7rem', alignItems: 'center' }}>
        {['A', 'B', 'C', 'D', 'E', 'F'].map((node, index) => (
          <div
            key={node}
            style={{
              width: '2.6rem',
              height: '2.6rem',
              borderRadius: '50%',
              border: `1px solid ${index < 4 ? accent : 'var(--border-default)'}`,
              background: index < 4 ? `${accent}14` : 'var(--bg-surface)',
              color: index < 4 ? accent : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
            }}
          >
            {node}
          </div>
        ))}
      </div>
    );
  }

  if (type === 'dp') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 2.1rem)', gap: '0.35rem' }}>
        {Array.from({ length: 20 }).map((_, index) => (
          <span
            key={index}
            style={{
              ...cellStyle,
              minWidth: '2.1rem',
              height: '1.85rem',
              background: index % 4 === 0 ? `${accent}22` : 'var(--bg-surface)',
              color: index % 4 === 0 ? accent : 'var(--text-muted)',
              fontSize: '0.7rem',
            }}
          >
            {index % 4 === 0 ? index / 4 + 1 : ''}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
      {[2, 7, 11, 15].map((item, index) => (
        <div key={item} style={{ display: 'grid', justifyItems: 'center', gap: '0.25rem' }}>
          <span style={cellStyle}>{item}</span>
          <span className="mono" style={{ color: index < 2 ? accent : 'var(--text-faint)', fontSize: '0.68rem' }}>
            {index === 0 ? 'L' : index === 1 ? 'R' : ''}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ProblemBrief({ problem, topicColor, compact = false, revealPattern = true }) {
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div>
        <SectionLabel>Problem</SectionLabel>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', lineHeight: 1.75 }}>
          {problem.description}
        </p>
      </div>

      {revealPattern && <div
        style={{
          padding: '0.85rem',
          borderRadius: '0.6rem',
          background: `${topicColor}0d`,
          border: `1px solid ${topicColor}30`,
        }}
      >
        <SectionLabel>Core Pattern</SectionLabel>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.65 }}>
          {problem.pattern_explanation}
        </p>
      </div>}

      {revealPattern && <div>
        <SectionLabel>Visual Model</SectionLabel>
        <div
          style={{
            padding: '0.95rem',
            borderRadius: '0.6rem',
            border: '1px solid var(--border-default)',
            background: 'var(--bg-card)',
            minHeight: '8.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MiniVisual type={problem.viz} color={topicColor} />
        </div>
      </div>}

      <div>
          <SectionLabel>Examples</SectionLabel>
          {problem.examples.map((ex, i) => (
            <div
              key={i}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-default)',
                borderRadius: '0.5rem',
                padding: '0.75rem',
                marginBottom: '0.5rem',
                fontSize: '0.8rem',
              }}
            >
              <div style={{ color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                Input:{' '}
                <span style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                  {ex.input}
                </span>
              </div>
              <div style={{ color: 'var(--text-muted)', marginBottom: ex.explanation ? '0.25rem' : 0 }}>
                Output:{' '}
                <span style={{ color: '#00d4aa', fontFamily: 'monospace' }}>
                  {ex.output}
                </span>
              </div>
              {ex.explanation ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                  {ex.explanation}
                </div>
              ) : null}
            </div>
          ))}
      </div>

      {!compact && <HintSystem hints={problem.hints} />}
    </div>
  );
}
