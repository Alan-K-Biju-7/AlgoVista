import { MAX_INTERVAL_DAYS, clampEase } from './spacedReview';

export const PROGRESS_STORAGE_KEY = 'algovista.practice.progress.v1';

export const BOOKMARKS_STORAGE_KEY = 'algovista.practice.bookmarks.v1';

export const PRACTICE_RECORDS_STORAGE_KEY = 'algovista.practice.records.v1';

export const PRACTICE_ACTIVITY_STORAGE_KEY = 'algovista.practice.activity.v1';

export const REVIEW_INTERVAL_DAYS = {
  shaky: 1,
  developing: 3,
  confident: 7,
};

export const STATUS_WEIGHT = { unsolved: 0, attempted: 1, solved: 2 };

export const EVIDENCE_WEIGHT = { seen: 1, guided: 2, independent: 3, durable: 4, transfer: 5 };

export const MAX_COUNTER = 1_000_000;

export const MAX_EXPLANATION_LENGTH = 2_000;

export const MAX_LANGUAGE_LENGTH = 40;

export const SYNC_DELAY_MS = 180;

export const MAX_SYNC_BATCH = 24;

export function readStoredObject(key) {
  if (typeof window === 'undefined') return {};
  try {
    const value = window.localStorage.getItem(key);
    if (!value) return {};
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function persistObject(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable in private browsing or embedded previews.
  }
}

export function storageKeyForScope(key, accountId) {
  if (!accountId) return key;
  return `${key}.account.${encodeURIComponent(String(accountId).slice(0, 160))}`;
}

export function readScopedObject(key, accountId) {
  return readStoredObject(storageKeyForScope(key, accountId));
}

export function persistScopedObject(key, value, accountId) {
  persistObject(storageKeyForScope(key, accountId), value);
}

export function clearGuestSnapshot() {
  persistObject(PROGRESS_STORAGE_KEY, {});
  persistObject(BOOKMARKS_STORAGE_KEY, {});
  persistObject(PRACTICE_RECORDS_STORAGE_KEY, {});
  persistObject(PRACTICE_ACTIVITY_STORAGE_KEY, {});
}

export function sanitizeStatusMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value).reduce((acc, [problemId, status]) => {
    if (['unsolved', 'attempted', 'solved'].includes(status)) {
      acc[problemId] = status;
    }
    return acc;
  }, {});
}

export function sanitizeBooleanMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value).reduce((acc, [problemId, flag]) => {
    if (flag) acc[problemId] = true;
    return acc;
  }, {});
}

export function boundedCounter(value, max = MAX_COUNTER) {
  return Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
}

