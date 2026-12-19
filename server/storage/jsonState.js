'use strict';

// Validation and migration of the local JSON database file.
const { StorageCorruptionError } = require('./errors');
const { isDigest } = require('./secrets');

const JSON_SCHEMA_VERSION = 4;
const PROGRESS_STATUSES = new Set(['not-started', 'learning', 'confident', 'mastered']);
const PRACTICE_STATUSES = new Set(['unsolved', 'attempted', 'solved']);
const PRACTICE_EVIDENCE = new Set(['unknown', 'seen', 'guided', 'independent', 'durable', 'transfer']);
const PRACTICE_CONFIDENCE = new Set(['shaky', 'developing', 'confident']);
const PRACTICE_VERDICTS = new Set([
  'not-run',
  'accepted',
  'wrong-answer',
  'compile',
  'runtime',
  'timeout',
  'memory-limit',
  'unknown',
]);
const TUTOR_STAGES = new Set(['beginner', 'intermediate', 'advanced', 'unknown']);
const TUTOR_CONFIDENCE = new Set(['shaky', 'developing', 'confident', 'unknown']);
const TUTOR_MODES = new Set(['socratic', 'debug', 'dry-run', 'quiz', 'complexity', 'review']);
const EXPLANATION_DEPTHS = new Set(['concise', 'balanced', 'detailed']);
const FILE_MODE = 0o600;
const LOCK_STALE_MS = 30_000;
const LOCK_ATTEMPTS = 160;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function clone(value) {
  return value === null || value === undefined
    ? value
    : JSON.parse(JSON.stringify(value));
}

function isoDate(value, label) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new StorageCorruptionError(`The local database contains an invalid ${label}.`);
  }
  return date.toISOString();
}

function requiredStoredString(value, label, maximum = 2048) {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) {
    throw new StorageCorruptionError(`The local database contains an invalid ${label}.`);
  }
  return value.trim();
}

function normalizeStoredUser(user) {
  if (!user || typeof user !== 'object' || Array.isArray(user)) {
    throw new StorageCorruptionError('The local database contains an invalid user.');
  }
  const createdAt = isoDate(user.createdAt, 'user createdAt');
  return {
    id: requiredStoredString(user.id, 'user id', 128),
    name: requiredStoredString(user.name, 'user name', 160),
    email: requiredStoredString(user.email, 'user email', 320).toLowerCase(),
    passwordHash: requiredStoredString(user.passwordHash, 'password hash'),
    createdAt,
    updatedAt: isoDate(user.updatedAt || createdAt, 'user updatedAt'),
  };
}

function normalizeStoredSession(session) {
  if (!session || typeof session !== 'object' || Array.isArray(session)) return null;
  const tokenDigest = session.tokenDigest || session.tokenHash;
  const csrfDigest = session.csrfDigest || session.csrfHash;
  // Legacy sessions did not contain a CSRF digest. They are intentionally
  // invalidated during migration instead of weakening the new contract.
  if (!isDigest(tokenDigest) || !isDigest(csrfDigest)) return null;

  const createdAt = isoDate(session.createdAt, 'session createdAt');
  const expiresAt = isoDate(session.expiresAt, 'session expiresAt');
  if (new Date(expiresAt).getTime() <= new Date(createdAt).getTime()) return null;
  return {
    tokenDigest,
    csrfDigest,
    userId: requiredStoredString(session.userId, 'session user id', 128),
    createdAt,
    expiresAt,
    revokedAt: session.revokedAt ? isoDate(session.revokedAt, 'session revokedAt') : null,
  };
}

