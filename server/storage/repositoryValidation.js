'use strict';

// Input validation and public shapes for the storage repository.
const { StorageValidationError } = require('./errors');

const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const PROGRESS_STATUSES = new Set(['not-started', 'learning', 'confident', 'mastered']);
const PRACTICE_STATUSES = new Set(['unsolved', 'attempted', 'solved']);
const PRACTICE_EVIDENCE = new Set(['unknown', 'seen', 'guided', 'independent', 'durable', 'transfer']);
const PRACTICE_CONFIDENCE = new Set(['shaky', 'developing', 'confident']);
const PRACTICE_VERDICTS = new Set([
  'not-run', 'accepted', 'wrong-answer', 'compile', 'runtime', 'timeout', 'memory-limit', 'unknown',
]);
const TUTOR_STAGES = new Set(['beginner', 'intermediate', 'advanced', 'unknown']);
const TUTOR_CONFIDENCE = new Set(['shaky', 'developing', 'confident', 'unknown']);
const TUTOR_MODES = new Set(['socratic', 'debug', 'dry-run', 'quiz', 'complexity', 'review']);
const EXPLANATION_DEPTHS = new Set(['concise', 'balanced', 'detailed']);
const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function requiredText(value, field, maximum, minimum = 1) {
  if (typeof value !== 'string') {
    throw new StorageValidationError(`${field} must be a string.`, `invalid_${field}`);
  }
  const normalized = value.trim();
  if (
    normalized.length < minimum ||
    normalized.length > maximum ||
    CONTROL_CHARACTERS.test(normalized) ||
    (field.endsWith('Id') && RESERVED_KEYS.has(normalized.toLowerCase()))
  ) {
    throw new StorageValidationError(`${field} is not valid.`, `invalid_${field}`);
  }
  return normalized;
}

function integerInRange(value, field, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new StorageValidationError(`${field} is not valid.`, `invalid_${field}`);
  }
  return parsed;
}

function enumInSet(value, field, allowed) {
  const normalized = requiredText(value, field, 48);
  if (!allowed.has(normalized)) {
    throw new StorageValidationError(`${field} is not valid.`, `invalid_${field}`);
  }
  return normalized;
}

function optionalIsoDate(value, field) {
  return value === null || value === undefined || value === ''
    ? null
    : toDate(value, field).toISOString();
}

function optionalText(value, field, maximum) {
  if (value === null || value === undefined || value === '') return '';
  return requiredText(value, field, maximum);
}

function optionalPracticeConfidence(value) {
  if (value === null || value === undefined || value === '') return null;
  return enumInSet(value, 'practiceConfidence', PRACTICE_CONFIDENCE);
}

function practiceExplanation(value) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') {
    throw new StorageValidationError('explanation must be a string.', 'invalid_explanation');
  }
  const normalized = value.trim();
  if (normalized.length > 2_000 || CONTROL_CHARACTERS.test(normalized)) {
    throw new StorageValidationError('explanation is not valid.', 'invalid_explanation');
  }
  return normalized;
}

function stringList(value, field) {
  if (!Array.isArray(value) || value.length > 12) {
    throw new StorageValidationError(`${field} is not valid.`, `invalid_${field}`);
  }
  return [...new Set(value.map((item) => requiredText(item, field, 160)))];
}

function own(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function normalizeEmail(value) {
  const email = requiredText(value, 'email', 320).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new StorageValidationError('email is not valid.', 'invalid_email');
  }
  return email;
}

function normalizePasswordHash(value) {
  const passwordHash = requiredText(value, 'passwordHash', 2048, 20);
  const isArgon2id = /^\$argon2id\$v=\d+\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/.test(passwordHash);
  const isPbkdf2 = /^\d+:[a-f0-9]{16,}:[a-f0-9]{32,}$/i.test(passwordHash);
  const isScrypt = /^scrypt\$\d+\$\d+\$\d+\$\d+\$[a-f0-9]{16,}\$[a-f0-9]{32,}$/i.test(passwordHash);
  if (!isArgon2id && !isPbkdf2 && !isScrypt) {
    throw new StorageValidationError('passwordHash must be an encoded password hash.', 'invalid_passwordHash');
  }
  return passwordHash;
}

function toDate(value, field = 'date') {
  const date = value === undefined ? new Date() : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new StorageValidationError(`${field} is not valid.`, `invalid_${field}`);
  }
  return date;
}

function publicSession(session) {
  if (!session) return null;
  return {
    userId: session.userId,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
  };
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function passwordCredential(user) {
  if (!user) return null;
  return {
    id: user.id,
    passwordHash: user.passwordHash,
  };
}

function publicProgress(entry) {
  if (!entry) return null;
  return {
    status: entry.status,
    confidence: entry.confidence,
    notes: entry.notes,
    updatedAt: entry.updatedAt,
  };
}

function publicPractice(entry) {
  if (!entry) return null;
  return {
    status: entry.status,
    attempts: entry.attempts,
    passes: entry.passes,
    hintsUsed: entry.hintsUsed,
    hintDepth: entry.hintDepth,
    solutionViewed: entry.solutionViewed,
    bookmarked: entry.bookmarked,
    evidenceLevel: entry.evidenceLevel,
    lastVerdict: entry.lastVerdict,
    reviewCount: entry.reviewCount,
    explanation: entry.explanation,
    confidence: entry.confidence,
    lastAttemptAt: entry.lastAttemptAt,
    solvedAt: entry.solvedAt,
    nextReviewAt: entry.nextReviewAt,
    lastDurationSeconds: entry.lastDurationSeconds,
    reviewEase: entry.reviewEase ?? null,
    reviewIntervalDays: entry.reviewIntervalDays ?? 0,
    updatedAt: entry.updatedAt,
  };
}

function publicTutorProfile(profile) {
  if (!profile) return null;
  return {
    stage: profile.stage,
    mastery: profile.mastery,
    confidence: profile.confidence,
    preferredLanguage: profile.preferredLanguage,
    preferredMode: profile.preferredMode,
    explanationDepth: profile.explanationDepth,
    visualLearning: profile.visualLearning,
    reducedMotion: profile.reducedMotion,
    strengths: [...profile.strengths],
    focusAreas: [...profile.focusAreas],
    updatedAt: profile.updatedAt,
  };
}

module.exports = {
  DEFAULT_SESSION_TTL_MS,
  MAX_SESSION_TTL_MS,
  PROGRESS_STATUSES,
  PRACTICE_STATUSES,
  PRACTICE_EVIDENCE,
  PRACTICE_CONFIDENCE,
  PRACTICE_VERDICTS,
  TUTOR_STAGES,
  TUTOR_CONFIDENCE,
  TUTOR_MODES,
  EXPLANATION_DEPTHS,
  RESERVED_KEYS,
  CONTROL_CHARACTERS,
  requiredText,
  integerInRange,
  enumInSet,
  optionalIsoDate,
  optionalText,
  optionalPracticeConfidence,
  practiceExplanation,
  stringList,
  own,
  normalizeEmail,
  normalizePasswordHash,
  toDate,
  publicSession,
  publicUser,
  passwordCredential,
  publicProgress,
  publicPractice,
  publicTutorProfile,
};