export function validTimestamp(value) {
  if (!value || Number.isNaN(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

export function sanitizeRecords(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value).reduce((acc, [problemId, record]) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return acc;
    acc[problemId] = {
      attempts: boundedCounter(Math.max(Number(record.attempts) || 0, Number(record.passes) || 0)),
      passes: boundedCounter(record.passes),
      hintsUsed: boundedCounter(record.hintsUsed),
      hintDepth: boundedCounter(record.hintDepth, 20),
      solutionViewed: Boolean(record.solutionViewed),
      evidenceLevel: ['seen', 'guided', 'independent', 'durable', 'transfer'].includes(record.evidenceLevel)
        ? record.evidenceLevel
        : null,
      reviewCount: boundedCounter(record.reviewCount),
      explanation: String(record.explanation || '').trim().slice(0, MAX_EXPLANATION_LENGTH),
      lastAttemptAt: validTimestamp(record.lastAttemptAt),
      solvedAt: validTimestamp(record.solvedAt),
      nextReviewAt: validTimestamp(record.nextReviewAt),
      confidence: ['shaky', 'developing', 'confident'].includes(record.confidence)
        ? record.confidence
        : null,
      lastDurationSeconds: boundedCounter(record.lastDurationSeconds, 86_400),
      reviewEase: record.reviewEase == null ? null : clampEase(record.reviewEase),
      reviewIntervalDays: boundedCounter(record.reviewIntervalDays, MAX_INTERVAL_DAYS),
      lastLanguage: String(record.lastLanguage || 'javascript').trim().toLowerCase().slice(0, MAX_LANGUAGE_LENGTH) || 'javascript',
    };
    return acc;
  }, {});
}

export function readSnapshot(accountId = '') {
  return {
    progress: sanitizeStatusMap(readScopedObject(PROGRESS_STORAGE_KEY, accountId)),
    bookmarks: sanitizeBooleanMap(readScopedObject(BOOKMARKS_STORAGE_KEY, accountId)),
    records: sanitizeRecords(readScopedObject(PRACTICE_RECORDS_STORAGE_KEY, accountId)),
    activity: readScopedObject(PRACTICE_ACTIVITY_STORAGE_KEY, accountId),
  };
}

export function newestTimestamp(left, right) {
  const leftTime = left ? Date.parse(left) : Number.NEGATIVE_INFINITY;
  const rightTime = right ? Date.parse(right) : Number.NEGATIVE_INFINITY;
  if (leftTime === Number.NEGATIVE_INFINITY && rightTime === Number.NEGATIVE_INFINITY) return null;
  return leftTime >= rightTime ? left : right;
}

export function oldestTimestamp(left, right) {
  if (!left) return right || null;
  if (!right) return left;
  return Date.parse(left) <= Date.parse(right) ? left : right;
}

export function strongerStatus(left = 'unsolved', right = 'unsolved') {
  return STATUS_WEIGHT[left] >= STATUS_WEIGHT[right] ? left : right;
}

export function mergeRecord(localRecord, serverRecord) {
  const local = sanitizeRecords({ record: localRecord }).record;
  const server = sanitizeRecords({ record: serverRecord }).record;
  if (!local) return server;
  if (!server) return local;

  const localTime = local.lastAttemptAt ? Date.parse(local.lastAttemptAt) : Number.NEGATIVE_INFINITY;
  const serverTime = server.lastAttemptAt ? Date.parse(server.lastAttemptAt) : Number.NEGATIVE_INFINITY;
  const fresher = serverTime > localTime ? server : local;
  const assistanceUsed = local.solutionViewed || server.solutionViewed || local.hintDepth > 0 || server.hintDepth > 0;
  const strongestEvidence = EVIDENCE_WEIGHT[local.evidenceLevel] >= EVIDENCE_WEIGHT[server.evidenceLevel]
    ? local.evidenceLevel
    : server.evidenceLevel;
  const evidenceLevel = ['durable', 'transfer'].includes(strongestEvidence)
    ? strongestEvidence
    : assistanceUsed
      ? 'guided'
      : strongestEvidence;
  const explanation = local.explanation.length >= server.explanation.length
    ? local.explanation
    : server.explanation;

  return sanitizeRecords({
    record: {
      attempts: Math.max(local.attempts, server.attempts, local.passes, server.passes),
      passes: Math.max(local.passes, server.passes),
      hintsUsed: Math.max(local.hintsUsed, server.hintsUsed),
      hintDepth: Math.max(local.hintDepth, server.hintDepth),
      solutionViewed: local.solutionViewed || server.solutionViewed,
      evidenceLevel,
      reviewCount: Math.max(local.reviewCount, server.reviewCount),
      explanation,
      lastAttemptAt: newestTimestamp(local.lastAttemptAt, server.lastAttemptAt),
      solvedAt: oldestTimestamp(local.solvedAt, server.solvedAt),
      nextReviewAt: fresher.nextReviewAt || newestTimestamp(local.nextReviewAt, server.nextReviewAt),
      confidence: fresher.confidence || local.confidence || server.confidence,
      lastDurationSeconds: Math.max(local.lastDurationSeconds, server.lastDurationSeconds),
      // The schedule belongs to whichever side reviewed most recently.
      reviewEase: fresher.reviewEase ?? local.reviewEase ?? server.reviewEase,
      reviewIntervalDays: fresher.reviewEase != null ? fresher.reviewIntervalDays : Math.max(local.reviewIntervalDays, server.reviewIntervalDays),
      lastLanguage: fresher.lastLanguage || local.lastLanguage || server.lastLanguage,
    },
  }).record;
}

export function normalizeAccountPracticeProgress(value) {
  const progress = {};
  const bookmarks = {};
  const records = {};
  const entries = Array.isArray(value)
    ? value.map((item) => [item?.problemId, item])
    : Object.entries(value && typeof value === 'object' ? value : {});

  entries.forEach(([key, item]) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return;
    const problemId = String(item.problemId || key || '').trim().slice(0, 160);
    if (!problemId) return;

    // Older/local adapters expose one flattened item per problem. The durable
    // repository exposes one item per language instead:
    // { "two-sum": { javascript: {...}, python: {...} } }.
    const isFlatItem = Object.prototype.hasOwnProperty.call(item, 'record')
      || Object.prototype.hasOwnProperty.call(item, 'status')
      || Object.prototype.hasOwnProperty.call(item, 'attempts')
      || Object.prototype.hasOwnProperty.call(item, 'passes');
    const languageEntries = isFlatItem
      ? [[item.language || item.record?.lastLanguage || '', item]]
      : Object.entries(item).filter(([, languageRecord]) => (
          languageRecord && typeof languageRecord === 'object' && !Array.isArray(languageRecord)
        ));

    let mergedRecord;
    let mergedStatus = 'unsolved';
    let latestLanguage = '';
    let latestLanguageTimestamp = Number.NEGATIVE_INFINITY;
    let latestBookmark = false;
    let latestBookmarkTimestamp = Number.NEGATIVE_INFINITY;
    languageEntries.forEach(([language, languageItem]) => {
      const rawRecord = languageItem.record && typeof languageItem.record === 'object'
        ? languageItem.record
        : languageItem;
      const record = sanitizeRecords({
        [problemId]: {
          ...rawRecord,
          lastLanguage: rawRecord.lastLanguage || language || 'javascript',
        },
      })[problemId];
      if (!record) return;
      mergedRecord = mergeRecord(mergedRecord, record);
      const inferredStatus = record.passes > 0
        ? 'solved'
        : record.attempts > 0
          ? 'attempted'
          : 'unsolved';
      mergedStatus = strongerStatus(
        mergedStatus,
        ['unsolved', 'attempted', 'solved'].includes(languageItem.status)
          ? languageItem.status
          : inferredStatus
      );
      const languageTimestamp = Date.parse(
        languageItem.updatedAt || record.lastAttemptAt || ''
      );
      if (Number.isFinite(languageTimestamp) && languageTimestamp >= latestLanguageTimestamp) {
        latestLanguageTimestamp = languageTimestamp;
        latestLanguage = String(language || record.lastLanguage || '').trim().toLowerCase();
      } else if (!latestLanguage) {
        latestLanguage = String(language || record.lastLanguage || '').trim().toLowerCase();
      }
      const bookmarkTimestamp = Number.isFinite(languageTimestamp)
        ? languageTimestamp
        : latestBookmarkTimestamp === Number.NEGATIVE_INFINITY
          ? 0
          : latestBookmarkTimestamp + 1;
      if (typeof languageItem.bookmarked === 'boolean' && bookmarkTimestamp >= latestBookmarkTimestamp) {
        latestBookmarkTimestamp = bookmarkTimestamp;
        latestBookmark = languageItem.bookmarked;
      }
    });

    if (mergedRecord) {
      records[problemId] = sanitizeRecords({
        [problemId]: {
          ...mergedRecord,
          lastLanguage: latestLanguage || mergedRecord.lastLanguage,
        },
      })[problemId];
    }
    progress[problemId] = mergedStatus;
    if (isFlatItem && typeof item.bookmarked === 'boolean') latestBookmark = item.bookmarked;
    if (latestBookmark) bookmarks[problemId] = true;
  });

  return { progress, bookmarks, records, activity: {} };
}

