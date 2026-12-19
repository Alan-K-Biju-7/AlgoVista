import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import TestResults from '../TestResults';
import LearningDebrief from '../LearningDebrief';
import { PRACTICE_LANGUAGES, getLanguage } from '../languageConfig';
import { readLocalString } from './storage';
import { EditorModuleLoading, CompletionPanel } from './ProblemParts';
import { CustomTestcasePanel } from './WorkspacePanels';

export const CodeEditor = lazy(() => import('../CodeEditor'));

export function EditorWorkspace({
  code,
  setCode,
  handleRun,
  handleCustomRun,
  handleTrace,
  onShowSolution,
  onReviewVisual,
  problem,
  results,
  topicColor,
  allPass,
  nextProblem,
  onNextProblem,
  language,
  onLanguageChange,
  onResetCode,
  practiceRecord,
  onReflect,
  isExecuting,
  onExplainFailure,
  tutorRequiresAuth,
  accountScope,
  testCases = problem.testCases || [],
  judgeSummary = '',
}) {
  const [consoleTab, setConsoleTab] = useState(results ? 'result' : 'testcase');
  const [fullscreen, setFullscreen] = useState(false);
  const [fontSize, setFontSize] = useState(() => Number(readLocalString('algovista.practice.editor-font-size', '13')) || 13);
  const workspaceRef = useRef(null);
  const fullscreenToggleRef = useRef(null);
  const editorId = useId();
  const workspaceId = `${editorId}-workspace`;
  const editorTitleId = `${editorId}-title`;
  const editorDescriptionId = `${editorId}-description`;
  const consoleId = `${editorId}-console`;
  const currentLanguage = getLanguage(language);
  const consoleTabs = [
    ['testcase', `Testcases ${testCases.length}`],
    ['custom', 'Custom case'],
    ['result', results ? `Result ${results.filter((result) => result.passed).length}/${results.length}` : 'Result'],
  ];

  useEffect(() => {
    if (results) setConsoleTab('result');
  }, [results]);

  useEffect(() => {
    try {
      window.localStorage.setItem('algovista.practice.editor-font-size', String(fontSize));
    } catch {
      // Editor preferences remain in memory when storage is unavailable.
    }
  }, [fontSize]);

  useEffect(() => {
    if (!fullscreen) return undefined;

    const workspace = workspaceRef.current;
    const focusBeforeOpen = fullscreenToggleRef.current;
    const isolatedSiblings = [];
    let branch = workspace;

    while (branch?.parentElement) {
      const parent = branch.parentElement;
      Array.from(parent.children).forEach((sibling) => {
        if (sibling === branch) return;
        isolatedSiblings.push({
          element: sibling,
          inert: sibling.hasAttribute('inert'),
          ariaHidden: sibling.getAttribute('aria-hidden'),
        });
        sibling.setAttribute('inert', '');
        sibling.setAttribute('aria-hidden', 'true');
      });
      branch = parent;
      if (parent === document.body) break;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    fullscreenToggleRef.current?.focus();

    const handleModalKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setFullscreen(false);
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = Array.from(workspace?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []);
      if (!focusable.length) {
        event.preventDefault();
        workspace?.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !workspace?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !workspace?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleModalKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleModalKeyDown, true);
      document.body.style.overflow = previousOverflow;
      isolatedSiblings.forEach(({ element, inert, ariaHidden }) => {
        if (!inert) element.removeAttribute('inert');
        if (ariaHidden === null) element.removeAttribute('aria-hidden');
        else element.setAttribute('aria-hidden', ariaHidden);
      });
      if (focusBeforeOpen?.isConnected) focusBeforeOpen.focus();
    };
  }, [fullscreen]);

  const activateConsoleTab = (nextTab) => setConsoleTab(nextTab);

  const handleConsoleTabKeyDown = (event, id) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activateConsoleTab(id);
      return;
    }

    const index = consoleTabs.findIndex(([tabId]) => tabId === id);
    const nextIndex = event.key === 'ArrowRight'
      ? (index + 1) % consoleTabs.length
      : event.key === 'ArrowLeft'
        ? (index - 1 + consoleTabs.length) % consoleTabs.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? consoleTabs.length - 1
            : null;
    if (nextIndex === null) return;
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll('[role="tab"]')[nextIndex]?.focus();
  };

  return (
    <div
      ref={workspaceRef}
      id={workspaceId}
      className={fullscreen ? 'coding-workspace is-fullscreen' : 'coding-workspace'}
      role={fullscreen ? 'dialog' : undefined}
      aria-modal={fullscreen ? 'true' : undefined}
      aria-labelledby={fullscreen ? editorTitleId : undefined}
      aria-describedby={fullscreen ? editorDescriptionId : undefined}
      tabIndex={fullscreen ? -1 : undefined}
    >
      <div className="editor-workspace-top">
        <div className="editor-title"><span className="editor-title__icon">&lt;/&gt;</span><div><b id={editorTitleId}>Code</b><small id={editorDescriptionId}>{fullscreen ? 'Focused coding workspace' : 'Write, run, improve'}</small></div></div>
        <div className="editor-workspace-pills" aria-label="Editor runtime">
          <label className="language-picker">
            <span className="practice-sr-only">Programming language</span>
            <select value={language} onChange={(event) => onLanguageChange(event.target.value)} aria-label="Programming language">
              {PRACTICE_LANGUAGES.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.version}</option>)}
            </select>
          </label>
          <span className={currentLanguage.runnable ? 'runtime-pill' : 'runtime-pill is-editor-only'}><i /> {currentLanguage.runnable ? 'Timed browser worker' : 'Editor only'}</span>
        </div>
      </div>
      <div className="editor-utilitybar">
        <div><button type="button" onClick={() => setFontSize((value) => Math.max(11, value - 1))} aria-label="Decrease editor font size">A−</button><span>{fontSize}px</span><button type="button" onClick={() => setFontSize((value) => Math.min(20, value + 1))} aria-label="Increase editor font size">A+</button></div>
        <div><button type="button" onClick={onResetCode}>Reset code</button><button ref={fullscreenToggleRef} type="button" aria-expanded={fullscreen} aria-controls={workspaceId} onClick={() => setFullscreen((value) => !value)}>{fullscreen ? 'Exit focus' : 'Expand editor'}</button></div>
      </div>
      {!currentLanguage.runnable && <div className="language-notice"><b>{currentLanguage.label} editing mode</b><span>A language-specific starter and independent draft are ready. Running this language needs a server-side judge that is not connected yet. Switch to JavaScript or Python to run and submit.</span></div>}
      <Suspense fallback={<EditorModuleLoading height={470} />}>
        <CodeEditor
          value={code}
          onChange={setCode}
          language={language}
          fontSize={fontSize}
          height="540px"
          minHeight={380}
          maxHeight={900}
          storageKey={`algovista:practice-editor:${problem.id}`}
        />
      </Suspense>
      <div className="editor-actionbar">
        <button
          type="button"
          onClick={() => handleRun('run')}
          disabled={!currentLanguage.runnable || isExecuting}
          aria-label="Run Tests"
          style={{
            padding: '0.55rem 1.05rem',
            borderRadius: '0.45rem',
            border: 'none',
            background: topicColor,
            color: '#031a14',
            fontWeight: 900,
          }}
        >
          <span className="action-icon">{isExecuting ? '…' : '▶'}</span> {isExecuting ? 'Running' : 'Run'}
        </button>
        <button
          type="button"
          onClick={() => handleRun('submit')}
          aria-label="Submit"
          disabled={!currentLanguage.runnable || isExecuting}
          className="editor-submit-button"
        >
          <span className="action-icon">✓</span> Submit
        </button>
        <button
          type="button"
          onClick={() => handleTrace()}
          aria-label="Trace my code step by step"
          disabled={!currentLanguage.runnable}
          style={{
            padding: '0.55rem 1.05rem',
            borderRadius: '0.45rem',
            border: `1px solid ${topicColor}55`,
            background: `${topicColor}16`,
            color: topicColor,
            fontWeight: 800,
          }}
        >
          Trace
        </button>
        <button
          type="button"
          onClick={onShowSolution}
          style={{
            padding: '0.55rem 1.05rem',
            borderRadius: '0.45rem',
            background: 'transparent',
            color: 'var(--text-secondary)',
            fontWeight: 750,
            border: '1px solid var(--border-default)',
          }}
        >
          Solution
        </button>
      </div>
      <section className="test-console">
        <div className="test-console__tabs" role="tablist" aria-label="Test console" aria-orientation="horizontal">
          {consoleTabs.map(([id, label]) => (
            <button
              key={id}
              id={`${consoleId}-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={consoleTab === id}
              aria-controls={`${consoleId}-panel-${id}`}
              tabIndex={consoleTab === id ? 0 : -1}
              className={consoleTab === id ? 'is-active' : ''}
              onClick={() => activateConsoleTab(id)}
              onKeyDown={(event) => handleConsoleTabKeyDown(event, id)}
            >
              {label}
            </button>
          ))}
        </div>
        {consoleTabs.filter(([id]) => id !== consoleTab).map(([id]) => (
          <div
            key={`inactive-console-panel-${id}`}
            id={`${consoleId}-panel-${id}`}
            role="tabpanel"
            aria-labelledby={`${consoleId}-tab-${id}`}
            tabIndex={-1}
            hidden
          />
        ))}
        <div
          id={`${consoleId}-panel-${consoleTab}`}
          className="test-console__body"
          role="tabpanel"
          aria-labelledby={`${consoleId}-tab-${consoleTab}`}
          tabIndex={0}
        >
          {consoleTab === 'testcase' && <div className="builtin-testcases">{judgeSummary && <p className="builtin-testcases__note">{judgeSummary}</p>}{testCases.map((testCase, index) => <article key={index}><b>Case {index + 1}</b><div><span>Input</span><code>{JSON.stringify(testCase.input)}</code></div><div><span>Expected</span><code>{JSON.stringify(testCase.expected)}</code></div></article>)}</div>}
          {consoleTab === 'custom' && (
            <CustomTestcasePanel
              key={`${problem.id}:${accountScope || 'guest'}`}
              problem={problem}
              onRun={handleCustomRun}
              disabled={!currentLanguage.runnable || isExecuting}
              accountScope={accountScope}
            />
          )}
          {consoleTab === 'result' && (results ? <TestResults results={results} accepted={allPass} onExplainFailure={onExplainFailure} tutorRequiresAuth={tutorRequiresAuth} onTraceFailure={currentLanguage.runnable ? () => handleTrace() : undefined} /> : <div className="console-empty"><span>▷</span><b>Run your code to see diagnostics</b><p>AlgoVista will focus the first failing case and show where your output diverges.</p></div>)}
        </div>
      </section>
      <CompletionPanel
        allPass={allPass}
        topicColor={topicColor}
        nextProblem={nextProblem}
        onNextProblem={onNextProblem}
        onReviewVisual={onReviewVisual}
      />
      {allPass && <LearningDebrief record={practiceRecord} onReflect={onReflect} color={topicColor} />}
    </div>
  );
}
