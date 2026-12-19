'use strict';

// AI provider calls and the coach/tutor turn helpers: a small concurrency
// gate for provider calls, coach question handling, and the canonical,
// knowledge-grounded tutor request.
const { AiProviderError, getProviderConfig, requestChatCompletion } = require('./aiProvider');
const { boundedEnvironmentInteger } = require('./config');
const { createOfflineTutorResponse, normalizeProviderResponse, prepareTutorTurn } = require('./tutor');
const { groundedProblemFields } = require('./tutor/knowledge');

const MAX_PROVIDER_CONCURRENCY = boundedEnvironmentInteger('AI_PROVIDER_CONCURRENCY', 4, 1, 16);

const MAX_PROVIDER_QUEUE = boundedEnvironmentInteger('AI_PROVIDER_QUEUE_LIMIT', 40, 1, 200);

const providerWaiters = [];
let activeProviderCalls = 0;

async function withProviderSlot(operation) {
  if (activeProviderCalls >= MAX_PROVIDER_CONCURRENCY) {
    if (providerWaiters.length >= MAX_PROVIDER_QUEUE) {
      throw new AiProviderError('The tutor is at capacity. Try again shortly.', 'provider_capacity');
    }
    await new Promise((resolve) => providerWaiters.push(resolve));
  }
  activeProviderCalls += 1;
  try {
    return await operation();
  } finally {
    activeProviderCalls -= 1;
    providerWaiters.shift()?.();
  }
}

function normaliseQuestion(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 400);
}

function safeCoachText(value, maxLength = 160) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function latestUserQuestion(history) {
  return [...normalizeCoachHistory(history)].reverse().find((item) => item.role === 'user')?.content || '';
}

function isFollowUpCoachRequest(message) {
  const text = String(message || '').trim().toLowerCase();
  if (!text) return false;

  return [
    /^now\s+answer\s+my\s+question[.!?]*$/,
    /^answer\s+(my\s+)?(question|previous question|last question)[.!?]*$/,
    /^please\s+answer\s+(my\s+)?(question|previous question|last question)[.!?]*$/,
    /^(explain|answer|solve|show|do)\s+(it|that|this|the previous one|the last one)[.!?]*$/,
    /^what\s+about\s+(it|that|this)[?!.]*$/,
  ].some((pattern) => pattern.test(text));
}

function isCoachGreeting(message) {
  return /^(?:hi|hello|hey|hiya|good\s+(?:morning|afternoon|evening))[!.\s]*$/i
    .test(String(message || '').trim());
}

function resolvedCoachQuestion(message, history) {
  const cleanMessage = String(message || '').trim();
  if (!isFollowUpCoachRequest(cleanMessage)) return cleanMessage;

  const previousQuestion = latestUserQuestion(history);
  return previousQuestion || cleanMessage;
}

function normalizeCoachHistory(history) {
  if (!Array.isArray(history)) return [];

  return history
    .filter((item) => item && item.role === 'user')
    .map((item) => ({
      role: 'user',
      content: safeCoachText(item.content, 1200),
    }))
    .filter((item) => item.content)
    .slice(-8);
}

function prepareCoachTurn({ message, concept, progress, history, tutorProfile }) {
  const cleanHistory = normalizeCoachHistory(history);
  return prepareTutorTurn({
    version: 2,
    question: resolvedCoachQuestion(message, cleanHistory),
    // Concept questions have no failing run, so modes built around one
    // (debug, dry-run) fall back to socratic for the concept coach.
    mode: ['debug', 'dry-run'].includes(tutorProfile?.preferredMode)
      ? 'socratic'
      : tutorProfile?.preferredMode || 'socratic',
    privacy: { shareCode: false, shareHistory: cleanHistory.length > 0, retainConversation: false },
    context: {
      lesson: {
        id: safeCoachText(concept?.id, 96),
        title: safeCoachText(concept?.title, 160),
        section: safeCoachText(concept?.sectionTitle, 160),
        summary: safeCoachText(concept?.focus || concept?.description, 700),
      },
      learner: {
        stage: tutorProfile?.stage,
        mastery: tutorProfile?.mastery,
        confidence: tutorProfile?.confidence,
        progressStatus: progress?.[concept?.id]?.status,
        weaknesses: tutorProfile?.focusAreas,
      },
    },
    history: cleanHistory,
    coachingState: {
      sessionId: `coach-${safeCoachText(concept?.id, 80) || 'general'}`,
      learningObjective: `Explain ${safeCoachText(concept?.title, 160) || 'the selected DSA concept'} independently`,
      consumedHintLevels: [],
    },
  });
}

