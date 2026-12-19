// "Build it yourself": hide one key line of a reference solution. The
// learner's line is judged by running the real tests, so any correct line
// passes, not only the original one.

const OPERATOR = /(\+\+|--|[+\-*/%]=|[<>]=?|===?|!==?|&&|\|\||\?|\.push\(|\.pop\(|\.set\(|\.add\(|\.get\(|\.has\(|Math\.|\bappend\(|\bheappush|\bheappop|\[[^\]]+\]\s*=)/g;

function isCandidate(line, language) {
  const t = line.trim();
  if (!t || t.length < 8) return false;
  if (t.startsWith('//') || t.startsWith('#') || t.startsWith('*') || t.startsWith('/*')) return false;
  if (/^(function|def|class|import|from|export)\b/.test(t)) return false;
  if (language === 'python' ? /:\s*(#.*)?$/.test(t) : /[{}]/.test(t)) return false;
  if (/^(return|pass|break|continue)\s*;?$/.test(t)) return false;
  if (/^(const|let|var)\s+\w+\s*=\s*(\[\]|\{\}|new (Map|Set)\(\)|0|1|''|"")\s*;?$/.test(t)) return false;
  if (/^\w+\s*=\s*(\[\]|\{\}|set\(\)|dict\(\)|0|1)\s*$/.test(t)) return false;
  return true;
}

/** Candidate lines, best first: deeper inside loops and with more operations. */
export function blankCandidates(source, language = 'javascript') {
  const lines = String(source || '').split('\n');
  return lines
    .map((line, index) => {
      if (!isCandidate(line, language)) return null;
      const indent = line.match(/^\s*/)[0].length;
      const ops = (line.match(OPERATOR) || []).length;
      return { index, score: ops * 2 + Math.min(indent, 12) / 2 };
    })
    .filter((c) => c && c.score >= 3)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 5)
    .map((c) => c.index);
}

export function buildBlank(source, language = 'javascript', attempt = 0) {
  const candidates = blankCandidates(source, language);
  if (!candidates.length) return null;
  const lines = String(source).split('\n');
  const index = candidates[attempt % candidates.length];
  const indent = lines[index].match(/^\s*/)[0];
  const marker = language === 'python' ? '# ✏️ Fill in this line' : '// ✏️ Fill in this line';
  const code = lines.map((line, i) => (i === index ? `${indent}${marker}` : line)).join('\n');
  return { code, lineNumber: index + 1, answer: lines[index].trim(), candidates: candidates.length, attempt };
}
