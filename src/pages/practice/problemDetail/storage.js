import { buildStarterCode } from '../languageConfig';

export function describeSuite(suite) {
  const parts = [`${suite.visible.length} visible tests here`, `${suite.hidden.length} hidden tests on Submit`];
  if (suite.performance) parts.push('one large speed test');
  const order = suite.compare === 'unordered' || suite.compare === 'unorderedNested'
    ? ' Any order of results is accepted.'
    : suite.compare?.validator ? ' Any valid answer is accepted.' : '';
  return `${parts.join(', ')}.${order}`;
}

export const defaultStarterCode = buildStarterCode('', 'javascript');

export const PREFERRED_LANGUAGE_KEY = 'algovista.practice.preferred-language.v1';

export function accountScopedKey(baseKey, accountScope = '') {
  const normalized = String(accountScope || '').trim().slice(0, 160);
  return normalized ? `${baseKey}:account:${encodeURIComponent(normalized)}` : baseKey;
}

export function draftKey(problemId, language, scope = 'main', accountScope = '') {
  return accountScopedKey(`algovista.practice.draft.v1:${scope}:${problemId}:${language}`, accountScope);
}

export function notesKey(problemId, accountScope = '') {
  return accountScopedKey(`algovista.practice.notes.v1:${problemId}`, accountScope);
}

export function customCaseKey(problemId, accountScope = '') {
  return accountScopedKey(`algovista.practice.custom-case.v1:${problemId}`, accountScope);
}

export function submissionsKey(problemId, accountScope = '') {
  return accountScopedKey(`algovista.practice.submissions.v1:${problemId}`, accountScope);
}

export function readLocalString(key, fallback = '') {
  if (typeof window === 'undefined') return fallback;
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function readLocalJson(key, fallback) {
  try {
    const parsed = JSON.parse(readLocalString(key, ''));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
