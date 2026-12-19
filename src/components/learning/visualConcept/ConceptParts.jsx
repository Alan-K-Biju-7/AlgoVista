import { useEffect, useState } from 'react';
import { normalizeList } from './normalizeConcept';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    if (media.addEventListener) media.addEventListener('change', update);
    else media.addListener?.(update);
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', update);
      else media.removeListener?.(update);
    };
  }, []);

  return reduced;
}

export function itemMatches(values, item, index) {
  return values.some((value) => String(value) === String(item.id) || Number(value) === index);
}

export function DefaultConceptVisual({ model, step, label, compact = false }) {
  const items = step?.items?.length ? step.items : model.items;
  return (
    <div
      className={`avls-visual avls-visual--${model.kind} ${compact ? 'is-compact' : ''}`.trim()}
      role="img"
      aria-label={label}
      data-layout={model.kind}
    >
      <div className="avls-visual__rail" aria-hidden="true" />
      <div className="avls-visual__items">
        {items.map((item, index) => {
          const active = step && itemMatches(step.activeIds, item, index);
          const complete = step && itemMatches(step.completedIds, item, index);
          const discarded = step && itemMatches(step.discardedIds, item, index);
          const itemLabel = step?.labels?.[item.id] ?? step?.labels?.[index] ?? item.detail;
          return (
            <div
              key={`${item.id}-${index}`}
              className={`avls-visual__item ${active ? 'is-active' : ''} ${complete ? 'is-complete' : ''} ${discarded ? 'is-discarded' : ''}`.trim()}
            >
              <span>{item.value || item.label}</span>
              <small>{itemLabel || item.label}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ConceptVisual({ concept, model, step, stepIndex, isSimulation, renderVisual, compact }) {
  const custom = typeof renderVisual === 'function'
    ? renderVisual({ concept: concept.raw, model, step, stepIndex, isSimulation })
    : null;
  if (custom != null) return custom;
  const activeDetail = step ? ` ${step.title}. ${step.explanation}` : '';
  return (
    <DefaultConceptVisual
      model={model}
      step={step}
      compact={compact}
      label={`${model.title}.${activeDetail}`}
    />
  );
}

export function ExplanationCard({ eyebrow, title, children, accent = false }) {
  if (!children) return null;
  return (
    <article className={`avls-card avls-explanation-card ${accent ? 'is-accent' : ''}`.trim()}>
      <p className="avls-eyebrow">{eyebrow}</p>
      <h3>{title}</h3>
      {children}
    </article>
  );
}

export function TextBlocks({ value }) {
  const blocks = normalizeList(value);
  if (!blocks.length) return null;
  return blocks.map((block, index) => <p key={`${block}-${index}`}>{block}</p>);
}

export function RetrievalQuestion({ question, index, namespace, answer, result, onAnswer, onCheck }) {
  const hasOptions = question.options.length > 0;
  const isCorrect = result && question.correctAnswer != null
    ? answer === question.correctAnswer
    : null;
  return (
    <article className="avls-retrieval__question">
      <div className="avls-retrieval__question-header">
        <span>{String(index + 1).padStart(2, '0')}</span>
        <div>
          <p className="avls-eyebrow">Retrieval prompt</p>
          <h3>{question.prompt}</h3>
        </div>
      </div>

      {hasOptions ? (
        <fieldset>
          <legend className="avls-sr-only">Choose one answer</legend>
          {question.options.map((option) => (
            <label key={option.id} className={answer === option.id ? 'is-selected' : ''}>
              <input
                type="radio"
                name={`${namespace}-retrieval-${question.id}`}
                value={option.id}
                checked={answer === option.id}
                onChange={() => onAnswer(option.id)}
              />
              <span aria-hidden="true" />
              <b>{option.label}</b>
            </label>
          ))}
        </fieldset>
      ) : (
        <label className="avls-retrieval__free-response">
          <span>Answer from memory</span>
          <textarea
            rows="4"
            value={answer || ''}
            onChange={(event) => onAnswer(event.target.value)}
            placeholder="State the idea, invariant, and one edge case without opening notes."
          />
        </label>
      )}

      <div className="avls-retrieval__actions">
        <button type="button" onClick={onCheck} disabled={!String(answer || '').trim()}>
          {hasOptions ? 'Check answer' : result ? 'Hide checklist' : 'Reveal checklist'}
        </button>
        {result && hasOptions && question.correctAnswer != null && (
          <span className={isCorrect ? 'is-correct' : 'is-incorrect'} role="status">
            {isCorrect ? 'Correct — explain why it is true.' : 'Not yet — compare it with the invariant.'}
          </span>
        )}
      </div>

      {result && (question.explanation || question.criteria.length > 0) && (
        <div className="avls-retrieval__feedback" role="note">
          {question.explanation && <p>{question.explanation}</p>}
          {question.criteria.length > 0 && (
            <div>
              <b>Self-check your explanation</b>
              <ul>{question.criteria.map((criterion) => <li key={criterion}>{criterion}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
