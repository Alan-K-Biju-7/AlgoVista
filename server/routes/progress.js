'use strict';

// Concept progress, practice progress and tutor settings.
const { resolveCanonicalProblem } = require('../tutor');

/**
 * Handles this group's routes. Returns true when the request was answered.
 * ctx carries the server's shared helpers and configuration (see index.js).
 */
async function handleProgressRoutes(ctx, req, res, url, origin, _requestId) {
  const {
    LEARNER_WRITE_RATE_LIMITER,
    MAX_CONCEPT_PROGRESS_RECORDS,
    MAX_PRACTICE_PROGRESS_RECORDS,
    PRACTICE_LANGUAGES,
    PROGRESS_STATUSES,
    SAFE_CONCEPT_ID,
    conceptProgressMap,
    consumeRateLimit,
    parseBody,
    practiceProgressMap,
    requireUser,
    sendJson,
    storage,
  } = ctx;

  if (req.method === 'GET' && url.pathname === '/api/progress') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return true;
    sendJson(res, 200, { progress: await conceptProgressMap(authenticated.user.id) }, origin);
    return true;
  }

  if (req.method === 'PATCH' && url.pathname === '/api/progress') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    if (!await consumeRateLimit(req, res, origin, LEARNER_WRITE_RATE_LIMITER, {
      prefix: 'learner-write',
      limit: 120,
      userId: authenticated.user.id,
    })) return true;

    const body = await parseBody(req);
    const conceptId = String(body.conceptId || '').trim();
    const status = String(body.status || '').trim();
    const confidence = Number(body.confidence || 0);
    const notes = String(body.notes || '').trim().slice(0, 1000);

    if (!conceptId || conceptId.length > 96 || !SAFE_CONCEPT_ID.test(conceptId)) {
      sendJson(res, 400, { error: 'conceptId must be a valid learning concept slug.' }, origin);
      return true;
    }
    if (!PROGRESS_STATUSES.has(status)) {
      sendJson(res, 400, { error: 'Progress status is not valid.' }, origin);
      return true;
    }

    const existingConcept = await storage.getConceptProgressItem(authenticated.user.id, conceptId);
    if (!existingConcept) {
      const existingProgress = await storage.getConceptProgress(authenticated.user.id);
      if (Object.keys(existingProgress).length >= MAX_CONCEPT_PROGRESS_RECORDS) {
        sendJson(res, 409, {
          error: 'The concept progress limit for this account has been reached.',
          code: 'progress_limit_reached',
        }, origin);
        return true;
      }
    }

    await storage.upsertConceptProgress({
      userId: authenticated.user.id,
      conceptId,
      status,
      confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(100, confidence)) : 0,
      notes,
      updatedAt: new Date().toISOString(),
    });
    sendJson(res, 200, { progress: await conceptProgressMap(authenticated.user.id) }, origin);
    return true;
  }

  if (req.method === 'GET' && url.pathname === '/api/practice-progress') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return true;
    sendJson(res, 200, { progress: await practiceProgressMap(authenticated.user.id) }, origin);
    return true;
  }

  if (req.method === 'PATCH' && url.pathname === '/api/practice-progress') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    if (!await consumeRateLimit(req, res, origin, LEARNER_WRITE_RATE_LIMITER, {
      prefix: 'learner-write',
      limit: 120,
      userId: authenticated.user.id,
    })) return true;
    const body = await parseBody(req);
    const problemId = String(body.problemId || '').trim();
    const canonicalProblem = resolveCanonicalProblem(problemId);
    if (!canonicalProblem) {
      sendJson(res, 422, {
        error: 'Practice progress must reference a problem from the AlgoVista catalog.',
        code: 'unknown_problem',
      }, origin);
      return true;
    }
    const incoming = body.record && typeof body.record === 'object' && !Array.isArray(body.record)
      ? body.record
      : body;
    const allowedRecordKeys = new Set([
      'status', 'attempts', 'passes', 'hintsUsed', 'hintDepth', 'solutionViewed',
      'bookmarked', 'evidenceLevel', 'lastVerdict', 'reviewCount', 'explanation',
      'confidence', 'lastAttemptAt', 'solvedAt', 'nextReviewAt', 'lastDurationSeconds',
      'reviewEase', 'reviewIntervalDays',
    ]);
    const recordPatch = Object.fromEntries(
      Object.entries(incoming).filter(([key, value]) => allowedRecordKeys.has(key) && value !== undefined)
    );
    const language = String(body.language || incoming.lastLanguage || 'javascript').trim().toLowerCase();
    if (!PRACTICE_LANGUAGES.has(language)) {
      sendJson(res, 400, {
        error: 'The selected programming language is not supported.',
        code: 'unsupported_language',
      }, origin);
      return true;
    }
    const existingRecord = await storage.getPracticeProgressItem(
      authenticated.user.id,
      canonicalProblem.id,
      language
    );
    if (!existingRecord) {
      const existingPractice = await storage.listPracticeProgress(authenticated.user.id);
      if (existingPractice.length >= MAX_PRACTICE_PROGRESS_RECORDS) {
        sendJson(res, 409, {
          error: 'The practice progress limit for this account has been reached.',
          code: 'practice_limit_reached',
        }, origin);
        return true;
      }
    }
    const savedRecord = await storage.upsertPracticeProgress({
      userId: authenticated.user.id,
      problemId: canonicalProblem.id,
      language,
      ...recordPatch,
      ...(body.status ? { status: body.status } : {}),
      ...(typeof body.bookmarked === 'boolean' ? { bookmarked: body.bookmarked } : {}),
      updatedAt: new Date().toISOString(),
    });
    sendJson(res, 200, {
      problemId: canonicalProblem.id,
      language,
      record: savedRecord,
    }, origin);
    return true;
  }

  if (req.method === 'GET' && ['/api/settings', '/api/tutor-profile'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return true;
    const tutorProfile = await storage.getTutorProfile(authenticated.user.id);
    sendJson(res, 200, { settings: tutorProfile, tutorProfile }, origin);
    return true;
  }

  if (req.method === 'PATCH' && ['/api/settings', '/api/tutor-profile'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    if (!await consumeRateLimit(req, res, origin, LEARNER_WRITE_RATE_LIMITER, {
      prefix: 'learner-write',
      limit: 120,
      userId: authenticated.user.id,
    })) return true;
    const body = await parseBody(req);
    const allowed = new Set([
      'stage', 'mastery', 'confidence', 'preferredLanguage', 'preferredMode',
      'explanationDepth', 'visualLearning', 'reducedMotion', 'strengths', 'focusAreas',
    ]);
    const patch = Object.fromEntries(
      Object.entries(body).filter(([key, value]) => allowed.has(key) && value !== undefined)
    );
    const tutorProfile = await storage.upsertTutorProfile({
      userId: authenticated.user.id,
      ...patch,
    });
    sendJson(res, 200, { settings: tutorProfile, tutorProfile }, origin);
    return true;
  }


  return false;
}

module.exports = { handleProgressRoutes };
