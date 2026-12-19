import { Suspense } from 'react';
import { EDITOR_LANGUAGES } from '../sections';

// The editor and visual tabs share the resizable split between code and lab.
export default function EditorAndVisualTab({ activeSection, openTab, sessionState, editorLanguage, setEditorLanguage, editorNotice, setEditorNotice, editorCode, splitRatio, isDraggingSplit, splitContainerRef, startSplitDrag, stopSplitDrag, handleSplitKeyDown, updateSplitFromClientX, ActiveComponent, activeTab }) {
  if (activeTab === 'editor') {
    return (
      <div className="simulator-editor-layout">
        <div className="simulator-editor-shell">
          <div className="simulator-editor-toolbar">
            <div className="simulator-editor-toolbar__left">
              <p className="simulator-info-card__label">Editor</p>
              <div className="simulator-language-switcher">
                {EDITOR_LANGUAGES.map((lang) => {
                  const isActive = lang === editorLanguage;
                  const label =
                    lang === 'javascript' ? 'JavaScript' : lang === 'python' ? 'Python' : 'C++';

                  return (
                    <button
                      key={lang}
                      type="button"
                      className={`simulator-language-pill ${isActive ? 'is-active' : ''}`}
                      onClick={() => setEditorLanguage(lang)}
                      style={{
                        borderColor: isActive ? `${activeSection.color}33` : 'var(--border-subtle)',
                        background: isActive ? `${activeSection.color}14` : 'transparent',
                        color: isActive ? activeSection.color : 'var(--text-muted)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="simulator-editor-actions">
              <button
                type="button"
                className="simulator-action-btn simulator-action-btn--ghost"
                onClick={() => {
                  setEditorLanguage('javascript');
                  setEditorNotice({
                    title: 'Template reset',
                    body: `Restored the JavaScript starter for ${activeSection.label}.`,
                  });
                }}
              >
                Reset
              </button>
              <button
                type="button"
                className="simulator-action-btn simulator-action-btn--ghost"
                onClick={() => {
                  setEditorNotice({
                    title: 'Why this works',
                    body: `${activeSection.coachTip} Start with: ${activeSection.starterPlan.join(' -> ')}.`,
                  });
                }}
              >
                Explain
              </button>
              <button
                type="button"
                className="simulator-action-btn simulator-action-btn--primary"
                style={{
                  background: activeSection.color,
                  borderColor: activeSection.color,
                }}
                onClick={() => openTab('visualize', 'Opened visualizer from editor')}
              >
                Open in visualize
              </button>
            </div>
          </div>

          {editorNotice && (
            <div
              className="simulator-editor-notice"
              aria-live="polite"
              style={{ borderColor: `${activeSection.color}35` }}
            >
              <b style={{ color: activeSection.color }}>{editorNotice.title}</b>
              <span>{editorNotice.body}</span>
            </div>
          )}

          <div className="simulator-editor-window">
            <div className="simulator-editor-window__gutter">
              {editorCode.split('\n').map((_, idx) => (
                <span key={idx + 1}>{idx + 1}</span>
              ))}
            </div>
            <pre className="simulator-editor-window__code">{editorCode}</pre>
          </div>

          <div className="simulator-editor-footer">
            <div className="simulator-editor-footer__meta">
              <span className="simulator-editor-footer__pill">{editorLanguage}</span>
              <span className="simulator-editor-footer__text">
                Topic: {activeSection.label}
              </span>
              <span className="simulator-editor-footer__text">
                Goal: {activeSection.problem.title}
              </span>
            </div>

            <button
              type="button"
              className="simulator-journey-btn simulator-journey-btn--ghost"
              onClick={() => openTab('problem', 'Returned from editor to problem')}
            >
              Re-read problem
            </button>
          </div>
        </div>

        <aside className="simulator-editor-sidepanel">
          <article className="simulator-info-card">
            <p className="simulator-info-card__label">Current goal</p>
            <h3 className="simulator-info-card__title">{activeSection.problem.title}</h3>
            <p className="simulator-info-card__body">{activeSection.coachTip}</p>
          </article>

          <article className="simulator-info-card">
            <p className="simulator-info-card__label">Expected approach</p>
            <ul className="simulator-bullet-list">
              {activeSection.starterPlan.map((item) => (
                <li key={item} className="simulator-bullet-list__item">
                  <span className="simulator-bullet-list__dot" style={{ background: activeSection.color }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="simulator-info-card">
            <p className="simulator-info-card__label">Mock output</p>
            <div className="simulator-console">
              <div className="simulator-console__line">
                <span className="simulator-console__prompt">&gt;</span>
                <span>Prepared {activeSection.label} starter in {editorLanguage}</span>
              </div>
              <div className="simulator-console__line">
                <span className="simulator-console__prompt">&gt;</span>
                <span>Use Open in visualize to inspect the same topic interactively</span>
              </div>
              <div className="simulator-console__line simulator-console__line--muted">
                <span className="simulator-console__prompt">&gt;</span>
                <span>Shared session keeps your current topic and language in view</span>
              </div>
            </div>
          </article>
        </aside>
      </div>
    );
  }

  return (
    <div
      ref={splitContainerRef}
      className={`simulator-split-workspace ${isDraggingSplit ? 'is-dragging' : ''}`}
      onMouseMove={(event) => {
        if (isDraggingSplit) {
          updateSplitFromClientX(event.clientX);
        }
      }}
      onMouseUp={stopSplitDrag}
      onMouseLeave={stopSplitDrag}
    >
      <aside className="simulator-practice-panel" style={{ width: `${splitRatio}%` }}>
        <div className="simulator-practice-panel__block">
          <p className="simulator-info-card__label">Practice focus</p>
          <h3 className="simulator-practice-panel__title">{activeSection.examplePrompt}</h3>
          <p className="simulator-practice-panel__body">
            Use the visualizer on the right while thinking through the prompt on the left. This is the bridge
            between concept learning and actual interview-style problem solving.
          </p>
        </div>

        <div className="simulator-practice-panel__block">
          <p className="simulator-info-card__label">Coach tip</p>
          <p className="simulator-practice-panel__body">{activeSection.coachTip}</p>
        </div>

        <div className="simulator-practice-panel__block">
          <p className="simulator-info-card__label">Starter plan</p>
          <ul className="simulator-checklist">
            {activeSection.starterPlan.map((step) => (
              <li key={step} className="simulator-checklist__item">
                <span className="simulator-checklist__dot" style={{ background: activeSection.color }} />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="simulator-practice-panel__block">
          <p className="simulator-info-card__label">Session context</p>
          <div className="simulator-session-mini">
            <span className="simulator-session-mini__pill">{editorLanguage}</span>
            <span className="simulator-session-mini__text">{activeSection.problem.title}</span>
          </div>
          <button
            type="button"
            className="simulator-journey-btn simulator-journey-btn--ghost"
            onClick={() => openTab('editor', 'Returned from visualizer to editor')}
          >
            Back to editor
          </button>
        </div>
      </aside>

      <div
        className="simulator-splitter"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize practice and visualizer panels"
        aria-valuemin={24}
        aria-valuemax={52}
        aria-valuenow={Math.round(splitRatio)}
        tabIndex={0}
        onMouseDown={startSplitDrag}
        onKeyDown={handleSplitKeyDown}
      >
        <span className="simulator-splitter__grip" />
      </div>

      <div className="simulator-visual-card simulator-visual-card--split">
        <div className="simulator-visual-card__head">
          <div>
            <p className="simulator-info-card__label">Visualizer</p>
            <h3 className="simulator-visual-card__title">{activeSection.label} state view</h3>
          </div>
          <span
            className="simulator-visual-card__badge"
            style={{
              background: `${activeSection.color}14`,
              borderColor: `${activeSection.color}33`,
              color: activeSection.color,
            }}
          >
            Live module
          </span>
        </div>

        <div className="simulator-visual-context">
          <div className="simulator-visual-context__block">
            <span className="simulator-visual-context__label">Tracking</span>
            <span className="simulator-visual-context__value">{activeSection.problem.title}</span>
          </div>
          <div className="simulator-visual-context__block">
            <span className="simulator-visual-context__label">Language</span>
            <span className="simulator-visual-context__value">{editorLanguage}</span>
          </div>
          <div className="simulator-visual-context__block">
            <span className="simulator-visual-context__label">Flow</span>
            <span className="simulator-visual-context__value">{sessionState.sourceAction}</span>
          </div>
        </div>

        <div className="simulator-visualize-pane">
          <Suspense fallback={<p className="simulator-loading" role="status">Loading the {activeSection.label} lab…</p>}>
            <ActiveComponent />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