export function mergePracticeSnapshots(localSnapshot = {}, serverValue = {}) {
  const local = {
    progress: sanitizeStatusMap(localSnapshot.progress),
    bookmarks: sanitizeBooleanMap(localSnapshot.bookmarks),
    records: sanitizeRecords(localSnapshot.records),
    activity: localSnapshot.activity && typeof localSnapshot.activity === 'object' ? localSnapshot.activity : {},
  };
  const server = serverValue.progress || serverValue.records || serverValue.bookmarks
    ? {
        progress: sanitizeStatusMap(serverValue.progress),
        bookmarks: sanitizeBooleanMap(serverValue.bookmarks),
        records: sanitizeRecords(serverValue.records),
        activity: {},
      }
    : normalizeAccountPracticeProgress(serverValue);
  const problemIds = new Set([
    ...Object.keys(local.progress), ...Object.keys(server.progress),
    ...Object.keys(local.bookmarks), ...Object.keys(server.bookmarks),
    ...Object.keys(local.records), ...Object.keys(server.records),
  ]);
  const merged = { progress: {}, bookmarks: {}, records: {}, activity: local.activity };

  problemIds.forEach((problemId) => {
    const record = mergeRecord(local.records[problemId], server.records[problemId]);
    const inferredStatus = record?.passes > 0 ? 'solved' : record?.attempts > 0 ? 'attempted' : 'unsolved';
    const status = strongerStatus(strongerStatus(local.progress[problemId], server.progress[problemId]), inferredStatus);
    if (status !== 'unsolved') merged.progress[problemId] = status;
    if (local.bookmarks[problemId] || server.bookmarks[problemId]) merged.bookmarks[problemId] = true;
    if (record) merged.records[problemId] = record;
  });
  return merged;
}

