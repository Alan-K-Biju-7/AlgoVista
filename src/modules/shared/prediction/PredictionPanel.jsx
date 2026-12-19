import './Prediction.css';

export default function PredictionPanel({ prediction }) {
  const { enabled, setEnabled, pending, feedback, score, answer, skip, simulatorId } = prediction;
  const pct = score.total ? Math.round((score.right / score.total) * 100) : null;
  return (
    <section className="predict" aria-label="Predict the next step">
      <div className="predict__head">
        <label className="predict__toggle">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            data-testid={`predict-toggle-${simulatorId}`}
          />
          <span>Predict before each step</span>
        </label>
        {score.total > 0 && (
          <span className="predict__score">
            {score.right}/{score.total} right{pct != null ? ` (${pct}%)` : ''}{score.streak >= 3 ? ` · ${score.streak} in a row` : ''}
          </span>
        )}
      </div>

      {enabled && !pending && !feedback && (
        <p className="predict__idle">Press Step: you will be asked what happens next before it is shown.</p>
      )}

      {pending && (
        <div className="predict__question" role="group" aria-labelledby={`predict-q-${simulatorId}`}>
          <p id={`predict-q-${simulatorId}`} className="predict__prompt">{pending.question.prompt}</p>
          <div className="predict__options">
            {pending.question.options.map((o) => (
              <button key={o.key} type="button" onClick={() => answer(o.key)}>{o.label}</button>
            ))}
          </div>
          <button type="button" className="predict__skip" onClick={skip}>Just show me</button>
        </div>
      )}

      {feedback && (
        <p className={`predict__feedback ${feedback.correct ? 'is-right' : 'is-wrong'}`} role="status">
          <strong>{feedback.correct ? 'Right.' : `Not quite: ${feedback.right}.`}</strong>
          {feedback.explain ? ` ${feedback.explain}` : ''}
        </p>
      )}
    </section>
  );
}
