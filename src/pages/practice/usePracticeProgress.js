import { useEffect, useRef, useState } from 'react';
import { DEFAULT_EASE, MAX_INTERVAL_DAYS, clampEase, nextSchedule, qualityFromEvidence, targetSecondsFor } from './spacedReview';
import { useOptionalAuth } from '../../context/AuthContext';
import { PROGRESS_STORAGE_KEY, BOOKMARKS_STORAGE_KEY, PRACTICE_RECORDS_STORAGE_KEY, PRACTICE_ACTIVITY_STORAGE_KEY, REVIEW_INTERVAL_DAYS, SYNC_DELAY_MS, MAX_SYNC_BATCH, persistScopedObject, clearGuestSnapshot, sanitizeStatusMap, sanitizeBooleanMap, sanitizeRecords, readSnapshot, normalizeAccountPracticeProgress, mergePracticeSnapshots, createPracticeSyncPayload, dateKey, accountIdForAuth, snapshotProblemIds, mergeActivity } from './practiceRecords';

// Storage keys and record helpers live in ./practiceRecords; re-exported here
// so existing imports keep working.
export {
  BOOKMARKS_STORAGE_KEY,
  PRACTICE_ACTIVITY_STORAGE_KEY,
  PRACTICE_RECORDS_STORAGE_KEY,
  PROGRESS_STORAGE_KEY,
  createPracticeSyncPayload,
  mergePracticeSnapshots,
  normalizeAccountPracticeProgress,
} from './practiceRecords';

