import { useEffect, useState } from 'react';

export const TUTOR_MODES = Object.freeze([
  {
    id: 'socratic',
    label: 'Socratic',
    shortLabel: 'Think',
    icon: '?',
    description: 'Questions first. Clarify the invariant without giving away the solution.',
    prompts: ['Help me identify the invariant', 'Ask me one question at a time'],
  },
  {
    id: 'debug',
    label: 'Debug',
    shortLabel: 'Debug',
    icon: '!',
    description: 'Locate the first divergence, classify the bug, and choose one next experiment.',
    prompts: ['Diagnose my first failing case', 'Help me shrink the counterexample'],
  },
  {
    id: 'dry-run',
    label: 'Dry run',
    shortLabel: 'Trace',
    icon: '→',
    description: 'Trace variables and data-structure state one decision at a time.',
    prompts: ['Walk through the smallest example', 'Quiz me on the next state'],
  },
  {
    id: 'quiz',
    label: 'Quiz',
    shortLabel: 'Quiz',
    icon: '◇',
    description: 'Use short retrieval checks to test understanding instead of recognition.',
    prompts: ['Give me a two-minute retrieval check', 'Test an edge case misconception'],
  },
  {
    id: 'complexity',
    label: 'Complexity',
    shortLabel: 'Big O',
    icon: 'Θ',
    description: 'Reason about bottlenecks, tradeoffs, and how work grows with input size.',
    prompts: ['Challenge my time-complexity claim', 'Help me find the bottleneck'],
  },
  {
    id: 'review',
    label: 'Review',
    shortLabel: 'Recall',
    icon: '↻',
    description: 'Retrieve the idea from memory and connect it to a new problem shape.',
    prompts: ['Check whether I can explain this from memory', 'Give me a transfer question'],
  },
]);

export const MODE_IDS = new Set(TUTOR_MODES.map((mode) => mode.id));

export const RESPONSE_FIELDS = [
  'diagnosis',
  'explanation',
  'nextQuestion',
  'hint',
  'nextAction',
  'hintLevel',
  'solutionRevealed',
  'citations',
  'masterySignal',
  'warnings',
  'meta',
  'visualAction',
  'nextExercise',
  'sources',
  'intervention',
  'checkForUnderstanding',
  'recommendedFollowUp',
];

export const SENSITIVE_CONTEXT_KEYS = /^(?:(?:current|editor|source|starter|submitted|reference)?code|(?:reference|canonical|full)?solution)$/i;

export const USER_HISTORY_TURNS = 6;

export const USER_HISTORY_MESSAGE_LENGTH = 600;

export function nextMessageId(counterRef) {
  counterRef.current += 1;
  return `tutor-message-${counterRef.current}`;
}

export function normalizeInitialMessages(messages, counterRef) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((message) => message && ['user', 'assistant'].includes(message.role))
    .map((message) => ({
      id: message.id || nextMessageId(counterRef),
      role: message.role,
      mode: MODE_IDS.has(message.mode) ? message.mode : 'socratic',
      content: message.role === 'assistant'
        ? normalizeTutorResponse(message.content ?? message.response ?? message.text)
        : String(message.content ?? message.text ?? ''),
      createdAt: message.createdAt || new Date().toISOString(),
    }))
    .filter((message) => message.role === 'assistant' || message.content.trim());
}

