import { useState } from 'react';
import { buildBlank } from '../fillBlank';

export function useFillBlank({ problem, language, setCode, setResults, setTab, noteHint }) {
  // "Build it yourself": the reference with one key line hidden. Seeing the
  // rest of the solution is real help, so it counts like a deep hint.
  const [blank, setBlank] = useState(null);
  const startBlank = async (attempt = 0) => {
    let source = problem.solution;
    if (language === 'python') {
      const { PYTHON_SOLUTIONS } = await import('../neetcode150/python/index');
      source = PYTHON_SOLUTIONS[problem.id] || '';
    }
    const built = buildBlank(source, language === 'python' ? 'python' : 'javascript', attempt);
    if (!built) return;
    noteHint(2);
    setBlank({ ...built, language, revealed: false });
    setCode(built.code);
    setResults(null);
    setTab('editor');
  };
  return { blank, setBlank, startBlank };
}

export function FillBlankBanner({ blank, onReveal, onAnother, onClose }) {
  return (
    <div className="fill-blank-banner" role="status">
      <span>
        <strong>Build it yourself:</strong> line {blank.lineNumber} is missing. Write it, then run the tests:
        any line that makes them pass is correct.
      </span>
      {blank.revealed ? (
        <code>{blank.answer}</code>
      ) : (
        <button type="button" onClick={onReveal}>Show the line</button>
      )}
      {blank.candidates > 1 && <button type="button" onClick={onAnother}>Try another line</button>}
      <button type="button" onClick={onClose} aria-label="Close the fill-in exercise">✕</button>
    </div>
  );
}
