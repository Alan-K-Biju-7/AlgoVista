// Finds where a learner's run first departs from the reference run on the
// same input.
//
// Two different programs rarely line up statement by statement, so the runs
// are compared through variables that both use (e.g. left, right, dp, seen):
// for each shared name in the main function, take the sequence of values it
// takes over time and find the first value that differs. The earliest such
// point in the learner's run is reported. When the programs share no
// variable names, the report falls back to the returned value.
import { canonical, formatRef } from './traceModel';

function mainDepth(steps) {
  const first = steps.find((s) => s.e === 'call');
  return first ? first.d : 1;
}

// name -> [{ step, value (canonical JSON), text }] with consecutive repeats removed.
function valueHistories(steps) {
  const depth = mainDepth(steps);
  const histories = new Map();
  steps.forEach((step, index) => {
    if (step.d !== depth || step.e === 'return') return;
    for (const [name, ref] of Object.entries(step.vars || {})) {
      const value = JSON.stringify(canonical(ref, step.heap));
      const history = histories.get(name) || [];
      if (!history.length || history[history.length - 1].value !== value) {
        history.push({ step: index, value, text: formatRef(ref, step.heap) });
      }
      histories.set(name, history);
    }
  });
  return histories;
}

// Steps record the state *before* their line runs, so a value first seen at
// step i was written by the line of the previous step in the same function.
function writerLine(steps, index) {
  const here = steps[index];
  for (let i = index - 1; i >= 0; i -= 1) {
    const s = steps[i];
    if (s.d === here.d && s.e === 'line') return s.line;
    if (s.d < here.d) break;
  }
  return here.line;
}

function finalReturn(steps) {
  const depth = mainDepth(steps);
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    if (steps[i].e === 'return' && steps[i].d === depth) return { index: i, step: steps[i] };
  }
  return null;
}

/**
 * compareRuns(yours, reference) ->
 *   null when no difference is found, otherwise
 *   { kind: 'variable', name, step, line, yours, reference, referenceStep, note }
 *   or { kind: 'return', step, line, yours, reference }
 *   or { kind: 'error', step, line, message }
 */
// An endless loop shows up as the same line with exactly the same variables
// coming back. Returns the first repeat, or null.
export function findRepeatedState(steps) {
  const seen = new Map();
  for (let i = 0; i < steps.length; i += 1) {
    const s = steps[i];
    if (s.e !== 'line') continue;
    const key = `${s.d}|${s.line}|${JSON.stringify(Object.entries(s.vars).map(([k, v]) => [k, canonical(v, s.heap)]))}`;
    if (seen.has(key)) {
      const vars = Object.entries(s.vars)
        .filter(([, v]) => !('r' in v))
        .slice(0, 4)
        .map(([k, v]) => `${k} = ${formatRef(v, s.heap)}`)
        .join(', ');
      return { firstStep: seen.get(key), repeatStep: i, line: s.line, vars };
    }
    seen.set(key, i);
  }
  return null;
}

export function compareRuns(yours, reference, { error = null, stoppedEarly = false } = {}) {
  if (!yours?.length) return null;
  if (error && !stoppedEarly) {
    const last = yours.length - 1;
    return { kind: 'error', step: last, line: yours[last].line, message: error };
  }
  if (!reference?.length) {
    if (!error) return null;
    const last = yours.length - 1;
    return { kind: 'error', step: last, line: yours[last].line, message: error };
  }

  const mine = valueHistories(yours);
  const theirs = valueHistories(reference);
  let best = null;      // a variable that takes a different value
  let endedSooner = 0; // variables whose history is a strict prefix of the reference's
  let ranLonger = 0;    // ... or the other way round
  for (const [name, history] of mine) {
    const other = theirs.get(name);
    if (!other) continue;
    const limit = Math.min(history.length, other.length);
    let k = 0;
    while (k < limit && history[k].value === other[k].value) k += 1;
    if (k === history.length && k === other.length) continue; // identical
    if (k === history.length) { endedSooner += 1; continue; }
    if (k === other.length) { ranLonger += 1; continue; }
    const at = history[k];
    const candidate = {
      kind: 'variable',
      name,
      step: at.step,
      line: writerLine(yours, at.step),
      yours: history[k].text,
      reference: other[k].text,
      referenceStep: other[k].step,
      changeNumber: k + 1,
    };
    if (!best || candidate.step < best.step) best = candidate;
  }
  if (!best && (endedSooner || ranLonger)) {
    const a = finalReturn(yours);
    const b = finalReturn(reference);
    if (a && b) {
      return {
        kind: endedSooner >= ranLonger ? 'early-return' : 'late-return',
        step: a.index,
        line: a.step.line,
        yours: formatRef(a.step.value, a.step.heap),
        reference: formatRef(b.step.value, b.step.heap),
        referenceStep: b.index,
      };
    }
  }
  if (best) return best;
  if (stoppedEarly) {
    const last = yours.length - 1;
    return { kind: 'error', step: last, line: yours[last].line, message: error };
  }

  const a = finalReturn(yours);
  const b = finalReturn(reference);
  if (a && b && JSON.stringify(canonical(a.step.value, a.step.heap)) !== JSON.stringify(canonical(b.step.value, b.step.heap))) {
    return {
      kind: 'return',
      step: a.index,
      line: a.step.line,
      yours: formatRef(a.step.value, a.step.heap),
      reference: formatRef(b.step.value, b.step.heap),
      referenceStep: b.index,
    };
  }
  return null;
}

export function describeDifference(diff) {
  if (!diff) return '';
  if (diff.kind === 'error') return `Your code stopped after line ${diff.line}: ${diff.message}`;
  if (diff.kind === 'early-return') return `Every value matched the reference until your code returned ${diff.yours} on line ${diff.line}. The reference keeps going and returns ${diff.reference}, so your return condition fires too early.`;
  if (diff.kind === 'late-return') return `Every value matched the reference, but your code keeps going after the point where the reference stops, and returns ${diff.yours} on line ${diff.line} instead of ${diff.reference}. Look for a missing early return or loop exit.`;
  if (diff.kind === 'return') return `Your function returned ${diff.yours} on line ${diff.line}; the reference returns ${diff.reference}.`;
  const ordinal = diff.changeNumber === 1 ? 'first value' : `change #${diff.changeNumber}`;
  return `\`${diff.name}\` first differs on line ${diff.line} (${ordinal}): yours is ${diff.yours}, the reference has ${diff.reference}.`;
}