export function normalizeTutorResponse(value) {
  if (typeof value === 'string') return { explanation: value };
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { explanation: 'The tutor returned an empty response. Try asking in a different way.' };
  }

  const isServerEnvelope = value.tutor && typeof value.tutor === 'object' && !Array.isArray(value.tutor);
  const candidate = isServerEnvelope
    ? value.tutor
    : value.response && typeof value.response === 'object'
      ? value.response
      : value;
  const isTutorPayload = candidate.message != null && (
    candidate.version != null ||
    candidate.nextAction != null ||
    candidate.hintLevel != null ||
    candidate.masterySignal != null
  );

  if (isServerEnvelope || isTutorPayload) {
    return {
      explanation: candidate.message == null
        ? 'The tutor returned an empty response. Try asking in a different way.'
        : String(candidate.message),
      nextQuestion: candidate.nextQuestion,
      nextAction: candidate.nextAction,
      hintLevel: candidate.hintLevel,
      solutionRevealed: candidate.solutionRevealed === true,
      citations: Array.isArray(candidate.citations) ? candidate.citations : [],
      masterySignal: candidate.masterySignal,
      diagnosis: candidate.diagnosis,
      intervention: candidate.intervention,
      checkForUnderstanding: candidate.checkForUnderstanding,
      recommendedFollowUp: candidate.recommendedFollowUp,
      warnings: Array.isArray(candidate.warnings) ? candidate.warnings : [],
      meta: {
        requestId: isServerEnvelope ? value.requestId : undefined,
        source: isServerEnvelope ? value.source : undefined,
        degraded: isServerEnvelope && value.degraded === true,
        version: candidate.version,
        mode: candidate.mode,
      },
    };
  }

  const hasStructuredField = RESPONSE_FIELDS.some((field) => candidate[field] != null);

  if (!hasStructuredField) {
    const fallback = candidate.message ?? candidate.answer ?? candidate.text;
    return {
      explanation: fallback == null
        ? 'The tutor returned an unrecognized response. Try asking in a different way.'
        : String(fallback),
    };
  }

  return RESPONSE_FIELDS.reduce((response, field) => {
    if (candidate[field] != null) response[field] = candidate[field];
    return response;
  }, {});
}

export function stripSensitiveFields(value, seen = new WeakSet()) {
  if (value == null || typeof value !== 'object') return value;
  if (seen.has(value)) return undefined;
  seen.add(value);

  if (Array.isArray(value)) {
    return value
      .map((item) => stripSensitiveFields(item, seen))
      .filter((item) => item !== undefined);
  }

  return Object.entries(value).reduce((clean, [key, item]) => {
    if (SENSITIVE_CONTEXT_KEYS.test(key)) return clean;
    const sanitized = stripSensitiveFields(item, seen);
    if (sanitized !== undefined) clean[key] = sanitized;
    return clean;
  }, {});
}

export function buildProblemContext(problem = {}) {
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    pattern: problem.pattern,
    description: problem.description,
    constraints: problem.constraints,
    examples: problem.examples,
    timeTarget: problem.timeO,
    spaceTarget: problem.spaceO,
  };
}

export function buildExecutionContext(language, testResults, sharedCode) {
  const result = Array.isArray(testResults)
    ? testResults.find((test) => test && test.passed === false) || testResults[0]
    : testResults;
  const sanitizedResult = stripSensitiveFields(result && typeof result === 'object' ? result : {});
  const execution = {
    language,
    ...(Array.isArray(testResults)
      ? {
        verdict: result ? (result.verdict || result.kind || (result.passed ? 'accepted' : 'wrong-answer')) : 'unknown',
        failedCase: sanitizedResult,
      }
      : sanitizedResult),
  };
  if (sharedCode) execution.code = sharedCode;
  return execution;
}

export function serializeUserHistory(messages) {
  return messages
    .filter((message) => message?.role === 'user')
    .slice(-USER_HISTORY_TURNS)
    .map((message) => ({
      role: 'user',
      content: String(message.content ?? '').trim().slice(0, USER_HISTORY_MESSAGE_LENGTH),
    }))
    .filter((message) => message.content);
}

export function useOnlineStatus(explicitOnline) {
  const [detectedOnline, setDetectedOnline] = useState(() => (
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  ));

  useEffect(() => {
    if (typeof explicitOnline === 'boolean' || typeof window === 'undefined') return undefined;
    const markOnline = () => setDetectedOnline(true);
    const markOffline = () => setDetectedOnline(false);
    window.addEventListener('online', markOnline);
    window.addEventListener('offline', markOffline);
    return () => {
      window.removeEventListener('online', markOnline);
      window.removeEventListener('offline', markOffline);
    };
  }, [explicitOnline]);

  return typeof explicitOnline === 'boolean' ? explicitOnline : detectedOnline;
}