export function createPracticeSyncPayload(problemId, snapshot) {
  const id = String(problemId || '').trim().slice(0, 160);
  const record = sanitizeRecords({ [id]: snapshot?.records?.[id] || {} })[id];
  const evidenceLevel = record?.evidenceLevel || 'unknown';
  return {
    problemId: id,
    status: ['attempted', 'solved'].includes(snapshot?.progress?.[id]) ? snapshot.progress[id] : 'unsolved',
    bookmarked: Boolean(snapshot?.bookmarks?.[id]),
    language: record?.lastLanguage || 'javascript',
    record: record && {
      attempts: record.attempts,
      passes: record.passes,
      hintsUsed: record.hintsUsed,
      // The shared storage contract intentionally exposes three assistance
      // levels. Keep richer UI counters local while sending the accepted cap.
      hintDepth: Math.min(3, record.hintDepth),
      solutionViewed: record.solutionViewed,
      evidenceLevel,
      lastVerdict: record.passes > 0 ? 'accepted' : 'not-run',
      reviewCount: record.reviewCount,
      explanation: record.explanation,
      confidence: record.confidence,
      lastAttemptAt: record.lastAttemptAt,
      solvedAt: record.solvedAt,
      nextReviewAt: record.nextReviewAt,
      lastDurationSeconds: record.lastDurationSeconds,
      reviewEase: record.reviewEase ?? null,
      reviewIntervalDays: record.reviewIntervalDays,
    },
  };
}

export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function accountIdForAuth(auth) {
  if (!auth || auth.loading || !auth.isAuthenticated || !auth.user) return '';
  return String(auth.user.id || auth.user.email || '').trim();
}

export function snapshotProblemIds(snapshot) {
  return new Set([
    ...Object.keys(snapshot.progress || {}),
    ...Object.keys(snapshot.bookmarks || {}),
    ...Object.keys(snapshot.records || {}),
  ]);
}

export function mergeActivity(left = {}, right = {}) {
  const merged = { ...left };
  Object.entries(right).forEach(([day, count]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    merged[day] = Math.max(boundedCounter(merged[day]), boundedCounter(count));
  });
  return merged;
}
