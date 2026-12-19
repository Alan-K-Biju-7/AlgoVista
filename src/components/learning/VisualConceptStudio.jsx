import { useEffect, useId, useMemo, useState } from 'react';
import './VisualConceptStudio.css';
import { DEFAULT_ACCENT, stableId, normalizeConcept } from './visualConcept/normalizeConcept';
import { useReducedMotion, ConceptVisual, ExplanationCard, TextBlocks, RetrievalQuestion } from './visualConcept/ConceptParts';


/**
 * Schema-driven concept learning surface.
 *
 * Required: `concept.title`. All other fields degrade gracefully. Useful fields:
 * `explanation`, `mentalModel`, `simulation.steps`, `complexity`, `tradeoffs`,
 * `misconceptions`, `interviewPrompts`, and `retrievalCheck.questions`.
 */
export default function VisualConceptStudio({
  concept,
  accentColor,
  initialStep = 0,
  autoPlay = false,
  playbackMs = 1800,
  renderVisual,
  onStepChange,
  onRetrievalAnswer,
  className = '',
}) {
  const normalized = useMemo(() => normalizeConcept(concept), [concept]);
  const reactId = useId().replace(/:/g, '');
  const namespace = `avls-${stableId(normalized.id, 'concept')}-${reactId}`;
  const reducedMotion = useReducedMotion();
  const lastStep = Math.max(normalized.simulation.steps.length - 1, 0);
  const clampStep = (value) => Math.max(0, Math.min(lastStep, Number(value) || 0));
  const [stepIndex, setStepIndex] = useState(() => clampStep(initialStep));
  const [playing, setPlaying] = useState(Boolean(autoPlay && !reducedMotion));
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});
  const activeStep = normalized.simulation.steps[stepIndex] || normalized.simulation.steps[0];
  const accent = accentColor || normalized.accent || DEFAULT_ACCENT;

  useEffect(() => {
    const nextStep = Math.max(0, Math.min(normalized.simulation.steps.length - 1, Number(initialStep) || 0));
    setStepIndex(nextStep);
    setPlaying(Boolean(autoPlay && !reducedMotion));
    setAnswers({});
    setResults({});
  }, [autoPlay, initialStep, normalized.id, normalized.simulation.steps.length, reducedMotion]);

  useEffect(() => {
    onStepChange?.({
      conceptId: normalized.id,
      step: activeStep,
      stepIndex,
      totalSteps: normalized.simulation.steps.length,
    });
  }, [activeStep, normalized.id, normalized.simulation.steps.length, onStepChange, stepIndex]);

  useEffect(() => {
    if (!playing || reducedMotion) return undefined;
    if (stepIndex >= lastStep) {
      setPlaying(false);
      return undefined;
    }
    const delay = Math.max(500, Math.min(10000, Number(playbackMs) || 1800));
    const timer = window.setTimeout(() => setStepIndex((current) => Math.min(current + 1, lastStep)), delay);
    return () => window.clearTimeout(timer);
  }, [lastStep, playbackMs, playing, reducedMotion, stepIndex]);

  const goToStep = (nextStep) => {
    setPlaying(false);
    setStepIndex(clampStep(nextStep));
  };

  const togglePlayback = () => {
    if (reducedMotion) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (stepIndex >= lastStep) setStepIndex(0);
    setPlaying(true);
  };

  const handleSimulationKeyboard = (event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToStep(stepIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToStep(stepIndex + 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      goToStep(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      goToStep(lastStep);
    } else if ((event.key === ' ' || event.key === 'Spacebar') && !reducedMotion) {
      event.preventDefault();
      togglePlayback();
    }
  };

  const checkRetrieval = (question) => {
    const wasOpen = Boolean(results[question.id]);
    const selected = answers[question.id] || '';
    setResults((current) => ({ ...current, [question.id]: !wasOpen }));
    if (wasOpen) return;
    const correct = question.correctAnswer == null ? null : selected === question.correctAnswer;
    onRetrievalAnswer?.({
      conceptId: normalized.id,
      questionId: question.id,
      answer: selected,
      correct,
    });
  };

  const explanationCards = [
    ['Core idea', 'What it is', normalized.explanation.coreIdea],
    ['Intuition', 'How to picture it', normalized.explanation.intuition],
    ['Correctness lens', 'Invariant to protect', normalized.explanation.invariant],
    ['Pattern signal', 'When to reach for it', normalized.explanation.whenToUse],
  ].filter(([, , body]) => body);

  return (
    <article
      className={`av-learning-studio ${className}`.trim()}
      style={{ '--avls-accent': accent }}
      aria-labelledby={`${namespace}-title`}
    >
      <div className="avls-hero">
        <div className="avls-hero__copy">
          <p className="avls-eyebrow">{normalized.section}</p>
          <h2 id={`${namespace}-title`}>{normalized.title}</h2>
          <p>{normalized.headline}</p>
          {normalized.objective && <div className="avls-objective"><span>Learning objective</span><b>{normalized.objective}</b></div>}
        </div>
        <div className="avls-hero__meta" aria-label="Concept metadata">
          <span>{normalized.level}</span>
          <span>{normalized.simulation.steps.length} trace steps</span>
          {normalized.tags.map((tag) => <span key={tag}>{tag}</span>)}
        </div>
      </div>

      <nav className="avls-loop" aria-label="Concept learning loop">
        {[
          ['01', 'Understand', 'mental model', 'understand'],
          ['02', 'Trace', 'state changes', 'simulate'],
          ['03', 'Reason', 'costs and traps', 'reason'],
          ['04', 'Retrieve', 'from memory', 'retrieve'],
        ].map(([number, title, detail, target]) => (
          <a key={number} href={`#${namespace}-${target}`}>
            <span>{number}</span><b>{title}</b><small>{detail}</small>
          </a>
        ))}
      </nav>

      <section id={`${namespace}-understand`} className="avls-section" aria-labelledby={`${namespace}-understand-title`}>
        <div className="avls-section__header">
          <div><p className="avls-eyebrow">Understand</p><h2 id={`${namespace}-understand-title`}>Build the model before memorizing code</h2></div>
          <p>Connect the definition, moving state, and correctness rule in one picture.</p>
        </div>
        <div className="avls-understand">
          <div className="avls-explanation-grid">
            {explanationCards.map(([eyebrow, title, body], index) => (
              <ExplanationCard key={eyebrow} eyebrow={eyebrow} title={title} accent={index === 2}>
                <TextBlocks value={body} />
              </ExplanationCard>
            ))}
            {normalized.explanation.sections.map((section) => (
              <ExplanationCard key={section.id} eyebrow={section.eyebrow} title={section.title}>
                <TextBlocks value={section.body} />
                {section.points.length > 0 && <ul>{section.points.map((point) => <li key={point}>{point}</li>)}</ul>}
                {section.code && <pre className="avls-explanation-card__code"><code>{section.code}</code></pre>}
              </ExplanationCard>
            ))}
          </div>
          <figure className="avls-card avls-model">
            <figcaption><p className="avls-eyebrow">Visual mental model</p><h3>{normalized.mentalModel.title}</h3></figcaption>
            <ConceptVisual
              concept={normalized}
              model={normalized.mentalModel}
              step={null}
              stepIndex={-1}
              isSimulation={false}
              renderVisual={renderVisual}
              compact
            />
            <p>{normalized.mentalModel.description}</p>
            {normalized.mentalModel.legend.length > 0 && (
              <ul className="avls-model__legend">{normalized.mentalModel.legend.map((item) => <li key={item}>{item}</li>)}</ul>
            )}
          </figure>
        </div>
      </section>

      <section id={`${namespace}-simulate`} className="avls-section" aria-labelledby={`${namespace}-simulate-title`}>
        <div className="avls-section__header">
          <div><p className="avls-eyebrow">Interactive trace</p><h2 id={`${namespace}-simulate-title`}>{normalized.simulation.title}</h2></div>
          <p>{normalized.simulation.description}</p>
        </div>
        <div className="avls-simulator avls-card">
          <div className="avls-simulator__toolbar">
            <div><span className="avls-live-dot" aria-hidden="true" /><b>State simulator</b></div>
            <span>Step {stepIndex + 1} of {normalized.simulation.steps.length}</span>
          </div>
          <div
            className="avls-simulator__canvas"
            tabIndex="0"
            onKeyDown={handleSimulationKeyboard}
            aria-label={`Simulation canvas. ${activeStep.title}. Use left and right arrows to change steps, Home and End to jump.`}
            aria-keyshortcuts="ArrowLeft ArrowRight Home End Space"
            data-step={stepIndex}
          >
            <ConceptVisual
              concept={normalized}
              model={normalized.mentalModel}
              step={activeStep}
              stepIndex={stepIndex}
              isSimulation
              renderVisual={renderVisual}
            />
          </div>
          <div className="avls-simulator__narration" aria-live="polite" aria-atomic="true">
            <div>
              <p className="avls-eyebrow">Observe</p>
              <h3>{activeStep.title}</h3>
              <p>{activeStep.explanation}</p>
              {activeStep.decision && <strong>Predict: {activeStep.decision}</strong>}
            </div>
            <dl>
              <div><dt>State</dt><dd>{activeStep.state}</dd></div>
              <div><dt>Invariant</dt><dd>{activeStep.invariant || 'Verify what must remain true.'}</dd></div>
            </dl>
            {activeStep.codeLine && <pre><code>{activeStep.codeLine}</code></pre>}
          </div>
          <div className="avls-simulator__controls" aria-label="Simulation controls">
            <button type="button" onClick={() => goToStep(stepIndex - 1)} disabled={stepIndex === 0} aria-label="Previous simulation step">← Previous</button>
            <button
              type="button"
              className="is-primary"
              onClick={togglePlayback}
              disabled={reducedMotion || normalized.simulation.steps.length < 2}
              aria-pressed={playing}
              title={reducedMotion ? 'Autoplay is disabled because reduced motion is enabled.' : undefined}
            >
              {playing ? 'Pause trace' : stepIndex >= lastStep ? 'Replay trace' : 'Play trace'}
            </button>
            <button type="button" onClick={() => goToStep(stepIndex + 1)} disabled={stepIndex >= lastStep} aria-label="Next simulation step">Next →</button>
            <div className="avls-simulator__timeline" aria-label="Choose a simulation step">
              {normalized.simulation.steps.map((step, index) => (
                <button
                  key={`${step.id}-${index}`}
                  type="button"
                  className={index === stepIndex ? 'is-current' : index < stepIndex ? 'is-complete' : ''}
                  onClick={() => goToStep(index)}
                  aria-label={`Step ${index + 1}: ${step.title}`}
                  aria-current={index === stepIndex ? 'step' : undefined}
                >
                  <span>{index + 1}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="avls-simulator__keyboard-note">
            Keyboard: focus the canvas, then use ←/→, Home/End{reducedMotion ? '. Autoplay is off for reduced motion.' : ', or Space to play/pause.'}
          </p>
        </div>
      </section>

      <section id={`${namespace}-reason`} className="avls-section" aria-labelledby={`${namespace}-reason-title`}>
        <div className="avls-section__header">
          <div><p className="avls-eyebrow">Reason</p><h2 id={`${namespace}-reason-title`}>Costs, choices, and failure modes</h2></div>
          <p>Complexity is a consequence of repeated work and stored state—not a label to memorize.</p>
        </div>
        <div className="avls-reason-grid">
          <article className="avls-card avls-complexity">
            <p className="avls-eyebrow">Complexity</p>
            <h3>Cost model</h3>
            {normalized.complexity.summary && <p>{normalized.complexity.summary}</p>}
            <dl>
              {normalized.complexity.metrics.map((metric) => (
                <div key={metric.id}><dt>{metric.label}</dt><dd><b>{metric.value}</b>{metric.note && <small>{metric.note}</small>}</dd></div>
              ))}
            </dl>
          </article>

          <article className="avls-card avls-tradeoffs">
            <p className="avls-eyebrow">Engineering judgment</p>
            <h3>Tradeoffs</h3>
            {normalized.complexity.tradeoffs.length ? (
              <div className="avls-tradeoffs__list">
                {normalized.complexity.tradeoffs.map((tradeoff) => (
                  <section key={tradeoff.id}>
                    <h4>{tradeoff.choice}</h4>
                    {tradeoff.gain && <p><span>Gain</span>{tradeoff.gain}</p>}
                    {tradeoff.cost && <p><span>Cost</span>{tradeoff.cost}</p>}
                    {tradeoff.useWhen && <p><span>Use when</span>{tradeoff.useWhen}</p>}
                  </section>
                ))}
              </div>
            ) : <p>Compare the simplest correct approach with the faster approach: what extra state, assumptions, or implementation risk does the optimization introduce?</p>}
          </article>

          <article className="avls-card avls-misconceptions">
            <p className="avls-eyebrow">Debug your model</p>
            <h3>Common misconceptions</h3>
            {normalized.misconceptions.length ? normalized.misconceptions.map((item, index) => (
              <details key={item.id} open={index === 0}>
                <summary><span aria-hidden="true">×</span>{item.myth}</summary>
                <div><b>Correction</b><p>{item.truth}</p>{item.example && <p><strong>Counterexample:</strong> {item.example}</p>}</div>
              </details>
            )) : <p>No misconceptions were supplied. Try to invent a smallest input that breaks a tempting shortcut.</p>}
          </article>

          <article className="avls-card avls-interview">
            <p className="avls-eyebrow">Interview lens</p>
            <h3>Explain, defend, extend</h3>
            {normalized.interviewPrompts.length ? normalized.interviewPrompts.map((prompt, index) => (
              <details key={prompt.id}>
                <summary><span>{String(index + 1).padStart(2, '0')}</span>{prompt.question}</summary>
                <div>
                  {prompt.followUp && <p><b>Follow-up</b>{prompt.followUp}</p>}
                  {prompt.hint && <p><b>Hint</b>{prompt.hint}</p>}
                  {prompt.strongAnswer.length > 0 && <div><b>A strong answer covers</b><ul>{prompt.strongAnswer.map((point) => <li key={point}>{point}</li>)}</ul></div>}
                </div>
              </details>
            )) : <p>Practice explaining the invariant, the dominant operation, and one edge case aloud.</p>}
          </article>
        </div>
      </section>

      <section id={`${namespace}-retrieve`} className="avls-section avls-retrieval" aria-labelledby={`${namespace}-retrieve-title`}>
        <div className="avls-section__header">
          <div><p className="avls-eyebrow">Retrieve</p><h2 id={`${namespace}-retrieve-title`}>Close the notes. Rebuild the idea.</h2></div>
          <p>Retrieval reveals understanding more reliably than rereading. Answer first; inspect feedback second.</p>
        </div>
        <div className="avls-retrieval__list">
          {normalized.retrievalQuestions.map((question, index) => (
            <RetrievalQuestion
              key={question.id}
              question={question}
              index={index}
              namespace={namespace}
              answer={answers[question.id]}
              result={results[question.id]}
              onAnswer={(answer) => {
                setAnswers((current) => ({ ...current, [question.id]: answer }));
                setResults((current) => ({ ...current, [question.id]: false }));
              }}
              onCheck={() => checkRetrieval(question)}
            />
          ))}
        </div>
      </section>
    </article>
  );
}

export { normalizeConcept as normalizeVisualConcept };