function normalizeStoredProgress(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new StorageCorruptionError('The local database contains invalid concept progress.');
  }
  const status = requiredStoredString(entry.status, 'progress status', 32);
  if (!PROGRESS_STATUSES.has(status)) {
    throw new StorageCorruptionError('The local database contains an invalid progress status.');
  }
  const confidence = Number(entry.confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 100) {
    throw new StorageCorruptionError('The local database contains invalid progress confidence.');
  }
  const updatedAt = isoDate(entry.updatedAt, 'progress updatedAt');
  return {
    userId: requiredStoredString(entry.userId, 'progress user id', 128),
    conceptId: requiredStoredString(entry.conceptId, 'concept id', 160),
    status,
    confidence: Math.round(confidence),
    notes: typeof entry.notes === 'string' ? entry.notes.slice(0, 1000) : '',
    createdAt: isoDate(entry.createdAt || updatedAt, 'progress createdAt'),
    updatedAt,
  };
}

function optionalIsoDate(value, label) {
  return value === null || value === undefined || value === '' ? null : isoDate(value, label);
}

function storedInteger(value, label, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new StorageCorruptionError(`The local database contains invalid ${label}.`);
  }
  return parsed;
}

function storedBoolean(value, label, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') {
    throw new StorageCorruptionError(`The local database contains invalid ${label}.`);
  }
  return value;
}

function storedPracticeExplanation(value) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new StorageCorruptionError('The local database contains an invalid practice explanation.');
  }
  const normalized = value.trim();
  if (normalized.length > 2_000 || CONTROL_CHARACTERS.test(normalized)) {
    throw new StorageCorruptionError('The local database contains an invalid practice explanation.');
  }
  return normalized;
}

function storedPracticeConfidence(value) {
  if (value === undefined || value === null || value === '') return null;
  const normalized = requiredStoredString(value, 'practice confidence', 32);
  if (!PRACTICE_CONFIDENCE.has(normalized)) {
    throw new StorageCorruptionError('The local database contains invalid practice confidence.');
  }
  return normalized;
}

function normalizeStoredPractice(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new StorageCorruptionError('The local database contains invalid practice progress.');
  }
  const status = requiredStoredString(entry.status, 'practice status', 32);
  const evidenceLevel = requiredStoredString(entry.evidenceLevel, 'practice evidence', 32);
  const lastVerdict = requiredStoredString(entry.lastVerdict, 'practice verdict', 32);
  if (!PRACTICE_STATUSES.has(status) || !PRACTICE_EVIDENCE.has(evidenceLevel) || !PRACTICE_VERDICTS.has(lastVerdict)) {
    throw new StorageCorruptionError('The local database contains unsupported practice progress values.');
  }
  const attempts = storedInteger(entry.attempts, 'practice attempts', 0, 1_000_000);
  const passes = storedInteger(entry.passes, 'practice passes', 0, attempts);
  const updatedAt = isoDate(entry.updatedAt, 'practice updatedAt');
  return {
    userId: requiredStoredString(entry.userId, 'practice user id', 128),
    problemId: requiredStoredString(entry.problemId, 'practice problem id', 160),
    language: requiredStoredString(entry.language, 'practice language', 48),
    status,
    attempts,
    passes,
    hintsUsed: storedInteger(entry.hintsUsed, 'practice hints used', 0, 1_000_000),
    hintDepth: storedInteger(entry.hintDepth, 'practice hint depth', 0, 3),
    solutionViewed: entry.solutionViewed === true,
    bookmarked: storedBoolean(entry.bookmarked, 'practice bookmark'),
    evidenceLevel,
    lastVerdict,
    reviewCount: storedInteger(entry.reviewCount ?? 0, 'practice review count', 0, 1_000_000),
    explanation: storedPracticeExplanation(entry.explanation),
    confidence: storedPracticeConfidence(entry.confidence),
    lastAttemptAt: optionalIsoDate(entry.lastAttemptAt, 'practice lastAttemptAt'),
    solvedAt: optionalIsoDate(entry.solvedAt, 'practice solvedAt'),
    nextReviewAt: optionalIsoDate(entry.nextReviewAt, 'practice nextReviewAt'),
    lastDurationSeconds: storedInteger(
      entry.lastDurationSeconds ?? 0,
      'practice last duration seconds',
      0,
      86_400
    ),
    reviewEase: entry.reviewEase == null
      ? null
      : storedInteger(entry.reviewEase, 'practice review ease', 130, 300),
    reviewIntervalDays: storedInteger(entry.reviewIntervalDays ?? 0, 'practice review interval', 0, 365),
    createdAt: isoDate(entry.createdAt || updatedAt, 'practice createdAt'),
    updatedAt,
  };
}

