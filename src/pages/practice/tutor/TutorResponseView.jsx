import { normalizeTutorResponse } from './tutorPayload';

export function readableValue(value, fallback = 'Not recorded') {
  if (value == null || value === '') return fallback;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ') || fallback;
  if (typeof value === 'object') return value.label || value.title || fallback;
  return String(value);
}

export function summarizeTests(testResults) {
  if (!Array.isArray(testResults) || testResults.length === 0) return null;
  const passed = testResults.filter((result) => result?.passed).length;
  return `${passed}/${testResults.length} passing`;
}

export function textParts(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value.flatMap((item) => textParts(item));
  if (typeof value === 'object') {
    const text = value.text ?? value.content ?? value.summary ?? value.detail ?? value.description;
    return text == null ? [] : textParts(text);
  }
  return String(value).split('\n').filter(Boolean);
}

export function objectTitle(value, fallback) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
  return value.title || value.label || fallback;
}

export function safeHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : null;
}

export function humanizeToken(value) {
  if (value == null || value === '') return '';
  return String(value)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function warningCopy(value) {
  const warnings = {
    'offline-tutor': 'Live coaching is unavailable, so this guidance was created by AlgoVista’s grounded fallback.',
    'grounding-missing': 'Some lesson context was unavailable. Treat this as a thinking prompt, not a factual explanation.',
    'provider-response-invalid': 'The live tutor returned an invalid response, so AlgoVista substituted safe fallback guidance.',
    'provider-response-empty': 'The live tutor returned no usable explanation, so AlgoVista substituted safe fallback guidance.',
    'provider-solution-blocked': 'A complete solution was withheld to protect your learning attempt.',
    'backend-unavailable': 'The tutor service is unavailable, so this response stayed in your browser.',
    'ai-user-daily-limit': 'You have used today’s AI answers, so the built-in tutor answered. It resets in 24 hours.',
    'ai-site-daily-limit': 'AlgoVista has reached today’s free AI allowance, so the built-in tutor answered. It resets tomorrow.',
    'provider-unavailable': 'The AI service did not respond, so the built-in tutor answered.',
  };
  return warnings[value] || humanizeToken(value);
}

export function FieldCard({ className = '', eyebrow, title, children }) {
  return (
    <section className={`av-tutor__field-card ${className}`.trim()}>
      {eyebrow && <p className="av-tutor__eyebrow">{eyebrow}</p>}
      {title && <h4>{title}</h4>}
      {children}
    </section>
  );
}

export function TextContent({ value, ordered = false }) {
  const parts = textParts(value);
  if (!parts.length) return null;
  if (parts.length === 1) return <p className="av-tutor__response-copy">{parts[0]}</p>;
  const List = ordered ? 'ol' : 'ul';
  return <List className="av-tutor__response-list">{parts.map((part, index) => <li key={`${part}-${index}`}>{part}</li>)}</List>;
}

export function StructuredTutorResponse({
  response,
  onUseQuestion,
  onVisualAction,
  onNextExercise,
}) {
  const normalized = normalizeTutorResponse(response);
  const diagnosis = normalized.diagnosis;
  const explanation = normalized.explanation;
  const nextQuestion = normalized.nextQuestion;
  const hint = normalized.hint;
  const nextAction = normalized.nextAction;
  const hintLevel = normalized.hintLevel;
  const masterySignal = normalized.masterySignal;
  const warnings = Array.isArray(normalized.warnings) ? normalized.warnings.filter(Boolean) : [];
  const meta = normalized.meta || {};
  const isFallback = meta.degraded || warnings.includes('offline-tutor');
  const visualActions = normalized.visualAction == null
    ? []
    : Array.isArray(normalized.visualAction)
      ? normalized.visualAction
      : [normalized.visualAction];
  const exercises = normalized.nextExercise == null
    ? []
    : Array.isArray(normalized.nextExercise)
      ? normalized.nextExercise
      : [normalized.nextExercise];
  const sourceValue = normalized.citations ?? normalized.sources;
  const sources = sourceValue == null
    ? []
    : Array.isArray(sourceValue)
      ? sourceValue
      : [sourceValue];
  const questionText = typeof nextQuestion === 'object'
    ? nextQuestion.prompt || nextQuestion.question || nextQuestion.text
    : nextQuestion;

  return (
    <div className="av-tutor__structured-response">
      {isFallback && (
        <section className="av-tutor__response-state" role="status">
          <span aria-hidden="true">◌</span>
          <div>
            <b>{warnings.includes('offline-tutor') ? 'Offline tutor fallback' : 'Limited tutor mode'}</b>
            <small>
              {warnings.includes('offline-tutor')
                ? 'Grounded guidance is still available, but live coaching is not.'
                : 'This response used a safe fallback. You can keep learning and retry later.'}
            </small>
          </div>
        </section>
      )}

      {diagnosis != null && (
        <FieldCard
          className="av-tutor__field-card--diagnosis"
          eyebrow="Diagnosis"
          title={objectTitle(diagnosis, null)}
        >
          <TextContent value={diagnosis} />
          {diagnosis?.evidence && (
            <div className="av-tutor__evidence"><span>Evidence</span><TextContent value={diagnosis.evidence} /></div>
          )}
        </FieldCard>
      )}

      {explanation != null && (
        <FieldCard eyebrow="Explanation" title={objectTitle(explanation, null)}>
          <TextContent value={explanation} ordered={Boolean(explanation?.steps)} />
          {explanation?.steps && <TextContent value={explanation.steps} ordered />}
          {explanation?.code && <pre className="av-tutor__code"><code>{String(explanation.code)}</code></pre>}
        </FieldCard>
      )}

      {hint != null && (
        <FieldCard
          className="av-tutor__field-card--hint"
          eyebrow={hint?.level ? `Hint · ${hint.level}` : 'Hint'}
          title={objectTitle(hint, null)}
        >
          <TextContent value={hint} />
        </FieldCard>
      )}

      {(nextAction || hintLevel != null) && (
        <FieldCard className="av-tutor__field-card--action" eyebrow="Recommended next step">
          <div className="av-tutor__next-action">
            <div>
              <b>{humanizeToken(nextAction) || 'Continue reasoning'}</b>
              <small>Do this before asking for a stronger hint.</small>
            </div>
            {hintLevel != null && <span>Hint level {String(hintLevel)} of 3</span>}
          </div>
        </FieldCard>
      )}

      {questionText && (
        <FieldCard className="av-tutor__field-card--question" eyebrow="Your turn">
          <p className="av-tutor__next-question">{String(questionText)}</p>
          {nextQuestion?.reason && <small>{nextQuestion.reason}</small>}
          <button type="button" className="av-tutor__text-action" onClick={() => onUseQuestion(String(questionText))}>
            Answer this question
          </button>
        </FieldCard>
      )}

      {normalized.solutionRevealed && (
        <section className="av-tutor__solution-notice" role="note">
          <b>Solution content was revealed</b>
          <span>Try to restate the invariant from memory before returning to the editor.</span>
        </section>
      )}

      {visualActions.map((action, index) => {
        const label = typeof action === 'object'
          ? action.label || action.title || 'Open visual explanation'
          : String(action);
        const description = typeof action === 'object' ? action.description : null;
        return (
          <FieldCard key={`${label}-${index}`} className="av-tutor__field-card--visual" eyebrow="Visual action">
            <div className="av-tutor__linked-action">
              <div><b>{label}</b>{description && <span>{description}</span>}</div>
              {onVisualAction && (
                <button type="button" onClick={() => onVisualAction(action)}>
                  Open
                </button>
              )}
            </div>
          </FieldCard>
        );
      })}

      {exercises.map((exercise, index) => {
        const title = typeof exercise === 'object'
          ? exercise.title || exercise.label || 'Next exercise'
          : String(exercise);
        return (
          <FieldCard key={`${title}-${index}`} className="av-tutor__field-card--exercise" eyebrow="Next exercise">
            <div className="av-tutor__linked-action">
              <div>
                <b>{title}</b>
                {exercise?.reason && <span>{exercise.reason}</span>}
                {exercise?.difficulty && <small>{exercise.difficulty}</small>}
              </div>
              {onNextExercise && (
                <button type="button" onClick={() => onNextExercise(exercise)}>
                  Practice
                </button>
              )}
            </div>
          </FieldCard>
        );
      })}

      {sources.length > 0 && (
        <section className="av-tutor__sources" aria-label="Tutor sources">
          <p className="av-tutor__eyebrow">Sources</p>
          <ul>
            {sources.map((source, index) => {
              const title = typeof source === 'object'
                ? source.title || source.label || source.url || `Source ${index + 1}`
                : String(source);
              const url = typeof source === 'object' ? safeHttpUrl(source.url) : safeHttpUrl(source);
              return <li key={`${title}-${index}`}>{url ? <a href={url} target="_blank" rel="noreferrer">{title}<span aria-hidden="true"> ↗</span></a> : <span>{title}</span>}</li>;
            })}
          </ul>
        </section>
      )}

      {masterySignal && typeof masterySignal === 'object' && (
        <section className="av-tutor__mastery" aria-label="Advisory learning signal">
          <div>
            <p className="av-tutor__eyebrow">Learning signal</p>
            <b>{humanizeToken(masterySignal.evidence || 'none')} evidence</b>
          </div>
          <span>
            Confidence cue {Number(masterySignal.confidenceDelta) > 0 ? '+' : ''}
            {Number(masterySignal.confidenceDelta) || 0}
          </span>
          <small>Advisory only · your progress changes from completed learning actions.</small>
        </section>
      )}

      {warnings.filter((warning) => warning !== 'offline-tutor').length > 0 && (
        <section className="av-tutor__warnings" aria-label="Tutor response notices">
          <p className="av-tutor__eyebrow">Response notices</p>
          <ul>
            {warnings.filter((warning) => warning !== 'offline-tutor').map((warning, index) => (
              <li key={`${warning}-${index}`}>{warningCopy(warning)}</li>
            ))}
          </ul>
        </section>
      )}

      {(meta.source || meta.requestId) && (
        <footer className="av-tutor__response-meta">
          {meta.source && <span>Source · {humanizeToken(meta.source)}</span>}
          {meta.requestId && <span title={String(meta.requestId)}>Request · {String(meta.requestId).slice(0, 12)}</span>}
        </footer>
      )}
    </div>
  );
}

export function LearnerContextSummary({ problem, language, learnerContext = {}, testResults, includeCode }) {
  const customItems = Array.isArray(learnerContext.summaryItems)
    ? learnerContext.summaryItems
    : [];
  const defaultItems = [
    ['Problem', problem?.title],
    ['Language', language],
    ['Learning stage', learnerContext.evidenceLevel || learnerContext.mastery || learnerContext.stage],
    ['Attempts', learnerContext.attemptCount ?? learnerContext.attempts],
    ['Hints used', learnerContext.hintsUsed ?? learnerContext.hintDepth],
    ['Last result', learnerContext.lastResult || summarizeTests(testResults)],
  ];
  const items = [
    ...defaultItems,
    ...customItems.map((item) => [item.label, item.value]),
  ].filter(([, value]) => value != null && value !== '');

  return (
    <details className="av-tutor__context">
      <summary>
        <span><b>Learner context</b><small>{items.length} signals available</small></span>
        <span className={includeCode ? 'is-sharing' : ''}>{includeCode ? 'Code included' : 'Code private'}</span>
      </summary>
      <dl>
        {items.map(([label, value], index) => (
          <div key={`${label}-${index}`}><dt>{label}</dt><dd>{readableValue(value)}</dd></div>
        ))}
      </dl>
      {(learnerContext.plan || learnerContext.invariant) && (
        <div className="av-tutor__context-note">
          <span>Current invariant</span>
          <p>{learnerContext.invariant || learnerContext.plan}</p>
        </div>
      )}
    </details>
  );
}

export function ComposerStatus({ online, connected, error }) {
  if (!online) return <span className="av-tutor__composer-status is-offline">Offline · reconnect to ask the tutor</span>;
  if (!connected) return <span className="av-tutor__composer-status">Tutor service is not connected</span>;
  if (error) return <span className="av-tutor__composer-status is-error">The last request did not complete</span>;
  return <span className="av-tutor__composer-status">Ctrl/Command + Enter to send</span>;
}
