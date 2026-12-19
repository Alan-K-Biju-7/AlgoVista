// Mistake notebook: every failed submission is kept with the case it failed
// on, so it can be replayed and reviewed later. Stored per account scope in
// this browser.

export const MISTAKES_STORAGE_KEY = 'algovista.mistakes.v1';
const MAX_ENTRIES = 80;
const MAX_CODE = 6000;
const MAX_TEXT = 1500;

const KIND_LABEL = {
  'wrong-answer': 'Wrong answer',
  runtime: 'Runtime error',
  'too-slow': 'Too slow',
  timeout: 'Time limit exceeded',
};

function keyFor(scope) {
  return scope ? `${MISTAKES_STORAGE_KEY}:${scope}` : MISTAKES_STORAGE_KEY;
}

function clip(value, max = MAX_TEXT) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** What kind of input broke the code, in words a learner recognises. */
export function describeInput(input) {
  if (!Array.isArray(input)) return null;
  const first = input[0];
  if (Array.isArray(first)) {
    if (first.length === 0) return 'an empty input';
    if (first.length === 1) return 'a single element';
    const flat = first.flat(Infinity).filter((v) => typeof v === 'number');
    if (flat.some((v) => v < 0)) return 'negative numbers';
    if (new Set(first.map((v) => JSON.stringify(v))).size < first.length) return 'duplicate values';
    if (first.length > 1000) return 'a very large input';
  }
  if (typeof first === 'string') {
    if (first.length === 0) return 'an empty string';
    if (first.length === 1) return 'a one-character string';
  }
  if (typeof first === 'number' && first <= 0) return 'zero or a negative number';
  return null;
}

export function loadMistakes(scope = '', storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(keyFor(scope)) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((m) => m && typeof m.problemId === 'string' && typeof m.id === 'string').slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

function save(list, scope, storage) {
  try {
    storage?.setItem(keyFor(scope), JSON.stringify(list.slice(0, MAX_ENTRIES)));
  } catch {
    // Storage full or blocked: the notebook keeps working for this visit.
  }
  return list;
}

/**
 * Record the first failing case of a submission. The same problem and input
 * are merged into one entry with a count, so repeating a mistake is visible.
 */
export function recordMistake({ problem, language, results, code, now = new Date() }, scope = '', storage = globalThis.localStorage) {
  const failing = (results || []).find((r) => !r.passed && !r.performance) || (results || []).find((r) => !r.passed);
  if (!problem || !failing) return loadMistakes(scope, storage);
  const inputKey = clip(failing.input, 400);
  const id = `${problem.id}::${inputKey}`;
  const list = loadMistakes(scope, storage);
  const existing = list.find((m) => m.id === id);
  let parsedInput = null;
  try { parsedInput = JSON.parse(failing.input); } catch { parsedInput = null; }
  const entry = {
    id,
    problemId: problem.id,
    title: problem.title,
    pattern: problem.pattern,
    language,
    kind: failing.performance ? 'too-slow' : failing.kind || 'wrong-answer',
    hidden: Boolean(failing.hidden),
    input: clip(failing.input),
    expected: clip(failing.expected),
    got: clip(failing.got),
    error: failing.error ? clip(failing.error, 400) : null,
    inputShape: describeInput(parsedInput),
    code: clip(code || '', MAX_CODE),
    count: (existing?.count || 0) + 1,
    firstAt: existing?.firstAt || now.toISOString(),
    lastAt: now.toISOString(),
    resolved: false,
    resolvedAt: null,
    note: existing?.note || '',
    replays: existing?.replays || 0,
    replaysRight: existing?.replaysRight || 0,
  };
  return save([entry, ...list.filter((m) => m.id !== id)], scope, storage);
}

/** An accepted submission closes every open mistake on that problem. */
export function resolveMistakes(problemId, scope = '', storage = globalThis.localStorage, now = new Date()) {
  const list = loadMistakes(scope, storage);
  if (!list.some((m) => m.problemId === problemId && !m.resolved)) return list;
  return save(list.map((m) => (m.problemId === problemId && !m.resolved
    ? { ...m, resolved: true, resolvedAt: now.toISOString() }
    : m)), scope, storage);
}

export function updateMistake(id, patch, scope = '', storage = globalThis.localStorage) {
  const list = loadMistakes(scope, storage);
  return save(list.map((m) => (m.id === id ? { ...m, ...patch } : m)), scope, storage);
}

export function kindLabel(kind) {
  return KIND_LABEL[kind] || 'Failed';
}

/** Summary for the notebook header: open count and the most common causes. */
export function summariseMistakes(list) {
  const open = list.filter((m) => !m.resolved);
  const shapes = {};
  const patterns = {};
  for (const m of open) {
    if (m.inputShape) shapes[m.inputShape] = (shapes[m.inputShape] || 0) + 1;
    if (m.pattern) patterns[m.pattern] = (patterns[m.pattern] || 0) + 1;
  }
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, count]) => ({ name, count }));
  return { open: open.length, fixed: list.length - open.length, shapes: top(shapes), patterns: top(patterns) };
}
