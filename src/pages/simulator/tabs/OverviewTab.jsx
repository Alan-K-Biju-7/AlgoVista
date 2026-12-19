export default function OverviewTab({ activeSection, openTab }) {
  return (
    <div className="simulator-overview-stack">
      <div className="simulator-panel-grid">
        <article className="simulator-info-card">
          <p className="simulator-info-card__label">Learning outcome</p>
          <h3 className="simulator-info-card__title">{activeSection.label}</h3>
          <p className="simulator-info-card__body">{activeSection.outcome}</p>
        </article>

        <article className="simulator-info-card">
          <p className="simulator-info-card__label">Difficulty</p>
          <h3 className="simulator-info-card__title">{activeSection.difficulty}</h3>
          <p className="simulator-info-card__body">
            Start here to build intuition before moving into timed problem solving.
          </p>
        </article>
      </div>

      <div className="simulator-panel-grid simulator-panel-grid--meta">
        <article className="simulator-info-card">
          <p className="simulator-info-card__label">Prerequisite</p>
          <p className="simulator-info-card__body">{activeSection.prerequisite}</p>
        </article>

        <article className="simulator-info-card">
          <p className="simulator-info-card__label">Common pattern</p>
          <p className="simulator-info-card__body">{activeSection.pattern}</p>
        </article>

        <article className="simulator-info-card simulator-info-card--wide">
          <p className="simulator-info-card__label">Example prompt</p>
          <p className="simulator-info-card__body">{activeSection.examplePrompt}</p>
        </article>
      </div>

      <article className="simulator-info-card">
        <p className="simulator-info-card__label">How to use this module</p>
        <p className="simulator-info-card__body">
          First inspect the state changes, then step through operations slowly, and only after that
          move into code-writing mode. This keeps the visual model and the implementation model aligned.
        </p>

        <div className="simulator-inline-actions">
          <button
            type="button"
            className="simulator-journey-btn simulator-journey-btn--ghost"
            onClick={() => openTab('problem', 'Jumped from overview to problem')}
          >
            Read problem
          </button>
          <button
            type="button"
            className="simulator-journey-btn simulator-journey-btn--primary"
            style={{ background: activeSection.color, borderColor: activeSection.color }}
            onClick={() => openTab('editor', 'Started coding from overview')}
          >
            Start coding
          </button>
        </div>
      </article>
    </div>
  );
}
