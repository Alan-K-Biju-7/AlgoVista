'use strict';

// The practice tutor, coaching feedback and the concept coach.
const { AiProviderError, getProviderConfig } = require('../aiProvider');
const { TutorInputError, createOfflineTutorResponse, prepareTutorTurn, resolveCanonicalProblem } = require('../tutor');
const { validateTutorHttpRequest } = require('../tutor/httpContract');

/**
 * Handles this group's routes. Returns true when the request was answered.
 * ctx carries the server's shared helpers and configuration (see index.js).
 */
async function handleTutorRoutes(ctx, req, res, url, origin, requestId) {
  const {
    AI_CACHE_TTL_MS,
    AI_DAILY_REQUEST_LIMIT,
    COACH_REVISION,
    DAILY_AI_RATE_LIMITER,
    HttpError,
    PRACTICE_LANGUAGES,
    TUTOR_RATE_LIMITER,
    callTutorProvider,
    canonicalTutorRequest,
    coachReply,
    conceptProgressMap,
    consumeRateLimit,
    countRateLimit,
    isCoachGreeting,
    normaliseQuestion,
    parseBody,
    requireUser,
    sendJson,
    storage,
    takeGlobalAiSlot,
    tutorErrorStatus,
  } = ctx;

  if (req.method === 'POST' && ['/api/tutor/v1/turn', '/api/tutor/v2/turn'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    const user = authenticated.user;
    const quotaChecks = [];
    const ipQuota = await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'tutor-ip',
      limit: 60,
    });
    if (!ipQuota) return true;
    quotaChecks.push(ipQuota);
    const accountQuota = await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'tutor-account',
      limit: 30,
      userId: user.id,
    });
    if (!accountQuota) return true;
    quotaChecks.push(accountQuota);
    // Past a learner's daily AI allowance the offline tutor still answers,
    // so the daily limit switches the source instead of returning 429.
    const dailyQuota = await countRateLimit(`ai-daily:user:${user.id}`, DAILY_AI_RATE_LIMITER, AI_DAILY_REQUEST_LIMIT);
    quotaChecks.push(dailyQuota);

    try {
      const body = validateTutorHttpRequest(await parseBody(req));
      const routeVersion = url.pathname.includes('/v2/') ? 2 : 1;
      if (body.version !== routeVersion) {
        sendJson(res, 400, {
          error: `Tutor request version must match the v${routeVersion} route.`,
          code: 'tutor_version_mismatch',
          requestId,
        }, origin);
        return true;
      }
      const canonicalProblem = resolveCanonicalProblem(body.context.problem);
      if (!canonicalProblem) {
        sendJson(res, 422, {
          error: 'That practice problem is not available to the tutor.',
          code: 'unknown_problem_id',
          requestId,
        }, origin);
        return true;
      }

      const language = String(body.context.execution?.language || 'javascript').trim().toLowerCase();
      if (!PRACTICE_LANGUAGES.has(language)) {
        sendJson(res, 400, {
          error: 'The selected programming language is not supported.',
          code: 'unsupported_language',
          requestId,
        }, origin);
        return true;
      }
      const [practiceRecord, conceptRecord, tutorProfile] = await Promise.all([
        storage.getPracticeProgressItem(user.id, canonicalProblem.id, language),
        storage.getConceptProgressItem(user.id, canonicalProblem.id),
        storage.getTutorProfile(user.id),
      ]);
      const trustedLearner = {
        stage: tutorProfile?.stage || 'unknown',
        mastery: conceptRecord?.confidence ?? tutorProfile?.mastery ?? 0,
        confidence: tutorProfile?.confidence || 'unknown',
        progressStatus: conceptRecord?.status
          || (practiceRecord?.status === 'solved'
            ? 'confident'
            : practiceRecord?.status === 'attempted' ? 'learning' : 'not-started'),
        attempts: practiceRecord?.attempts || 0,
        passes: practiceRecord?.passes || 0,
        hintsUsed: practiceRecord?.hintsUsed || 0,
        hintDepth: practiceRecord?.hintDepth || 0,
        solutionViewed: practiceRecord?.solutionViewed === true,
        evidenceLevel: practiceRecord?.evidenceLevel || 'unknown',
        lastLanguage: language,
        weaknesses: tutorProfile?.focusAreas || [],
      };
      const tutorRequest = canonicalTutorRequest(body, canonicalProblem, trustedLearner);
      const turn = prepareTutorTurn(tutorRequest, { allowSolution: false });
      await storage.upsertTutorProfile({
        userId: user.id,
        preferredLanguage: language,
        preferredMode: body.mode,
      });
      let tutor = createOfflineTutorResponse(turn.request, turn.grounding);
      let source = 'local-fallback';
      let degraded = true;
      const addWarning = (warning) => {
        tutor = { ...tutor, warnings: [...new Set([...tutor.warnings, warning])].slice(0, 6) };
      };

      // Answers to requests that carry nothing personal (no code, no history)
      // are shared through a cache, so repeated questions cost no AI calls.
      const cacheable = !turn.request.privacy.shareCode && !turn.request.history.length;
      const cacheKey = cacheable ? JSON.stringify([
        'tutor-v2', canonicalProblem.id, turn.request.mode, turn.request.hintLevel, language,
        normaliseQuestion(turn.request.question), turn.request.execution.firstMismatch,
        turn.request.execution.input, turn.request.execution.verdict, getProviderConfig().model,
      ]) : null;
      const cached = cacheKey ? await storage.getCachedAnswer(cacheKey).catch(() => null) : null;

      if (cached?.message) {
        tutor = { ...cached, hintLevel: Math.min(cached.hintLevel ?? 0, turn.request.hintLevel) };
        source = 'ai-cache';
        degraded = false;
      } else if (getProviderConfig().enabled) {
        if (!dailyQuota.allowed) {
          addWarning('ai-user-daily-limit');
        } else if (!await takeGlobalAiSlot()) {
          addWarning('ai-site-daily-limit');
        } else {
          try {
            const generated = await callTutorProvider(turn);
            tutor = generated.tutor;
            degraded = tutor.warnings.some((warning) => warning === 'offline-tutor' || warning.startsWith('provider-'));
            source = degraded ? 'local-fallback' : 'ai-provider';
            if (!degraded && cacheKey) await storage.putCachedAnswer(cacheKey, tutor, AI_CACHE_TTL_MS).catch(() => {});
          } catch (error) {
            if (!(error instanceof AiProviderError)) addWarning('provider-unavailable');
          }
        }
      }

      if (routeVersion === 2) {
        await storage.recordCoachingEvent({
          userId: user.id,
          eventType: 'tutor-turn',
          sessionId: body.coachingState?.sessionId,
          attemptId: body.coachingState?.attemptId,
          conceptId: canonicalProblem.topic || canonicalProblem.id,
          misconception: tutor.diagnosis?.misconception,
          hintLevel: tutor.hintLevel,
        });
      }

      const remaining = Math.min(...quotaChecks.map((quota) => quota.remaining));
      const resetAt = new Date(Math.max(...quotaChecks.map((quota) => quota.resetAt))).toISOString();
      sendJson(res, 200, {
        requestId,
        source,
        degraded,
        tutor,
        policy: {
          solutionRevealed: tutor.solutionRevealed === true,
          hiddenTestsRevealed: false,
          guidancePolicy: routeVersion === 2 ? 'adaptive-learning-v2' : 'learning-first-v1',
          conversationRetained: false,
        },
        limits: { remaining, resetAt },
      }, origin);
    } catch (error) {
      if (error instanceof TutorInputError || error instanceof HttpError) {
        sendJson(res, tutorErrorStatus(error), {
          error: error.message,
          code: error.code || 'invalid_tutor_request',
          requestId,
        }, origin);
        return true;
      }
      sendJson(res, 500, {
        error: 'The tutor could not complete this request.',
        code: 'tutor_unavailable',
        requestId,
      }, origin);
    }
    return true;
  }

  if (req.method === 'GET' && url.pathname === '/api/coach/adaptation') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return true;
    sendJson(res, 200, { adaptation: await storage.getCoachingSummary(authenticated.user.id) }, origin);
    return true;
  }

  if (req.method === 'POST' && ['/api/coach/feedback', '/api/coach/transfer-outcome'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    const body = await parseBody(req);
    const transfer = url.pathname.endsWith('transfer-outcome');
    const allowedOutcomes = transfer
      ? new Set(['independent', 'guided', 'unsolved'])
      : new Set(['helpful', 'unhelpful']);
    if (!allowedOutcomes.has(body.outcome)) {
      sendJson(res, 400, { error: 'The coaching outcome is invalid.', code: 'invalid_coaching_outcome' }, origin);
      return true;
    }
    const event = await storage.recordCoachingEvent({
      userId: authenticated.user.id,
      eventType: transfer ? 'transfer-outcome' : 'feedback',
      sessionId: body.sessionId,
      attemptId: body.attemptId,
      conceptId: body.conceptId,
      hintLevel: body.hintLevel,
      outcome: body.outcome,
      rating: transfer ? null : body.outcome === 'helpful' ? 1 : -1,
    });
    sendJson(res, 201, { event: { id: event.id, createdAt: event.createdAt } }, origin);
    return true;
  }

  if (req.method === 'POST' && url.pathname === '/api/coach') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    const body = await parseBody(req);
    const message = String(body.message || '').trim();
    if (message.length < 2) {
      sendJson(res, 400, { error: 'Ask the coach a real question.' }, origin);
      return true;
    }
    if (message.length > 2000) {
      sendJson(res, 413, { error: 'Coach questions must be 2000 characters or fewer.' }, origin);
      return true;
    }

    if (isCoachGreeting(message)) {
      sendJson(res, 200, {
        provider: 'coach-guidance',
        model: null,
        reply: 'Hi! Pick a DSA concept or ask me a specific question. I can explain the intuition, trace an example, review complexity, or quiz you.',
        coachRevision: COACH_REVISION,
        usage: null,
      }, origin);
      return true;
    }

    if (!await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'coach-ip',
      limit: 60,
    })) return true;
    if (!await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'coach-account',
      limit: 30,
      userId: authenticated.user.id,
    })) return true;
    const dailyQuota = await countRateLimit(`ai-daily:user:${authenticated.user.id}`, DAILY_AI_RATE_LIMITER, AI_DAILY_REQUEST_LIMIT);
    const progress = await conceptProgressMap(authenticated.user.id);
    const tutorProfile = await storage.getTutorProfile(authenticated.user.id);
    const concept = body.concept || null;
    const history = Array.isArray(body.history) ? body.history : [];

    const conceptKey = typeof concept === 'string' ? concept : concept?.id || concept?.title || '';
    const cacheKey = !history.length
      ? JSON.stringify(['coach-v1', String(conceptKey).slice(0, 160), normaliseQuestion(message), getProviderConfig().model])
      : null;
    const cached = cacheKey ? await storage.getCachedAnswer(cacheKey).catch(() => null) : null;
    let coach;
    if (cached?.reply) {
      coach = { ...cached, provider: 'ai-cache', usage: null };
    } else {
      const aiAllowed = dailyQuota.allowed && (!getProviderConfig().enabled || await takeGlobalAiSlot());
      coach = await coachReply({ message, concept, progress, history, tutorProfile, aiAllowed });
      if (!aiAllowed) coach.limitReached = dailyQuota.allowed ? 'site' : 'user';
      if (cacheKey && coach.provider === 'ai-provider') {
        await storage.putCachedAnswer(cacheKey, { ...coach, usage: null }, AI_CACHE_TTL_MS).catch(() => {});
      }
    }
    sendJson(res, 200, coach, origin);
    return true;
  }


  return false;
}

module.exports = { handleTutorRoutes };
