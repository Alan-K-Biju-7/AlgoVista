import { SectionLabel } from './ProblemParts';
import { defaultStarterCode } from './storage';

export default function SolutionPanel({ problem, language, pythonSolution, judgeSuite, topicColor }) {
  return (
    <>
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-default)',
        borderRadius: '0.6rem',
        padding: '1rem',
        marginBottom: '1rem',
      }}
    >
      <pre
        style={{
          margin: 0,
          fontSize: '0.85rem',
          color: 'var(--text-primary)',
          overflowX: 'auto',
          lineHeight: 1.6,
          fontFamily: 'monospace',
        }}
      >
        {language === 'python'
          ? (pythonSolution || 'Loading the Python solution…')
          : (problem.solution || defaultStarterCode)}
      </pre>
      <p style={{ margin: '0.6rem 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        {language === 'python' ? 'Python 3 reference solution' : 'JavaScript reference solution'} · checked against every visible and hidden test{judgeSuite?.performance ? ' and the speed test' : ''}.
      </p>
    </div>
    <div
      style={{
        padding: '0.9rem',
        borderRadius: '0.6rem',
        background: `${topicColor}0d`,
        border: `1px solid ${topicColor}30`,
      }}
    >
      <SectionLabel>Key Insight</SectionLabel>
      <p style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.65 }}>
        {problem.pattern_explanation}
      </p>
    </div>
    </>
  );
}
