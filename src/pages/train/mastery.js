import { PROBLEM_PATTERNS, TECHNIQUES } from './patternCatalog';

export const EVIDENCE_LADDER = [
  { id: 'none', label: 'Not started' },
  { id: 'seen', label: 'Seen' },
  { id: 'guided', label: 'Solved with help' },
  { id: 'independent', label: 'Solved alone' },
  { id: 'durable', label: 'Recalled later' },
  { id: 'transfer', label: 'Solved under time' },
];
const RANK = Object.fromEntries(EVIDENCE_LADDER.map((e, i) => [e.id, i]));
const DIFFICULTY = { Easy: 0, Medium: 1, Hard: 2 };

function evidenceOf(record, status) {
  if (record?.evidenceLevel && RANK[record.evidenceLevel] != null) return record.evidenceLevel;
  if (status === 'solved') return 'independent';
  if (status === 'attempted') return 'seen';
  return 'none';
}

/**
 * Interview-ready means: at least two problems recalled later or solved
 * under time, at least one of them Medium or Hard, and (when drilled) the
 * technique is recognised at least 80% of the time.
 */
export function buildMasteryMap(problems, { getStatus, getRecord, drillStats = {} }) {
  const byTechnique = {};
  for (const problem of problems) {
    const key = PROBLEM_PATTERNS[problem.id]?.[0];
    if (!key) continue;
    (byTechnique[key] ||= []).push(problem);
  }

  return Object.entries(byTechnique).map(([key, list]) => {
    const items = list.map((problem) => {
      const status = getStatus(problem.id);
      const evidence = evidenceOf(getRecord(problem.id), status);
      return { problem, evidence, rank: RANK[evidence] };
    });
    const counts = Object.fromEntries(EVIDENCE_LADDER.map((e) => [e.id, 0]));
    items.forEach((i) => { counts[i.evidence] += 1; });
    const strong = items.filter((i) => i.rank >= RANK.durable);
    const drill = drillStats[key];
    const recognition = drill?.seen ? drill.correct / drill.seen : null;
    const ready = strong.length >= 2
      && strong.some((i) => DIFFICULTY[i.problem.difficulty] >= 1)
      && (recognition == null || recognition >= 0.8);
    const best = items.reduce((max, i) => Math.max(max, i.rank), 0);

    // Next best problem: the weakest evidence first, then the easiest.
    const next = [...items]
      .filter((i) => i.rank < RANK.durable)
      .sort((a, b) => a.rank - b.rank || DIFFICULTY[a.problem.difficulty] - DIFFICULTY[b.problem.difficulty])[0];

    let reason = '';
    if (ready) reason = 'Interview-ready.';
    else if (!strong.length && best < RANK.independent) reason = 'Solve one on your own to build a base.';
    else if (strong.length < 2) reason = 'Revisit a solved one after a few days, or solve one in a mock interview.';
    else if (!strong.some((i) => DIFFICULTY[i.problem.difficulty] >= 1)) reason = 'Show it on a Medium problem.';
    else reason = 'Drill recognition: you sometimes miss when this technique applies.';

    return {
      key,
      name: TECHNIQUES[key].name,
      total: items.length,
      counts,
      score: Math.round((items.reduce((s, i) => s + i.rank, 0) / (items.length * RANK.transfer)) * 100),
      recognition,
      ready,
      reason,
      next: next ? { id: next.problem.id, title: next.problem.title, difficulty: next.problem.difficulty } : null,
    };
  }).sort((a, b) => Number(a.ready) - Number(b.ready) || b.score - a.score || a.name.localeCompare(b.name));
}
