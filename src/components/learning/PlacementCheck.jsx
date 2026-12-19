import { useState } from 'react';
import { PLACEMENT_QUESTIONS, loadPlacement, placeLearner, savePlacement } from '../../data/placementQuiz';
import './PlacementCheck.css';

export default function PlacementCheck({ sections, onPlace }) {
  const [placement, setPlacement] = useState(() => loadPlacement());
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [chosen, setChosen] = useState(null);
  const [result, setResult] = useState(null);
  const titleOf = (id) => sections.find((s) => s.id === id)?.title || id;
  const order = sections.map((s) => s.id);

  const begin = () => {
    setOpen(true);
    setIndex(0);
    setAnswers([]);
    setChosen(null);
    setResult(null);
  };

  const next = () => {
    const nextAnswers = [...answers, chosen];
    setAnswers(nextAnswers);
    setChosen(null);
    if (index + 1 < PLACEMENT_QUESTIONS.length) {
      setIndex(index + 1);
      return;
    }
    const placed = placeLearner(nextAnswers, order);
    setResult(placed);
    setPlacement(savePlacement(placed));
  };

  if (!open) {
    return (
      <section className="placement placement--closed" aria-label="Placement check">
        {placement ? (
          <p>
            <strong>Your starting point: {titleOf(placement.startSectionId)}</strong>
            {' '}({placement.score}/{placement.total} on the placement check).{' '}
            <button type="button" className="placement__link" onClick={() => onPlace(placement.startSectionId)}>Go there</button>
            {' · '}
            <button type="button" className="placement__link" onClick={begin}>Retake</button>
          </p>
        ) : (
          <p>
            <strong>Not sure where to start?</strong> Ten quick questions place you on the map.{' '}
            <button type="button" className="placement__start" onClick={begin}>Take the placement check</button>
          </p>
        )}
      </section>
    );
  }

  if (result) {
    return (
      <section className="placement" aria-labelledby="placement-result">
        <h2 id="placement-result">Start with {titleOf(result.startSectionId)}</h2>
        <p>
          You got {result.score} of {result.total}.
          {result.passedSections.length > 0
            ? ` You can skim ${result.passedSections.map(titleOf).join(', ')}.`
            : ' Starting from the foundations builds the vocabulary everything else uses.'}
        </p>
        <ul className="placement__review">
          {result.results.map(({ question, correct }) => (
            <li key={question.id} className={correct ? 'is-right' : 'is-wrong'}>
              <span aria-hidden="true">{correct ? '✓' : '✗'}</span>
              <span className="sr-only">{correct ? 'Correct:' : 'Missed:'}</span> {question.prompt}
              {!correct && <span className="placement__explain"> {question.explain}</span>}
            </li>
          ))}
        </ul>
        <div className="placement__actions">
          <button type="button" className="placement__start" onClick={() => { setOpen(false); onPlace(result.startSectionId); }}>
            Start at {titleOf(result.startSectionId)}
          </button>
          <button type="button" className="placement__link" onClick={() => setOpen(false)}>Close</button>
        </div>
      </section>
    );
  }

  const q = PLACEMENT_QUESTIONS[index];
  return (
    <section className="placement" aria-labelledby="placement-q">
      <p className="placement__count">Question {index + 1} of {PLACEMENT_QUESTIONS.length} · {titleOf(q.sectionId)}</p>
      <fieldset className="placement__question">
        <legend id="placement-q">{q.prompt}</legend>
        {q.options.map((option, i) => (
          <label key={option} className={`placement__option ${chosen === i ? 'is-chosen' : ''}`}>
            <input type="radio" name={`placement-${q.id}`} checked={chosen === i} onChange={() => setChosen(i)} />
            {option}
          </label>
        ))}
      </fieldset>
      <div className="placement__actions">
        <button type="button" className="placement__start" disabled={chosen === null} onClick={next}>
          {index + 1 < PLACEMENT_QUESTIONS.length ? 'Next' : 'See where to start'}
        </button>
        <button type="button" className="placement__link" onClick={() => { setChosen(-1); }} disabled={chosen === -1}>
          I don't know
        </button>
        <button type="button" className="placement__link" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </section>
  );
}
