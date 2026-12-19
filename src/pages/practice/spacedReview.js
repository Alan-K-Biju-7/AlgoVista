// SM-2 style spaced review, driven by evidence the app records rather than
// a self-rating alone. Quality is 0–5 as in SM-2; ease is stored ×100 so it
// fits an integer column (250 = 2.5).

export const DEFAULT_EASE = 250;
export const MIN_EASE = 130;
export const MAX_EASE = 300;
export const MAX_INTERVAL_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Turn what happened into an SM-2 quality grade.
 *  5 solved alone, at or under the target time, and felt confident
 *  4 solved alone
 *  3 solved with a nudge (one hint), or alone but felt shaky
 *  2 solved only with deeper hints
 *  1 needed the solution, or failed after a real attempt
 *  0 not attempted at all (never produced by the app; kept for SM-2 parity)
 */
export function qualityFromEvidence({
  passed = false,
  hintDepth = 0,
  solutionViewed = false,
  durationSeconds = 0,
  targetSeconds = 0,
  confidence = null,
} = {}) {
  if (!passed || solutionViewed) return 1;
  if (hintDepth >= 2) return 2;
  if (hintDepth === 1) return 3;
  if (confidence === 'shaky') return 3;
  const fast = targetSeconds > 0 && durationSeconds > 0 && durationSeconds <= targetSeconds;
  if (fast && confidence !== 'developing') return 5;
  return 4;
}

export function clampEase(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_EASE;
  return Math.min(MAX_EASE, Math.max(MIN_EASE, n));
}

export function nextSchedule({ ease = DEFAULT_EASE, intervalDays = 0 } = {}, quality, now = new Date()) {
  const q = Math.max(0, Math.min(5, Math.round(Number(quality) || 0)));
  const currentEase = clampEase(ease);
  const currentInterval = Math.max(0, Math.round(Number(intervalDays) || 0));

  let nextEase = currentEase + Math.round(100 * (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  nextEase = clampEase(nextEase);

  let nextInterval;
  let lapsed = false;
  if (q < 3) {
    // A lapse: see it again tomorrow and rebuild the interval from there.
    nextInterval = 1;
    lapsed = currentInterval > 0;
  } else if (currentInterval === 0) {
    nextInterval = q === 3 ? 1 : 3;
  } else if (currentInterval < 6) {
    nextInterval = q === 3 ? Math.max(3, currentInterval + 1) : 6;
  } else {
    // A barely-passed review grows slowly; a strong one uses the full ease.
    const factor = q === 3 ? Math.max(1.2, (nextEase / 100) * 0.6) : nextEase / 100;
    nextInterval = Math.max(currentInterval + 1, Math.round(currentInterval * factor));
  }
  nextInterval = Math.min(MAX_INTERVAL_DAYS, nextInterval);

  return {
    ease: nextEase,
    intervalDays: nextInterval,
    nextReviewAt: new Date(now.getTime() + nextInterval * DAY_MS).toISOString(),
    quality: q,
    lapsed,
  };
}

// Target solve time from difficulty, used for the "fast" grade.
export function targetSecondsFor(difficulty) {
  if (difficulty === 'Easy') return 15 * 60;
  if (difficulty === 'Hard') return 45 * 60;
  return 25 * 60;
}

export function describeInterval(days) {
  if (days <= 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

/**
 * Order the review queue: most overdue relative to its interval first, so a
 * card with a 2-day interval that is 2 days late beats a 60-day card that is
 * 3 days late (the short one is closer to being forgotten).
 */
export function reviewPriority(record, now = Date.now()) {
  const due = record?.nextReviewAt ? Date.parse(record.nextReviewAt) : NaN;
  if (!Number.isFinite(due) || due > now) return -Infinity;
  const interval = Math.max(1, Number(record.reviewIntervalDays) || 1);
  const overdueDays = (now - due) / DAY_MS;
  return overdueDays / interval + (MAX_EASE - clampEase(record.reviewEase)) / 1000;
}