function normalizeStoredStringArray(value, label) {
  if (!Array.isArray(value) || value.length > 12) {
    throw new StorageCorruptionError(`The local database contains invalid ${label}.`);
  }
  return [...new Set(value.map((item) => requiredStoredString(item, label, 160)))];
}

function normalizeStoredTutorProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new StorageCorruptionError('The local database contains an invalid tutor profile.');
  }
  const stage = requiredStoredString(profile.stage, 'tutor stage', 32);
  const confidence = requiredStoredString(profile.confidence, 'tutor confidence', 32);
  const preferredMode = requiredStoredString(profile.preferredMode, 'preferred tutor mode', 32);
  const explanationDepth = requiredStoredString(profile.explanationDepth, 'explanation depth', 32);
  if (
    !TUTOR_STAGES.has(stage) ||
    !TUTOR_CONFIDENCE.has(confidence) ||
    !TUTOR_MODES.has(preferredMode) ||
    !EXPLANATION_DEPTHS.has(explanationDepth)
  ) {
    throw new StorageCorruptionError('The local database contains unsupported tutor profile values.');
  }
  const updatedAt = isoDate(profile.updatedAt, 'tutor profile updatedAt');
  if (
    typeof profile.preferredLanguage !== 'string' ||
    profile.preferredLanguage.length > 48 ||
    /[\u0000-\u001f\u007f]/.test(profile.preferredLanguage)
  ) {
    throw new StorageCorruptionError('The local database contains an invalid preferred language.');
  }
  return {
    userId: requiredStoredString(profile.userId, 'tutor profile user id', 128),
    stage,
    mastery: storedInteger(profile.mastery, 'tutor mastery', 0, 100),
    confidence,
    preferredLanguage: profile.preferredLanguage.trim(),
    preferredMode,
    explanationDepth,
    visualLearning: profile.visualLearning !== false,
    reducedMotion: profile.reducedMotion === true,
    strengths: normalizeStoredStringArray(profile.strengths, 'tutor strengths'),
    focusAreas: normalizeStoredStringArray(profile.focusAreas, 'tutor focus areas'),
    createdAt: isoDate(profile.createdAt || updatedAt, 'tutor profile createdAt'),
    updatedAt,
  };
}

function legacyProgressEntries(progress) {
  if (!progress || typeof progress !== 'object' || Array.isArray(progress)) return [];
  const entries = [];
  for (const [userId, concepts] of Object.entries(progress)) {
    if (!concepts || typeof concepts !== 'object' || Array.isArray(concepts)) continue;
    for (const [conceptId, value] of Object.entries(concepts)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      entries.push({ userId, conceptId, ...value });
    }
  }
  return entries;
}

