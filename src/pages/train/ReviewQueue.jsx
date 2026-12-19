import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getAllProblemsFlat } from '../practice/allProblems';
import { describeInterval, reviewPriority } from '../practice/spacedReview';
import { usePracticeProgress } from '../practice/usePracticeProgress';
import { patternFor } from './patternCatalog';

const DAY = 86_400_000;

function whenLabel(iso, now) {
  const days = Math.round((Date.parse(iso) - now) / DAY);
  if (days <= 0) return days === 0 ? 'today' : `${-days} day${days === -1 ? '' : 's'} overdue`;
  return describeInterval(days);
}

export function buildReviewBoard(problems, records, now = Date.now()) {
  const scheduled = problems
    .map((problem) => ({ problem, record: records[problem.id] }))
    .filter(({ record }) => record?.nextReviewAt);
  const due = scheduled
    .filter(({ record }) => Date.parse(record.nextReviewAt) <= now)
    .sort((a, b) => reviewPriority(b.record, now) - reviewPriority(a.record, now));
  const upcoming = scheduled
    .filter(({ record }) => Date.parse(record.nextReviewAt) > now)
    .sort((a, b) => Date.parse(a.record.nextReviewAt) - Date.parse(b.record.nextReviewAt));
  const week = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const from = start.getTime() + i * DAY;
    return {
      label: i === 0 ? 'Today' : new Date(from).toLocaleDateString(undefined, { weekday: 'short' }),
      count: scheduled.filter(({ record }) => {
        const t = Date.parse(record.nextReviewAt);
        return i === 0 ? t < from + DAY : t >= from && t < from + DAY;
      }).length,
    };
  });
  return { due, upcoming, week, total: scheduled.length };
}

export default function ReviewQueue() {
  const { records } = usePracticeProgress();
  const problems = useMemo(() => getAllProblemsFlat(), []);
  const now = Date.now();
  const board = buildReviewBoard(problems, records, now);
  const peak = Math.max(1, ...board.week.map((d) => d.count));

  if (!board.total) {
    return (
      <section className="review-empty">
        <h2>Nothing to review yet</h2>
        <p>
          Every problem you solve is scheduled to come back just before you are likely to forget it.
          Solving alone and quickly pushes it further out; needing hints brings it back sooner.
        </p>
        <Link className="drill-button" to="/practice">Solve your first problem</Link>
      </section>
    );
  }

  return (
    <div className="review">
      <section className="review-week" aria-label="Reviews due over the next 7 days">
        {board.week.map((day) => (
          <div key={day.label} className="review-week__day">
            <span className="review-week__bar" style={{ height: `${Math.max(4, (day.count / peak) * 56)}px` }} aria-hidden="true" />
            <strong>{day.count}</strong>
            <span>{day.label}</span>
          </div>
        ))}
      </section>

      <section aria-labelledby="review-due-title">
        <h2 id="review-due-title">Due now ({board.due.length})</h2>
        {board.due.length === 0 ? (
          <p className="review-note">You are up to date. Next review: {board.upcoming[0] ? `${board.upcoming[0].problem.title}, ${whenLabel(board.upcoming[0].record.nextReviewAt, now)}` : 'none'}.</p>
        ) : (
          <>
            <p className="review-note">
              Most at risk of being forgotten first. Review mode hides hints and starts from a blank editor,
              so a pass is real recall.
            </p>
            <ol className="review-list">
              {board.due.map(({ problem, record }) => (
                <li key={problem.id} className="review-item">
                  <div>
                    <strong>{problem.title}</strong>
                    <span className="review-item__meta">
                      {patternFor(problem.id)?.technique.name || problem.pattern} · {problem.difficulty} · {whenLabel(record.nextReviewAt, now)}
                      {record.reviewIntervalDays ? ` · last gap ${record.reviewIntervalDays} d` : ''}
                    </span>
                  </div>
                  <Link className="drill-link" to={`/practice/${problem.id}?mode=review`} aria-label={`Review ${problem.title}`}>Review</Link>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {board.upcoming.length > 0 && (
        <section aria-labelledby="review-upcoming-title">
          <h2 id="review-upcoming-title">Coming up</h2>
          <ul className="review-list review-list--compact">
            {board.upcoming.slice(0, 8).map(({ problem, record }) => (
              <li key={problem.id} className="review-item">
                <span>{problem.title}</span>
                <span className="review-item__meta">{whenLabel(record.nextReviewAt, now)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