// Live model when configured; otherwise (or when the provider fails) the
// deterministic offline tutor, so signed-in learners always get guidance.
async function coachReply(input) {
  const turn = prepareCoachTurn(input);
  if (getProviderConfig().enabled && input.aiAllowed !== false) {
    try {
      const completion = await withProviderSlot(() => requestChatCompletion({
        messages: turn.messages,
        maxTokens: 720,
        temperature: 0.2,
        responseFormat: 'json_object',
      }));
      const tutor = normalizeProviderResponse(completion.content, turn.request, turn.grounding);
      return {
        provider: 'ai-provider',
        model: completion.model,
        reply: tutor.message,
        tutor,
        coachRevision: COACH_REVISION,
        usage: completion.usage,
        degraded: false,
      };
    } catch (error) {
      if (!(error instanceof AiProviderError)) throw error;
    }
  }
  const tutor = createOfflineTutorResponse(turn.request, turn.grounding);
  return {
    provider: 'offline-tutor',
    model: null,
    reply: tutor.message,
    tutor,
    coachRevision: COACH_REVISION,
    usage: null,
    degraded: true,
  };
}

async function callTutorProvider(turn) {
  const completion = await withProviderSlot(() => requestChatCompletion({
    messages: turn.messages,
    maxTokens: 900,
    temperature: 0.2,
    responseFormat: 'json_object',
  }));
  return {
    model: completion.model,
    tutor: normalizeProviderResponse(completion.content, turn.request, turn.grounding),
  };
}

function effectiveHintLevel(body) {
  const requested = Number.isInteger(body.hintLevel) ? body.hintLevel : (['quiz', 'review'].includes(body.mode) ? 0 : 1);
  const consumed = Array.isArray(body.coachingState?.consumedHintLevels) ? body.coachingState.consumedHintLevels : [];
  const highest = consumed.length ? Math.max(...consumed.filter(Number.isInteger)) : -1;
  return Math.max(0, Math.min(3, requested, body.version === 2 ? highest + 1 : 3));
}

function canonicalTutorRequest(body, canonicalProblem, trustedLearner = {}) {
  const learner = body.context.learner || {};

  return {
    version: body.version,
    question: body.question,
    mode: body.mode,
    hintLevel: body.hintLevel,
    privacy: {
      shareCode: body.privacy?.shareCode === true,
      shareHistory: body.privacy?.shareHistory === true,
      retainConversation: false,
    },
    context: {
      // Server-owned facts, unlocked rung by rung; canonical metadata last so
      // nothing can override the catalog.
      problem: { ...groundedProblemFields(canonicalProblem.id, effectiveHintLevel(body)), ...canonicalProblem },
      execution: body.context.execution || {},
      learner: { ...learner, ...trustedLearner },
    },
    history: body.history || [],
    coachingState: body.coachingState || {},
  };
}

function tutorErrorStatus(error) {
  if (error?.code === 'question_too_long') return 413;
  if (Number.isInteger(error?.status)) return error.status;
  return 400;
}

const COACH_REVISION = 'direct-history-v2';

module.exports = {
  MAX_PROVIDER_CONCURRENCY,
  MAX_PROVIDER_QUEUE,
  providerWaiters,
  withProviderSlot,
  normaliseQuestion,
  safeCoachText,
  latestUserQuestion,
  isFollowUpCoachRequest,
  isCoachGreeting,
  resolvedCoachQuestion,
  normalizeCoachHistory,
  prepareCoachTurn,
  coachReply,
  callTutorProvider,
  effectiveHintLevel,
  canonicalTutorRequest,
  tutorErrorStatus,
  COACH_REVISION,
};