export function usePracticeProgress() {
  const auth = useOptionalAuth();
  const initialAccountId = accountIdForAuth(auth);
  const initialSnapshotRef = useRef(null);
  if (!initialSnapshotRef.current) initialSnapshotRef.current = readSnapshot(initialAccountId);

  const [progress, setProgress] = useState(initialSnapshotRef.current.progress);
  const [bookmarks, setBookmarks] = useState(initialSnapshotRef.current.bookmarks);
  const [records, setRecords] = useState(initialSnapshotRef.current.records);
  const [activity, setActivity] = useState(initialSnapshotRef.current.activity);
  const progressRef = useRef(progress);
  const bookmarksRef = useRef(bookmarks);
  const recordsRef = useRef(records);
  const activityRef = useRef(activity);
  const authRef = useRef(auth);
  const accountScopeRef = useRef(initialAccountId);
  const hydratedAccountRef = useRef(initialAccountId ? '' : null);
  const hydrationAttemptedRef = useRef('');
  const hydrationInFlightRef = useRef('');
  const hydrateAccountRef = useRef(null);
  const pendingSyncRef = useRef(new Map());
  const syncTimerRef = useRef(null);
  const syncInFlightRef = useRef(false);
  const flushSyncRef = useRef(null);
  const queueProblemSyncRef = useRef(null);
  const mountedRef = useRef(true);
  authRef.current = auth;

  const currentSnapshot = () => ({
    progress: progressRef.current,
    bookmarks: bookmarksRef.current,
    records: recordsRef.current,
    activity: activityRef.current,
  });

  const applySnapshot = (snapshot) => {
    const next = {
      progress: sanitizeStatusMap(snapshot.progress),
      bookmarks: sanitizeBooleanMap(snapshot.bookmarks),
      records: sanitizeRecords(snapshot.records),
      activity: snapshot.activity && typeof snapshot.activity === 'object' ? snapshot.activity : {},
    };
    progressRef.current = next.progress;
    bookmarksRef.current = next.bookmarks;
    recordsRef.current = next.records;
    activityRef.current = next.activity;
    setProgress(next.progress);
    setBookmarks(next.bookmarks);
    setRecords(next.records);
    setActivity(next.activity);
    return next;
  };

  const scheduleSync = (delay = SYNC_DELAY_MS) => {
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => flushSyncRef.current?.(), delay);
  };

  flushSyncRef.current = async () => {
    const currentAuth = authRef.current;
    const accountId = accountIdForAuth(currentAuth);
    if (
      !accountId
      || hydratedAccountRef.current !== accountId
      || syncInFlightRef.current
      || typeof currentAuth.updatePracticeProgress !== 'function'
    ) return;

    const batch = Array.from(pendingSyncRef.current.entries())
      .filter(([, queued]) => queued.accountId === accountId)
      .slice(0, MAX_SYNC_BATCH);
    if (!batch.length) return;
    syncInFlightRef.current = true;
    const results = await Promise.allSettled(
      batch.map(([, queued]) => currentAuth.updatePracticeProgress(queued.payload))
    );
    let successCount = 0;
    results.forEach((result, index) => {
      if (result.status !== 'fulfilled') return;
      successCount += 1;
      const [problemId, queued] = batch[index];
      if (pendingSyncRef.current.get(problemId) === queued) pendingSyncRef.current.delete(problemId);
    });
    syncInFlightRef.current = false;
    if (successCount > 0 && pendingSyncRef.current.size > 0) scheduleSync();
  };

  queueProblemSyncRef.current = (problemId, snapshot = currentSnapshot()) => {
    const accountId = accountIdForAuth(authRef.current);
    if (!accountId || !problemId) return;
    pendingSyncRef.current.set(problemId, {
      accountId,
      payload: createPracticeSyncPayload(problemId, snapshot),
    });
    if (hydratedAccountRef.current === accountId) scheduleSync();
  };

  useEffect(() => {
    persistScopedObject(PROGRESS_STORAGE_KEY, progress, accountScopeRef.current);
  }, [progress]);

  useEffect(() => {
    persistScopedObject(BOOKMARKS_STORAGE_KEY, bookmarks, accountScopeRef.current);
  }, [bookmarks]);

  useEffect(() => {
    persistScopedObject(PRACTICE_RECORDS_STORAGE_KEY, records, accountScopeRef.current);
  }, [records]);

  useEffect(() => {
    persistScopedObject(PRACTICE_ACTIVITY_STORAGE_KEY, activity, accountScopeRef.current);
  }, [activity]);

  hydrateAccountRef.current = async (accountId) => {
    const currentAuth = authRef.current;
    if (
      !accountId
      || accountIdForAuth(currentAuth) !== accountId
      || typeof currentAuth.refreshPracticeProgress !== 'function'
      || hydrationInFlightRef.current === accountId
    ) return;

    const previousScope = accountScopeRef.current;
    if (previousScope && previousScope !== accountId) pendingSyncRef.current.clear();
    accountScopeRef.current = accountId;
    const accountCache = readSnapshot(accountId);
    const guestCache = readSnapshot();
    const liveSameAccount = previousScope === accountId ? currentSnapshot() : accountCache;
    const preliminary = mergePracticeSnapshots(liveSameAccount, guestCache);
    preliminary.activity = mergeActivity(liveSameAccount.activity, guestCache.activity);
    applySnapshot(preliminary);
    hydrationInFlightRef.current = accountId;
    hydrationAttemptedRef.current = accountId;

    try {
      const serverValue = await currentAuth.refreshPracticeProgress();
      if (!mountedRef.current || accountIdForAuth(authRef.current) !== accountId) return;
      const serverSnapshot = normalizeAccountPracticeProgress(serverValue);
      const merged = mergePracticeSnapshots(currentSnapshot(), serverSnapshot);
      merged.activity = activityRef.current;
      applySnapshot(merged);
      hydratedAccountRef.current = accountId;

      persistScopedObject(PROGRESS_STORAGE_KEY, merged.progress, accountId);
      persistScopedObject(BOOKMARKS_STORAGE_KEY, merged.bookmarks, accountId);
      persistScopedObject(PRACTICE_RECORDS_STORAGE_KEY, merged.records, accountId);
      persistScopedObject(PRACTICE_ACTIVITY_STORAGE_KEY, merged.activity, accountId);
      clearGuestSnapshot();

      const serverIds = snapshotProblemIds(serverSnapshot);
      snapshotProblemIds(merged).forEach((problemId) => {
        const mergedPayload = createPracticeSyncPayload(problemId, merged);
        const serverPayload = createPracticeSyncPayload(problemId, serverSnapshot);
        if (!serverIds.has(problemId) || JSON.stringify(mergedPayload) !== JSON.stringify(serverPayload)) {
          queueProblemSyncRef.current?.(problemId, merged);
        }
      });
      flushSyncRef.current?.();
    } catch {
      // Local/account-scoped progress remains usable. A later online event or
      // practice action retries only after the server snapshot can be merged.
    } finally {
      if (hydrationInFlightRef.current === accountId) hydrationInFlightRef.current = '';
    }
  };

  const accountId = accountIdForAuth(auth);
  useEffect(() => {
    if (auth?.loading) return;
    if (!accountId) {
      pendingSyncRef.current.clear();
      hydratedAccountRef.current = null;
      hydrationAttemptedRef.current = '';
      if (accountScopeRef.current) {
        accountScopeRef.current = '';
        applySnapshot(readSnapshot());
      }
      return;
    }
    if (hydratedAccountRef.current !== accountId && hydrationAttemptedRef.current !== accountId) {
      hydrateAccountRef.current?.(accountId);
    }
  }, [accountId, auth?.loading]);

  useEffect(() => {
    const handleOnline = () => {
      const onlineAccountId = accountIdForAuth(authRef.current);
      if (!onlineAccountId) return;
      if (hydratedAccountRef.current !== onlineAccountId) {
        hydrationAttemptedRef.current = '';
        hydrateAccountRef.current?.(onlineAccountId);
      } else {
        flushSyncRef.current?.();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  const commitProblem = (problemId, updates = {}) => {
    if (updates.status) {
      progressRef.current = { ...progressRef.current, [problemId]: updates.status };
      setProgress(progressRef.current);
    }
    if (Object.prototype.hasOwnProperty.call(updates, 'bookmarked')) {
      const nextBookmarks = { ...bookmarksRef.current };
      if (updates.bookmarked) nextBookmarks[problemId] = true;
      else delete nextBookmarks[problemId];
      bookmarksRef.current = nextBookmarks;
      setBookmarks(nextBookmarks);
    }
    if (updates.record) {
      recordsRef.current = {
        ...recordsRef.current,
        [problemId]: sanitizeRecords({ [problemId]: updates.record })[problemId],
      };
      setRecords(recordsRef.current);
    }
    queueProblemSyncRef.current?.(problemId);
  };

  const markSolved = (problemId, metadata = {}) => {
    const current = recordsRef.current[problemId] || {};
    const now = new Date();
    const durationSeconds = Math.max(0, Number(metadata.durationSeconds) || 0);
    // Help used in this sitting decides the grade; the record keeps the
    // all-time maximum for the evidence label.
    // Review mode hides hints and the solution, so an older record of help
    // does not count against a review when the caller gives no session data.
    const isReview = metadata.mode === 'review';
    const sessionHint = metadata.sessionHintDepth ?? (isReview ? 0 : current.hintDepth || 0);
    const sessionSolution = metadata.sessionSolutionViewed ?? (isReview ? false : Boolean(current.solutionViewed));
    const quality = qualityFromEvidence({
      passed: true,
      hintDepth: sessionHint,
      solutionViewed: sessionSolution,
      durationSeconds,
      targetSeconds: targetSecondsFor(metadata.difficulty),
      confidence: current.confidence,
    });
    const schedule = nextSchedule(
      { ease: current.reviewEase ?? DEFAULT_EASE, intervalDays: current.reviewIntervalDays || 0 },
      quality,
      now,
    );
    const assisted = sessionHint > 0 || sessionSolution;
    commitProblem(problemId, {
      status: 'solved',
      record: {
        attempts: Math.max(current.attempts || 0, (current.passes || 0) + 1),
        passes: (current.passes || 0) + 1,
        hintsUsed: current.hintsUsed || 0,
        lastAttemptAt: now.toISOString(),
        solvedAt: current.solvedAt || now.toISOString(),
        nextReviewAt: schedule.nextReviewAt,
        reviewEase: schedule.ease,
        reviewIntervalDays: schedule.intervalDays,
        confidence: current.confidence || null,
        hintDepth: current.hintDepth || 0,
        solutionViewed: Boolean(current.solutionViewed),
        // Solved in a timed mock interview with no help: the strongest signal.
        evidenceLevel: metadata.mode === 'interview' && !assisted
          ? 'transfer'
          : metadata.mode === 'review' && !assisted
          ? 'durable'
          : assisted
            ? 'guided'
            : current.evidenceLevel === 'durable' || current.evidenceLevel === 'transfer'
              ? current.evidenceLevel
              : 'independent',
        reviewCount: (current.reviewCount || 0) + (metadata.mode === 'review' ? 1 : 0),
        explanation: current.explanation || '',
        lastDurationSeconds: durationSeconds || current.lastDurationSeconds || 0,
        lastLanguage: metadata.language || current.lastLanguage || 'javascript',
      },
    });
    return schedule;
  };

  const markAttempted = (problemId, metadata = {}) => {
    const status = progressRef.current[problemId] === 'solved' ? 'solved' : 'attempted';
    if (metadata.reviewLapse) {
      // A failed review submission: forgotten, so see it again tomorrow.
      const current = recordsRef.current[problemId] || {};
      if (!current.nextReviewAt) return;
      const schedule = nextSchedule(
        { ease: current.reviewEase ?? DEFAULT_EASE, intervalDays: current.reviewIntervalDays || 0 },
        1,
      );
      commitProblem(problemId, {
        status,
        record: { ...current, nextReviewAt: schedule.nextReviewAt, reviewEase: schedule.ease, reviewIntervalDays: schedule.intervalDays },
      });
      return;
    }
    if (metadata.track === false) {
      commitProblem(problemId, { status });
      return;
    }
    const now = new Date();
    const current = recordsRef.current[problemId] || {};
    const alreadyPracticedToday = current.lastAttemptAt && dateKey(new Date(current.lastAttemptAt)) === dateKey(now);
    commitProblem(problemId, {
      status,
      record: {
        ...current,
        attempts: (current.attempts || 0) + 1,
        passes: current.passes || 0,
        hintsUsed: current.hintsUsed || 0,
        hintDepth: current.hintDepth || 0,
        solutionViewed: Boolean(current.solutionViewed),
        evidenceLevel: current.evidenceLevel || 'seen',
        reviewCount: current.reviewCount || 0,
        explanation: current.explanation || '',
        lastAttemptAt: now.toISOString(),
        solvedAt: current.solvedAt || null,
        nextReviewAt: current.nextReviewAt || null,
        confidence: current.confidence || null,
        lastDurationSeconds: Math.max(0, Number(metadata.durationSeconds) || current.lastDurationSeconds || 0),
        lastLanguage: metadata.language || current.lastLanguage || 'javascript',
      },
    });
    if (!alreadyPracticedToday) {
      const today = dateKey(now);
      activityRef.current = { ...activityRef.current, [today]: (Number(activityRef.current[today]) || 0) + 1 };
      setActivity(activityRef.current);
    }
  };

  const recordHintViewed = (problemId, depth = 1) => {
    const current = recordsRef.current[problemId] || {};
    commitProblem(problemId, {
      record: {
        ...current,
        attempts: current.attempts || 0,
        passes: current.passes || 0,
        hintsUsed: (current.hintsUsed || 0) + 1,
        hintDepth: Math.max(current.hintDepth || 0, Number(depth) || 1),
        solutionViewed: Boolean(current.solutionViewed),
        evidenceLevel: current.evidenceLevel || 'seen',
        reviewCount: current.reviewCount || 0,
        explanation: current.explanation || '',
        lastLanguage: current.lastLanguage || 'javascript',
      },
    });
  };

  const recordSolutionViewed = (problemId) => {
    const current = recordsRef.current[problemId] || {};
    commitProblem(problemId, {
      record: {
        ...current,
        attempts: current.attempts || 0,
        passes: current.passes || 0,
        hintsUsed: current.hintsUsed || 0,
        hintDepth: current.hintDepth || 0,
        solutionViewed: true,
        evidenceLevel: current.evidenceLevel || 'seen',
        reviewCount: current.reviewCount || 0,
        explanation: current.explanation || '',
        lastLanguage: current.lastLanguage || 'javascript',
      },
    });
  };

  const recordReflection = (problemId, reflection) => {
    const confidence = typeof reflection === 'string' ? reflection : reflection?.confidence;
    const explanation = typeof reflection === 'object' ? String(reflection?.explanation || '').trim() : '';
    const normalized = REVIEW_INTERVAL_DAYS[confidence] ? confidence : 'developing';
    const current = recordsRef.current[problemId] || {};
    // Self-rating adjusts the evidence-based interval rather than replacing it:
    // "shaky" pulls the review closer, "confident" pushes it a little out.
    const baseDays = current.reviewIntervalDays || REVIEW_INTERVAL_DAYS[normalized];
    const intervalDays = normalized === 'shaky'
      ? Math.max(1, Math.round(baseDays / 2))
      : normalized === 'confident'
        ? Math.min(MAX_INTERVAL_DAYS, Math.round(baseDays * 1.15) || 1)
        : baseDays;
    const nextReviewAt = new Date(Date.now() + intervalDays * 24 * 60 * 60 * 1000).toISOString();
    commitProblem(problemId, {
      record: {
        ...current,
        attempts: current.attempts || 0,
        passes: current.passes || 0,
        hintsUsed: current.hintsUsed || 0,
        lastLanguage: current.lastLanguage || 'javascript',
        confidence: normalized,
        explanation,
        nextReviewAt,
        reviewIntervalDays: intervalDays,
        reviewEase: normalized === 'shaky'
          ? clampEase((current.reviewEase ?? DEFAULT_EASE) - 15)
          : current.reviewEase ?? null,
      },
    });
    return nextReviewAt;
  };

  const getStatus = (problemId) => progress[problemId] || 'unsolved';

  const getStats = (problemIds) => ({
    solved: problemIds.filter((id) => progress[id] === 'solved').length,
    attempted: problemIds.filter((id) => progress[id] === 'attempted').length,
    total: problemIds.length,
  });

  const toggleBookmark = (problemId) => {
    commitProblem(problemId, { bookmarked: !bookmarksRef.current[problemId] });
  };

  const isBookmarked = (problemId) => Boolean(bookmarks[problemId]);
  const getRecord = (problemId) => records[problemId] || {
    attempts: 0,
    passes: 0,
    hintsUsed: 0,
    hintDepth: 0,
    solutionViewed: false,
    evidenceLevel: null,
    reviewCount: 0,
    explanation: '',
    confidence: null,
    nextReviewAt: null,
    reviewEase: null,
    reviewIntervalDays: 0,
  };
  const isDueForReview = (problemId, now = Date.now()) => {
    const reviewAt = records[problemId]?.nextReviewAt;
    return Boolean(reviewAt && new Date(reviewAt).getTime() <= now);
  };

  const exportSnapshot = () => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
    bookmarks,
    records,
    activity,
  });

  const importSnapshot = (snapshot) => {
    const parsed = typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot;
    const nextProgress = sanitizeStatusMap(parsed?.progress);
    const nextBookmarks = sanitizeBooleanMap(parsed?.bookmarks);
    const nextRecords = sanitizeRecords(parsed?.records);
    const nextActivity = parsed?.activity && typeof parsed.activity === 'object' ? parsed.activity : {};
    const previousIds = snapshotProblemIds(currentSnapshot());
    applySnapshot({ progress: nextProgress, bookmarks: nextBookmarks, records: nextRecords, activity: nextActivity });
    new Set([...previousIds, ...snapshotProblemIds(currentSnapshot())]).forEach((problemId) => {
      queueProblemSyncRef.current?.(problemId);
    });
    return { progress: nextProgress, bookmarks: nextBookmarks, records: nextRecords, activity: nextActivity };
  };

  const resetPracticeData = () => {
    const previousIds = snapshotProblemIds(currentSnapshot());
    applySnapshot({ progress: {}, bookmarks: {}, records: {}, activity: {} });
    previousIds.forEach((problemId) => queueProblemSyncRef.current?.(problemId));
  };

  return {
    markSolved,
    markAttempted,
    getStatus,
    getStats,
    toggleBookmark,
    isBookmarked,
    getRecord,
    isDueForReview,
    recordHintViewed,
    recordSolutionViewed,
    recordReflection,
    records,
    activity,
    exportSnapshot,
    importSnapshot,
    resetPracticeData,
  };
}
