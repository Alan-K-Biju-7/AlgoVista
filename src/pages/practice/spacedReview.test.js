import { describe, expect, test } from 'vitest';
import {
  DEFAULT_EASE,
  MAX_INTERVAL_DAYS,
  MIN_EASE,
  describeInterval,
  nextSchedule,
  qualityFromEvidence,
  reviewPriority,
} from './spacedReview';

const NOW = new Date('2026-06-01T00:00:00Z');
const DAY = 86_400_000;

describe('quality from evidence', () => {
  test.each([
    [{ passed: false }, 1],
    [{ passed: true, solutionViewed: true }, 1],
    [{ passed: true, hintDepth: 3 }, 2],
    [{ passed: true, hintDepth: 1 }, 3],
    [{ passed: true, confidence: 'shaky' }, 3],
    [{ passed: true }, 4],
    [{ passed: true, durationSeconds: 600, targetSeconds: 900 }, 5],
    [{ passed: true, durationSeconds: 600, targetSeconds: 900, confidence: 'developing' }, 4],
    [{ passed: true, durationSeconds: 1200, targetSeconds: 900 }, 4],
  ])('%j → %i', (evidence, quality) => {
    expect(qualityFromEvidence(evidence)).toBe(quality);
  });
});

describe('SM-2 schedule', () => {
  test('a clean first solve comes back in 3 days, then 6, then grows by the ease', () => {
    let state = { ease: DEFAULT_EASE, intervalDays: 0 };
    const intervals = [];
    for (let i = 0; i < 5; i += 1) {
      state = nextSchedule(state, 4, NOW);
      intervals.push(state.intervalDays);
    }
    expect(intervals.slice(0, 2)).toEqual([3, 6]);
    expect(intervals[2]).toBe(15);
    expect(intervals[3]).toBeGreaterThan(intervals[2]);
    expect(state.ease).toBe(DEFAULT_EASE);
  });

  test('perfect answers raise ease; weak ones lower it, never below the floor', () => {
    expect(nextSchedule({ ease: 250, intervalDays: 6 }, 5, NOW).ease).toBe(260);
    expect(nextSchedule({ ease: 250, intervalDays: 6 }, 3, NOW).ease).toBe(236);
    let ease = 250;
    for (let i = 0; i < 20; i += 1) ease = nextSchedule({ ease, intervalDays: 10 }, 1, NOW).ease;
    expect(ease).toBe(MIN_EASE);
  });

  test('a lapse sends it back to tomorrow and is flagged', () => {
    const lapse = nextSchedule({ ease: 260, intervalDays: 40 }, 1, NOW);
    expect(lapse).toMatchObject({ intervalDays: 1, lapsed: true });
    expect(Date.parse(lapse.nextReviewAt) - NOW.getTime()).toBe(DAY);
  });

  test('a barely-passed review grows slower than a solid one', () => {
    const weak = nextSchedule({ ease: 250, intervalDays: 10 }, 3, NOW);
    const solid = nextSchedule({ ease: 250, intervalDays: 10 }, 4, NOW);
    expect(weak.intervalDays).toBeGreaterThan(10);
    expect(weak.intervalDays).toBeLessThan(solid.intervalDays);
  });

  test('intervals are capped and bad input is tolerated', () => {
    expect(nextSchedule({ ease: 300, intervalDays: 170 }, 5, NOW).intervalDays).toBe(MAX_INTERVAL_DAYS);
    expect(nextSchedule({ ease: 'x', intervalDays: -4 }, 'nope', NOW)).toMatchObject({ intervalDays: 1, quality: 0 });
  });
});

describe('review priority', () => {
  test('not-yet-due cards are never prioritised', () => {
    expect(reviewPriority({ nextReviewAt: new Date(NOW.getTime() + DAY).toISOString() }, NOW.getTime())).toBe(-Infinity);
    expect(reviewPriority({}, NOW.getTime())).toBe(-Infinity);
  });

  test('a short-interval card that is late beats a long-interval card that is a bit more late', () => {
    const short = { nextReviewAt: new Date(NOW.getTime() - 2 * DAY).toISOString(), reviewIntervalDays: 2, reviewEase: 250 };
    const long = { nextReviewAt: new Date(NOW.getTime() - 3 * DAY).toISOString(), reviewIntervalDays: 60, reviewEase: 250 };
    expect(reviewPriority(short, NOW.getTime())).toBeGreaterThan(reviewPriority(long, NOW.getTime()));
  });
});

test('intervals read naturally', () => {
  expect(describeInterval(1)).toBe('tomorrow');
  expect(describeInterval(6)).toBe('in 6 days');
  expect(describeInterval(21)).toBe('in 3 weeks');
  expect(describeInterval(90)).toBe('in 3 months');
});
