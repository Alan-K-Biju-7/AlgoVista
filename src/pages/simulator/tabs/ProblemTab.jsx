export default function ProblemTab({ activeSection, openTab }) {
  return (
    <div className="simulator-problem-layout">
      <article className="simulator-problem-hero">
        <p className="simulator-info-card__label">Practice problem</p>
        <h3 className="simulator-problem-hero__title">{activeSection.problem.title}</h3>
        <p className="simulator-problem-hero__body">{activeSection.problem.statement}</p>

        <div className="simulator-inline-actions">
          <button
            type="button"
            className="simulator-journey-btn simulator-journey-btn--ghost"
            onClick={() => openTab('overview', 'Returned from problem to overview')}
          >
            Back to concept
          </button>
          <button
            type="button"
            className="simulator-journey-btn simulator-journey-btn--primary"
            style={{ background: activeSection.color, borderColor: activeSection.color }}
            onClick={() => openTab('editor', 'Moved from problem to editor')}
          >
            Solve in editor
          </button>
        </div>
      </article>

      <div className="simulator-panel-grid simulator-panel-grid--problem">
        <article className="simulator-info-card">
          <p className="simulator-info-card__label">Constraints</p>
          <ul className="simulator-bullet-list">
            {activeSection.problem.constraints.map((item) => (
              <li key={item} className="simulator-bullet-list__item">
                <span className="simulator-bullet-list__dot" style={{ background: activeSection.color }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="simulator-info-card">
          <p className="simulator-info-card__label">Hints</p>
          <ul className="simulator-bullet-list">
            {activeSection.problem.hints.map((item) => (
              <li key={item} className="simulator-bullet-list__item">
                <span className="simulator-bullet-list__dot" style={{ background: activeSection.color }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="simulator-info-card simulator-info-card--wide">
          <p className="simulator-info-card__label">Examples</p>
          <div className="simulator-example-stack">
            {activeSection.problem.examples.map((example) => (
              <div key={example} className="simulator-example-card">
                {example}
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
