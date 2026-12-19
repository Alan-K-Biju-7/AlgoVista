import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getAllProblemsFlat } from '../practice/allProblems';
import { usePracticeProgress } from '../practice/usePracticeProgress';
import { EVIDENCE_LADDER, buildMasteryMap } from './mastery';
import { loadTrainerStats } from './patternTrainer';

const SEGMENTS = EVIDENCE_LADDER.slice(1);

export default function MasteryMap() {
  const problems = useMemo(() => getAllProblemsFlat(), []);
  const { getStatus, getRecord } = usePracticeProgress();
  const drillStats = useMemo(() => loadTrainerStats(), []);
  const map = buildMasteryMap(problems, { getStatus, getRecord, drillStats });
  const readyCount = map.filter((t) => t.ready).length;

  return (
    <div className="mastery">
      <p className="review-note">
        <strong>{readyCount} of {map.length}</strong> techniques are interview-ready: recalled after a gap or solved under
        time on at least two problems (one Medium or Hard), and recognised in the pattern drill.
      </p>
      <ul className="mastery-legend" aria-label="Evidence levels">
        {SEGMENTS.map((s) => <li key={s.id}><span className={`mastery-swatch mastery-swatch--${s.id}`} aria-hidden="true" />{s.label}</li>)}
      </ul>
      <ul className="mastery-grid">
        {map.map((t) => (
          <li key={t.key} className={`mastery-card ${t.ready ? 'is-ready' : ''}`}>
            <div className="mastery-card__head">
              <h2>{t.name}</h2>
              {t.ready && <span className="mastery-ready">Interview-ready</span>}
            </div>
            <div
              className="mastery-bar"
              role="img"
              aria-label={SEGMENTS.filter((s) => t.counts[s.id]).map((s) => `${t.counts[s.id]} ${s.label.toLowerCase()}`).join(', ') || `${t.total} problems, none started`}
            >
              {SEGMENTS.map((s) => (t.counts[s.id] ? (
                <span key={s.id} className={`mastery-swatch mastery-swatch--${s.id}`} style={{ flexGrow: t.counts[s.id] }} />
              ) : null))}
              {t.counts.none > 0 && <span className="mastery-swatch mastery-swatch--none" style={{ flexGrow: t.counts.none }} />}
            </div>
            <p className="review-item__meta">
              {t.total} problem{t.total === 1 ? '' : 's'}
              {t.recognition != null && ` · recognised ${Math.round(t.recognition * 100)}% in drills`}
            </p>
            <p className="mastery-reason">{t.reason}</p>
            {t.next && !t.ready && (
              <Link className="drill-link" to={`/practice/${t.next.id}`}>Next: {t.next.title} ({t.next.difficulty})</Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
