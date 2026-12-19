import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './ContextualPracticeTutor.css';
import { TUTOR_MODES, MODE_IDS, USER_HISTORY_TURNS, nextMessageId, normalizeInitialMessages, normalizeTutorResponse, stripSensitiveFields, buildProblemContext, buildExecutionContext, serializeUserHistory, useOnlineStatus } from './tutorPayload';
import { StructuredTutorResponse, LearnerContextSummary, ComposerStatus } from './TutorResponseView';

/**
 * A provider-agnostic contextual tutor for the AlgoVista practice workspace.
 *
 * `onAsk` receives:
 * `{ question, mode, privacy, context, history?, signal }`.
 * The preferred response is the server envelope
 * `{ requestId, source, degraded, tutor: { message, nextQuestion, nextAction,
 * hintLevel, solutionRevealed, citations, masterySignal, warnings } }`.
 * Plain strings and the original structured response fields remain supported for
 * embedders that have not migrated yet.
 */
const HINT_RUNGS = ['Nudge', 'Question', 'Key line', 'Pseudocode'];

export default function ContextualPracticeTutor({
  open = true,
  onClose,
  variant = 'drawer',
  closeOnBackdrop = true,
  problem = {},
  code = '',
  language = 'javascript',
  testResults = null,
  learnerContext = {},
  mode,
  defaultMode = 'socratic',
  onModeChange,
  onAsk,
  onResponse,
  onFeedback,
  onVisualAction,
  onNextExercise,
  getTraceDiagnosis,
  initialMessages = [],
  onMessagesChange,
  conversationKey,
  starterQuestion = '',
  online,
  accentColor = '#00d4aa',
  className = '',
}) {
  const messageCounterRef = useRef(0);
  const rootRef = useRef(null);
  const closeButtonRef = useRef(null);
  const composerRef = useRef(null);
  const endOfMessagesRef = useRef(null);
  const priorFocusRef = useRef(null);
  const requestControllerRef = useRef(null);
  const modeButtonRefs = useRef([]);
  const previousConversationRef = useRef(conversationKey ?? problem?.id);
  const starterKeyRef = useRef(`${conversationKey ?? problem?.id ?? ''}:${String(starterQuestion || '')}`);
  const [internalMode, setInternalMode] = useState(
    MODE_IDS.has(defaultMode) ? defaultMode : 'socratic'
  );
  const [messages, setMessages] = useState(() => normalizeInitialMessages(initialMessages, messageCounterRef));
  const [draft, setDraft] = useState(() => String(starterQuestion || ''));
  const [includeCode, setIncludeCode] = useState(false);
  const [shareHistory, setShareHistory] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastQuestion, setLastQuestion] = useState('');
  const isOnline = useOnlineStatus(online);
  const currentConversationKey = conversationKey ?? problem?.id;
  const activeMode = MODE_IDS.has(mode) ? mode : internalMode;
  const currentMode = TUTOR_MODES.find((item) => item.id === activeMode) || TUTOR_MODES[0];
  const canIncludeCode = Boolean(code && String(code).trim());
  const codeWillBeIncluded = includeCode && canIncludeCode;
  const hasFailure = Array.isArray(testResults) && testResults.some((r) => r && r.passed === false);
  const [includeTrace, setIncludeTrace] = useState(true);
  const [sharedTrace, setSharedTrace] = useState('');
  const traceWillBeIncluded = includeTrace && hasFailure && typeof getTraceDiagnosis === 'function';
  // Highest hint rung the tutor has given in this conversation.
  const highestRung = messages
    .filter((message) => message.role === 'assistant')
    .map((message) => Number(message.content?.hintLevel))
    .filter((level) => Number.isInteger(level) && level >= 0 && level <= 3)
    .reduce((max, level) => Math.max(max, level), -1);

  useEffect(() => {
    if (previousConversationRef.current === currentConversationKey) return;
    previousConversationRef.current = currentConversationKey;
    requestControllerRef.current?.abort();
    setMessages(normalizeInitialMessages(initialMessages, messageCounterRef));
    setDraft(String(starterQuestion || ''));
    setIncludeCode(false);
    setShareHistory(false);
    setLoading(false);
    setError(null);
    setLastQuestion('');
    starterKeyRef.current = `${currentConversationKey ?? ''}:${String(starterQuestion || '')}`;
  }, [currentConversationKey, initialMessages, starterQuestion]);

  useEffect(() => {
    const starter = String(starterQuestion || '');
    const starterKey = `${currentConversationKey ?? ''}:${starter}`;
    if (!starter || starterKeyRef.current === starterKey) return;
    starterKeyRef.current = starterKey;
    setDraft(starter);
  }, [currentConversationKey, starterQuestion]);

  useEffect(() => {
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    priorFocusRef.current = document.activeElement;
    const focusTimer = window.setTimeout(() => {
      const initialFocus = variant === 'drawer'
        ? closeButtonRef.current || modeButtonRefs.current.find(Boolean) || rootRef.current
        : rootRef.current;
      initialFocus?.focus();
    }, 0);
    return () => {
      window.clearTimeout(focusTimer);
      requestControllerRef.current?.abort();
      if (priorFocusRef.current && typeof priorFocusRef.current.focus === 'function') {
        priorFocusRef.current.focus();
      }
    };
  }, [open, variant]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [messages, loading]);

  const changeMode = useCallback((nextMode) => {
    if (!MODE_IDS.has(nextMode)) return;
    if (!MODE_IDS.has(mode)) setInternalMode(nextMode);
    onModeChange?.(nextMode);
  }, [mode, onModeChange]);

  const handleModeKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TUTOR_MODES.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TUTOR_MODES.length) % TUTOR_MODES.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TUTOR_MODES.length - 1;
    if (nextIndex == null) return;
    event.preventDefault();
    const nextMode = TUTOR_MODES[nextIndex].id;
    changeMode(nextMode);
    modeButtonRefs.current[nextIndex]?.focus();
  };

  const handleRootKeyDown = (event) => {
    if (event.key === 'Escape' && onClose) {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || variant !== 'drawer' || !rootRef.current) return;
    const focusable = Array.from(rootRef.current.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), details > summary, [tabindex]:not([tabindex="-1"])'
    ));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const askTutor = useCallback(async (question, appendUserMessage = true, { nextRung = false } = {}) => {
    const trimmedQuestion = String(question || '').trim();
    if (!trimmedQuestion || loading || !isOnline || typeof onAsk !== 'function') return;

    const userMessage = {
      id: nextMessageId(messageCounterRef),
      role: 'user',
      mode: activeMode,
      content: trimmedQuestion,
      createdAt: new Date().toISOString(),
    };
    const priorHistoryMessages = appendUserMessage
      ? messages
      : messages.at(-1)?.role === 'user' && messages.at(-1)?.content === trimmedQuestion
        ? messages.slice(0, -1)
        : messages;
    const requestHistory = appendUserMessage ? [...messages, userMessage] : messages;
    if (appendUserMessage) setMessages(requestHistory);
    setDraft('');
    setLastQuestion(trimmedQuestion);
    setError(null);
    setLoading(true);

    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    // With consent, ground the question in where the code first goes wrong.
    let traceText = '';
    if (traceWillBeIncluded) {
      try {
        traceText = (await getTraceDiagnosis())?.text || '';
      } catch {
        traceText = '';
      }
      if (controller.signal.aborted) return;
    }
    setSharedTrace(traceText);
    const execution = buildExecutionContext(
      language,
      testResults,
      codeWillBeIncluded ? String(code) : ''
    );
    if (traceText) execution.firstMismatch = traceText;
    const request = {
      version: 2,
      question: trimmedQuestion,
      mode: activeMode,
      // The ladder climbs only when asked for the next hint; other questions
      // stay on the current rung.
      hintLevel: nextRung ? Math.min(3, highestRung + 1) : Math.max(0, highestRung),
      privacy: {
        shareCode: codeWillBeIncluded,
        shareHistory,
        retainConversation: false,
      },
      context: {
        problem: buildProblemContext(problem),
        learner: stripSensitiveFields(learnerContext),
        execution,
      },
      ...(shareHistory ? { history: serializeUserHistory(priorHistoryMessages) } : {}),
      coachingState: {
        sessionId: `practice-${problem?.id || 'unknown'}`,
        attemptId: `${problem?.id || 'unknown'}-${learnerContext?.attempts || learnerContext?.practiceRecord?.attempts || 0}`,
        consumedHintLevels: messages
          .filter((message) => message.role === 'assistant')
          .map((message) => Number(message.content?.hintLevel))
          .filter((level) => Number.isInteger(level) && level >= 0 && level <= 3),
        learningObjective: `Solve ${problem?.title || 'this problem'} independently with fewer hints`,
      },
      signal: controller.signal,
    };

    try {
      const rawResponse = await onAsk(request);
      if (controller.signal.aborted) return;
      const response = normalizeTutorResponse(rawResponse);
      setMessages((current) => [
        ...current,
        {
          id: nextMessageId(messageCounterRef),
          role: 'assistant',
          mode: activeMode,
          content: response,
          createdAt: new Date().toISOString(),
        },
      ]);
      onResponse?.(response, request);
    } catch (requestError) {
      if (controller.signal.aborted || requestError?.name === 'AbortError') return;
      setError(requestError instanceof Error ? requestError : new Error('The tutor could not answer right now.'));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [
    activeMode,
    code,
    codeWillBeIncluded,
    isOnline,
    language,
    learnerContext,
    loading,
    messages,
    onAsk,
    onResponse,
    problem,
    shareHistory,
    testResults,
    traceWillBeIncluded,
    getTraceDiagnosis,
    highestRung,
  ]);

  const fillQuestion = (question) => {
    setDraft(question);
    window.requestAnimationFrame(() => composerRef.current?.focus());
  };

  const clearConversation = () => {
    requestControllerRef.current?.abort();
    setMessages([]);
    setDraft('');
    setLoading(false);
    setError(null);
    setLastQuestion('');
  };

  const contextItems = useMemo(() => ({
    problem,
    language,
    learnerContext,
    testResults,
    includeCode: codeWillBeIncluded,
  }), [codeWillBeIncluded, language, learnerContext, problem, testResults]);

  if (!open) return null;

  const panel = (
    <section
      ref={rootRef}
      className={`av-tutor av-tutor--${variant} ${className}`.trim()}
      style={{ '--tutor-accent': accentColor }}
      role={variant === 'drawer' ? 'dialog' : 'complementary'}
      aria-modal={variant === 'drawer' ? 'true' : undefined}
      aria-labelledby="av-tutor-title"
      aria-describedby="av-tutor-description"
      tabIndex={-1}
      onKeyDown={handleRootKeyDown}
    >
      <header className="av-tutor__header">
        <div className="av-tutor__identity">
          <span className="av-tutor__mark" aria-hidden="true"><i />A</span>
          <div>
            <p>AlgoVista learning coach</p>
            <h2 id="av-tutor-title">Contextual tutor</h2>
          </div>
        </div>
        <div className="av-tutor__header-actions">
          {messages.length > 0 && (
            <button type="button" className="av-tutor__quiet-button" onClick={clearConversation} aria-label="Clear tutor conversation">
              Clear
            </button>
          )}
          {onClose && (
            <button ref={closeButtonRef} type="button" className="av-tutor__close" onClick={onClose} aria-label="Close contextual tutor">
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
        <p id="av-tutor-description" className="av-tutor__sr-only">
          Ask for guided help with the current data structures and algorithms problem.
        </p>
      </header>

      <div className="av-tutor__mode-region">
        <div className="av-tutor__mode-tabs" role="tablist" aria-label="Tutor mode">
          {TUTOR_MODES.map((item, index) => (
            <button
              key={item.id}
              ref={(element) => { modeButtonRefs.current[index] = element; }}
              id={`av-tutor-mode-${item.id}`}
              type="button"
              role="tab"
              aria-selected={activeMode === item.id}
              aria-controls={`av-tutor-mode-panel-${item.id}`}
              tabIndex={activeMode === item.id ? 0 : -1}
              className={activeMode === item.id ? 'is-active' : ''}
              onClick={() => changeMode(item.id)}
              onKeyDown={(event) => handleModeKeyDown(event, index)}
            >
              <span aria-hidden="true">{item.icon}</span>
              <b>{item.shortLabel}</b>
            </button>
          ))}
        </div>
        {TUTOR_MODES.map((item) => (
          <section
            key={item.id}
            id={`av-tutor-mode-panel-${item.id}`}
            role="tabpanel"
            aria-labelledby={`av-tutor-mode-${item.id}`}
            hidden={activeMode !== item.id}
            className="av-tutor__mode-panel"
          >
            <div><b>{item.label} mode</b><span>{item.description}</span></div>
            <div className="av-tutor__prompt-chips" aria-label={`${item.label} prompt starters`}>
              {item.prompts.map((prompt) => (
                <button key={prompt} type="button" onClick={() => fillQuestion(prompt)}>{prompt}</button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <LearnerContextSummary {...contextItems} />

      <div
        className="av-tutor__history"
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-busy={loading}
        aria-label="Tutor conversation"
      >
        {messages.length === 0 && (
          <div className="av-tutor__welcome">
            <span aria-hidden="true">{currentMode.icon}</span>
            <h3>Start with the smallest useful question.</h3>
            <p>{currentMode.description}</p>
            <small>Your editor code stays private unless you explicitly include it below.</small>
          </div>
        )}

        {messages.map((message) => (
          <article key={message.id} className={`av-tutor__message av-tutor__message--${message.role}`}>
            <header>
              <span>{message.role === 'assistant' ? 'Coach' : 'You'}</span>
              <small>{TUTOR_MODES.find((item) => item.id === message.mode)?.label || 'Tutor'}</small>
            </header>
            {message.role === 'assistant' ? (
              <StructuredTutorResponse
                response={message.content}
                onUseQuestion={fillQuestion}
                onVisualAction={onVisualAction ? (action) => onVisualAction(action, message.content) : null}
                onNextExercise={onNextExercise ? (exercise) => onNextExercise(exercise, message.content) : null}
              />
            ) : (
              <p>{message.content}</p>
            )}
            {message.role === 'assistant' && onFeedback && (
              <div className="av-tutor__feedback" aria-label="Rate this coaching response">
                <span>Was this useful?</span>
                <button type="button" onClick={() => onFeedback('helpful', message.content)}>Yes</button>
                <button type="button" onClick={() => onFeedback('unhelpful', message.content)}>No</button>
              </div>
            )}
          </article>
        ))}

        {loading && (
          <div className="av-tutor__message av-tutor__message--assistant av-tutor__loading" role="status">
            <header><span>Coach</span><small>Thinking with your context</small></header>
            <div><i /><i /><i /></div>
            <p>Building the next useful step…</p>
          </div>
        )}

        {error && (
          <div className="av-tutor__request-error" role="alert">
            <div><b>That request did not complete.</b><span>{error.message || 'Try again when the tutor service is available.'}</span></div>
            <button type="button" onClick={() => askTutor(lastQuestion, false)} disabled={!isOnline || loading}>Retry</button>
          </div>
        )}
        <div ref={endOfMessagesRef} />
      </div>

      <footer className="av-tutor__composer">
        {!isOnline && (
          <div className="av-tutor__offline" role="status">
            <span aria-hidden="true">◌</span><div><b>You are offline</b><small>Your draft is safe. Reconnect to send it.</small></div>
          </div>
        )}
        <div className="av-tutor__ladder" role="group" aria-label="Hint ladder">
          <ol>
            {HINT_RUNGS.map((rung, index) => (
              <li
                key={rung}
                className={index <= highestRung ? 'is-given' : index === highestRung + 1 ? 'is-next' : ''}
                aria-current={index === highestRung ? 'step' : undefined}
              >
                {rung}
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => askTutor(highestRung >= 0 ? 'Give me the next hint.' : 'Give me a first hint.', true, { nextRung: true })}
            disabled={highestRung >= 3 || loading || !isOnline || typeof onAsk !== 'function'}
          >
            {highestRung >= 3 ? 'All hints given' : `Next hint: ${HINT_RUNGS[highestRung + 1]}`}
          </button>
          <small>One step at a time, never a full solution.</small>
        </div>
        {hasFailure && typeof getTraceDiagnosis === 'function' && (
          <label className="av-tutor__consent">
            <input
              type="checkbox"
              checked={includeTrace}
              onChange={(event) => setIncludeTrace(event.target.checked)}
            />
            <span className="av-tutor__switch" aria-hidden="true"><i /></span>
            <span>
              <b>Include where my code first goes wrong</b>
              <small>
                {sharedTrace
                  ? `Last shared: ${sharedTrace}`
                  : 'Sends one sentence from the trace (the first variable that differs). Your code stays private unless shared below.'}
              </small>
            </span>
          </label>
        )}
        <label className={`av-tutor__consent ${!canIncludeCode ? 'is-disabled' : ''}`}>
          <input
            type="checkbox"
            checked={codeWillBeIncluded}
            disabled={!canIncludeCode}
            onChange={(event) => setIncludeCode(event.target.checked)}
          />
          <span className="av-tutor__switch" aria-hidden="true"><i /></span>
          <span>
            <b>Include current editor code</b>
            <small>{canIncludeCode ? 'Off by default. Applies only while this switch is on.' : 'No editor code is available to share.'}</small>
          </span>
        </label>
        <label className="av-tutor__consent">
          <input
            type="checkbox"
            checked={shareHistory}
            onChange={(event) => setShareHistory(event.target.checked)}
          />
          <span className="av-tutor__switch" aria-hidden="true"><i /></span>
          <span>
            <b>Share prior questions</b>
            <small>Off by default. Only your last {USER_HISTORY_TURNS} questions are shared; coach replies stay private.</small>
          </span>
        </label>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            askTutor(draft);
          }}
        >
          <label htmlFor="av-tutor-question" className="av-tutor__sr-only">Ask the contextual tutor</label>
          <textarea
            ref={composerRef}
            id="av-tutor-question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                askTutor(draft);
              }
            }}
            rows="3"
            placeholder={`Ask in ${currentMode.label.toLowerCase()} mode…`}
            aria-describedby="av-tutor-composer-status"
          />
          <button
            type="submit"
            className="av-tutor__send"
            disabled={!draft.trim() || loading || !isOnline || typeof onAsk !== 'function'}
            aria-label={loading ? 'Tutor is responding' : 'Send question to contextual tutor'}
          >
            <span aria-hidden="true">{loading ? '…' : '↑'}</span>
          </button>
        </form>
        <div id="av-tutor-composer-status" className="av-tutor__composer-meta">
          <ComposerStatus online={isOnline} connected={typeof onAsk === 'function'} error={error} />
          <span>
            {codeWillBeIncluded ? 'Code included' : 'Code private'} · {shareHistory ? 'Prior questions included' : 'History private'}
          </span>
        </div>
      </footer>
    </section>
  );

  if (variant !== 'drawer') return panel;

  return (
    <div
      className="av-tutor-layer"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      {panel}
    </div>
  );
}
