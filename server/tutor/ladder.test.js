'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createOfflineTutorResponse, prepareTutorTurn } = require('./index');
const { HINT_LADDER, groundedProblemFields, problemKnowledge, pseudocodeSteps } = require('./knowledge');
const catalog = require('./problemCatalog');

function request(rung, consumed, extra = {}) {
  return {
    version: 2,
    question: 'Why does it fail?',
    mode: extra.mode || 'debug',
    hintLevel: rung,
    privacy: {},
    context: {
      problem: { ...groundedProblemFields('daily-temperatures', rung), id: 'daily-temperatures', title: 'Daily Temperatures', difficulty: 'Medium', pattern: 'Stack' },
      execution: { language: 'javascript', verdict: 'wrong-answer', ...(extra.execution || {}) },
      learner: {},
    },
    coachingState: { consumedHintLevels: consumed },
  };
}

const offline = (req) => {
  const turn = prepareTutorTurn(req);
  return createOfflineTutorResponse(turn.request, turn.grounding);
};

test('knowledge exists for every catalog problem', () => {
  for (const { id } of catalog.loadCanonicalProblemCatalog()) {
    const k = problemKnowledge(id);
    assert.ok(k, id);
    assert.ok(k.statement && k.technique && k.hints.length, id);
  }
});

test('the ladder has four rungs in the planned order', () => {
  assert.deepEqual(HINT_LADDER.map((r) => r.name), ['Nudge', 'Question', 'Key line', 'Pseudocode']);
});

test('grounding unlocks one more piece per rung, and rung 0 never names the technique', () => {
  const text = (rung) => JSON.stringify(groundedProblemFields('daily-temperatures', rung));
  assert.doesNotMatch(text(0), /Monotonic stack|Hint 1/);
  assert.match(text(1), /Monotonic stack/);
  assert.match(text(1), /Hint 1/);
  assert.doesNotMatch(text(1), /Hint 2/);
  assert.match(text(2), /Hint 2/);
  assert.match(text(3), /Hint 3/);
});

test('a rung cannot be skipped: it is capped one above the highest given', () => {
  assert.equal(prepareTutorTurn(request(3, [])).request.hintLevel, 0);
  assert.equal(prepareTutorTurn(request(3, [0])).request.hintLevel, 1);
  assert.equal(prepareTutorTurn(request(3, [0, 1, 2])).request.hintLevel, 3);
  assert.equal(prepareTutorTurn(request(1, [0, 1, 2])).request.hintLevel, 1);
});

test('offline answers follow the ladder and use the trace difference', () => {
  const mismatch = '`stack` first differs on line 6 (first value): yours is [0,1], the reference has [1].';
  const exec = { execution: { firstMismatch: mismatch } };
  const r0 = offline(request(0, [], exec));
  assert.match(r0.message, /first place your run goes wrong/);
  assert.doesNotMatch(r0.message, /monotonic/i);
  const r1 = offline(request(1, [0], exec));
  assert.match(r1.message, /monotonic stack/i);
  assert.match(r1.message, /\?/);
  const r2 = offline(request(2, [0, 1], exec));
  assert.match(r2.message, /Look at line 6/);
  const r3 = offline(request(3, [0, 1, 2], exec));
  assert.match(r3.message, /plain steps \(no code\): 1\. Set up a stack of indexes\./);
  assert.doesNotMatch(r3.message, /function|=>|def /);
  assert.equal(r3.solutionRevealed, false);
});

test('socratic offline answers start from the statement, then the technique', () => {
  const r0 = offline(request(0, [], { mode: 'socratic' }));
  assert.match(r0.message, /days until a warmer temperature/);
  const r2 = offline(request(2, [0, 1], { mode: 'socratic' }));
  assert.match(r2.message, /The key step/);
});

test('pseudocode is plain language for every problem', () => {
  for (const { id } of catalog.loadCanonicalProblemCatalog()) {
    const steps = pseudocodeSteps(id);
    assert.ok(steps.length >= 2 && steps.length <= 8, id);
    for (const step of steps) assert.doesNotMatch(step, /\bfunction\b|=>|\bdef\b|;\s*$/, `${id}: ${step}`);
  }
});

test('the concept coach never answers in debug mode', () => {
  const { prepareCoachTurn } = require('../aiTurns');
  const turn = prepareCoachTurn({ message: 'When should I use a monotonic stack?', concept: null, progress: {}, history: [], tutorProfile: { preferredMode: 'debug' } });
  assert.equal(turn.request.mode, 'socratic');
});
