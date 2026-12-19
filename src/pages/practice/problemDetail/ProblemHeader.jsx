import { Badge, DIFF_COLOR } from './ProblemParts';

export default function ProblemHeader({
  problem, practiceMode, topicColor, onBack, bookmarked, onToggleBookmark, isAuthenticated, tutorOpen, onOpenTutor,
}) {
  return (
    <div className="problem-detail-header">
      <button
        type="button"
        onClick={onBack}
        style={{
          background: 'transparent',
          border: '1px solid var(--border-default)',
          color: 'var(--text-secondary)',
          fontWeight: 750,
        }}
      >
        Back
      </button>
      <h2 style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--text-primary)', flex: 1 }}>
        {problem.title}
      </h2>
      <Badge color={DIFF_COLOR[problem.difficulty] || '#8b9cc8'}>{problem.difficulty}</Badge>
      {practiceMode === 'learn' && <Badge color={topicColor}>{problem.pattern}</Badge>}
      {practiceMode === 'learn' && problem.timeO && <Badge color="#4a9eff">{problem.timeO}</Badge>}
      {practiceMode === 'learn' && problem.spaceO && <Badge color="#f5a623">{problem.spaceO}</Badge>}
      <button
        type="button"
        onClick={onToggleBookmark}
        aria-label={bookmarked ? `Remove ${problem.title} from bookmarks` : `Add ${problem.title} to bookmarks`}
        title={bookmarked ? 'Remove bookmark' : 'Add bookmark'}
        style={{
          width: '2.2rem',
          height: '2.2rem',
          padding: 0,
          borderRadius: '0.45rem',
          background: bookmarked ? `${topicColor}16` : 'transparent',
          color: bookmarked ? topicColor : 'var(--text-muted)',
          border: bookmarked ? `1px solid ${topicColor}55` : '1px solid var(--border-default)',
          fontWeight: 900,
        }}
      >
        {bookmarked ? '★' : '☆'}
      </button>
      <button
        type="button"
        className={`practice-tutor-launcher ${isAuthenticated ? '' : 'is-locked'}`.trim()}
        style={{ '--tutor-launcher-color': topicColor }}
        onClick={onOpenTutor}
        aria-haspopup="dialog"
        aria-expanded={tutorOpen}
      >
        <span aria-hidden="true">{isAuthenticated ? '✦' : '▣'}</span>
        <b>Personal Tutor</b>
        <small>{isAuthenticated ? 'Context-aware' : 'Sign in to use'}</small>
      </button>
    </div>
  );
}