function normalizeJsonState(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new StorageCorruptionError('The local database root must be an object.');
  }
  const schemaVersion = input.schemaVersion === undefined ? 0 : Number(input.schemaVersion);
  if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 0) {
    throw new StorageCorruptionError('The local database schema version is invalid.');
  }
  if (schemaVersion > JSON_SCHEMA_VERSION) {
    throw new StorageCorruptionError('The local database was written by a newer server version.');
  }

  const users = (Array.isArray(input.users) ? input.users : []).map(normalizeStoredUser);
  const userIds = new Set();
  const emails = new Set();
  for (const user of users) {
    if (userIds.has(user.id) || emails.has(user.email)) {
      throw new StorageCorruptionError('The local database contains duplicate users.');
    }
    userIds.add(user.id);
    emails.add(user.email);
  }

  const sessions = [];
  const sessionDigests = new Set();
  for (const candidate of Array.isArray(input.sessions) ? input.sessions : []) {
    const session = normalizeStoredSession(candidate);
    if (!session || !userIds.has(session.userId)) continue;
    if (sessionDigests.has(session.tokenDigest)) {
      throw new StorageCorruptionError('The local database contains duplicate sessions.');
    }
    sessionDigests.add(session.tokenDigest);
    sessions.push(session);
  }

  const rawProgress = Array.isArray(input.conceptProgress)
    ? input.conceptProgress
    : legacyProgressEntries(input.progress);
  const conceptProgress = [];
  const progressKeys = new Set();
  for (const candidate of rawProgress) {
    const entry = normalizeStoredProgress(candidate);
    if (!userIds.has(entry.userId)) continue;
    const key = `${entry.userId}\u0000${entry.conceptId}`;
    if (progressKeys.has(key)) {
      throw new StorageCorruptionError('The local database contains duplicate concept progress.');
    }
    progressKeys.add(key);
    conceptProgress.push(entry);
  }

  const practiceProgress = [];
  const practiceKeys = new Set();
  for (const candidate of Array.isArray(input.practiceProgress) ? input.practiceProgress : []) {
    const entry = normalizeStoredPractice(candidate);
    if (!userIds.has(entry.userId)) continue;
    const key = `${entry.userId}\u0000${entry.problemId}\u0000${entry.language}`;
    if (practiceKeys.has(key)) {
      throw new StorageCorruptionError('The local database contains duplicate practice progress.');
    }
    practiceKeys.add(key);
    practiceProgress.push(entry);
  }

  const tutorProfiles = [];
  const tutorUserIds = new Set();
  for (const candidate of Array.isArray(input.tutorProfiles) ? input.tutorProfiles : []) {
    const profile = normalizeStoredTutorProfile(candidate);
    if (!userIds.has(profile.userId)) continue;
    if (tutorUserIds.has(profile.userId)) {
      throw new StorageCorruptionError('The local database contains duplicate tutor profiles.');
    }
    tutorUserIds.add(profile.userId);
    tutorProfiles.push(profile);
  }

  return {
    schemaVersion: JSON_SCHEMA_VERSION,
    users: users.sort((left, right) => left.id.localeCompare(right.id)),
    sessions: sessions.sort((left, right) => left.tokenDigest.localeCompare(right.tokenDigest)),
    conceptProgress: conceptProgress.sort((left, right) => (
      left.userId.localeCompare(right.userId) || left.conceptId.localeCompare(right.conceptId)
    )),
    practiceProgress: practiceProgress.sort((left, right) => (
      left.userId.localeCompare(right.userId) ||
      left.problemId.localeCompare(right.problemId) ||
      left.language.localeCompare(right.language)
    )),
    tutorProfiles: tutorProfiles.sort((left, right) => left.userId.localeCompare(right.userId)),
    coachingEvents: Array.isArray(input.coachingEvents) ? clone(input.coachingEvents) : [],
  };
}

function emptyJsonState() {
  return normalizeJsonState({
    schemaVersion: JSON_SCHEMA_VERSION,
    users: [],
    sessions: [],
    conceptProgress: [],
    practiceProgress: [],
    tutorProfiles: [],
    coachingEvents: [],
  });
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

module.exports = {
  JSON_SCHEMA_VERSION,
  PROGRESS_STATUSES,
  PRACTICE_STATUSES,
  PRACTICE_EVIDENCE,
  PRACTICE_CONFIDENCE,
  PRACTICE_VERDICTS,
  TUTOR_STAGES,
  TUTOR_CONFIDENCE,
  TUTOR_MODES,
  EXPLANATION_DEPTHS,
  FILE_MODE,
  LOCK_STALE_MS,
  LOCK_ATTEMPTS,
  CONTROL_CHARACTERS,
  clone,
  isoDate,
  requiredStoredString,
  normalizeStoredUser,
  normalizeStoredSession,
  normalizeStoredProgress,
  optionalIsoDate,
  storedInteger,
  storedBoolean,
  storedPracticeExplanation,
  storedPracticeConfidence,
  normalizeStoredPractice,
  normalizeStoredStringArray,
  normalizeStoredTutorProfile,
  legacyProgressEntries,
  normalizeJsonState,
  emptyJsonState,
  delay,
};
