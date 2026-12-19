'use strict';

// Server-owned problem knowledge for grounding the tutor, generated from the
// practice catalog by scripts/build-tutor-knowledge.mjs. Clients may only send
// a problem id, so every fact the tutor relies on comes from here.
const KNOWLEDGE = require('./problemKnowledge.json');

// The hint ladder, in order. Each turn may go at most one rung higher than
// the highest rung already given in the attempt.
const HINT_LADDER = Object.freeze([
  Object.freeze({
    level: 0,
    name: 'Nudge',
    instruction: 'Hint rung 0 (nudge): in one or two sentences, point the learner at where to look (a part of the statement, the smallest failing case, or the first difference in the trace). Do not name the technique, the data structure or any step.',
  }),
  Object.freeze({
    level: 1,
    name: 'Question',
    instruction: 'Hint rung 1 (question): ask one guiding question that leads toward the technique, for example by asking what would make the repeated work unnecessary. You may name the technique only inside the question. No steps and no code.',
  }),
  Object.freeze({
    level: 2,
    name: 'Key line',
    instruction: 'Hint rung 2 (key line): point to the exact line, variable or moment where things go wrong, using the execution mismatch when one is supplied. Say what to look at, not what to write.',
  }),
  Object.freeze({
    level: 3,
    name: 'Pseudocode',
    instruction: 'Hint rung 3 (pseudocode): give the approach as at most eight short plain-language steps. Never write runnable code in any programming language.',
  }),
]);

function problemKnowledge(problemId) {
  return Object.hasOwn(KNOWLEDGE, String(problemId || '')) ? KNOWLEDGE[problemId] : null;
}

/**
 * Grounding fields for a problem, limited by the hint rung: rung 0 shares
 * only the statement and examples, so a model cannot leak the technique; each
 * higher rung unlocks one more hint.
 */
function groundedProblemFields(problemId, hintLevel = 1) {
  const k = problemKnowledge(problemId);
  if (!k) return {};
  const level = Math.max(0, Math.min(3, Number(hintLevel) || 0));
  const facts = [];
  if (level >= 1) {
    if (k.technique) facts.push({ id: 'technique', text: `Technique: ${k.technique.name}. ${k.technique.idea}` });
    if (k.clue) facts.push({ id: 'signal', text: `Signal in the statement: ${k.clue}.` });
    if (k.explanation) facts.push({ id: 'approach', text: k.explanation });
  }
  if (k.timeO) facts.push({ id: 'complexity', text: `Target complexity: ${k.timeO} time${k.spaceO ? `, ${k.spaceO} space` : ''}.` });
  k.pitfalls.forEach((text, i) => facts.push({ id: `pitfall-${i + 1}`, text }));
  const hintCount = level === 0 ? 0 : level === 1 ? 1 : level === 2 ? 2 : k.hints.length;
  k.hints.slice(0, hintCount).forEach((text, i) => facts.push({ id: `hint-${i + 1}`, text: `Hint ${i + 1}: ${text}` }));
  return {
    statement: k.statement,
    examples: k.examples,
    ...(level >= 1 ? { invariant: k.invariant } : {}),
    facts,
  };
}

/** Steps for rung 3, built from the hints: plain language, never code. */
function pseudocodeSteps(problemId) {
  const k = problemKnowledge(problemId);
  if (!k) return [];
  const steps = [];
  if (k.technique) steps.push(`Set up a ${k.technique.structure.toLowerCase()}.`);
  k.hints.forEach((hint) => steps.push(hint));
  steps.push('Return the answer once every element has been handled, then check the edge cases.');
  return steps.slice(0, 8);
}

module.exports = {
  HINT_LADDER,
  groundedProblemFields,
  problemKnowledge,
  pseudocodeSteps,
};
