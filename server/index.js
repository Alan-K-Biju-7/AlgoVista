const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pipeline } = require('stream');
const { AiProviderError, getProviderConfig, requestChatCompletion } = require('./aiProvider');
const { boundedEnvironmentInteger } = require('./config');
const {
  PasswordHashCapacityError,
  getDummyPasswordHash,
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
} = require('./passwords');
const {
  StorageConflictError,
  StorageValidationError,
  createStorage,
} = require('./storage');
const {
  FixedWindowRateLimiter,
  clearSessionCookies,
  corsHeaders,
  createSessionCookie,
  getClientAddress,
  getSessionTokenFromRequest,
  isOriginAllowed,
  normalizeOrigin,
  parseAllowedOrigins,
  practiceRunnerSecurityHeaders,
  pythonRunnerSecurityHeaders,
  productionSecurityHeaders,
} = require('./security');
const {
  TutorInputError,
  createOfflineTutorResponse,
  normalizeProviderResponse,
  prepareTutorTurn,
  resolveCanonicalProblem,
} = require('./tutor');
const { validateTutorHttpRequest } = require('./tutor/httpContract');
const { groundedProblemFields } = require('./tutor/knowledge');

const ROOT_DIR = path.resolve(__dirname, '..');
const BUILD_DIR = path.join(ROOT_DIR, 'build');

loadEnv(path.join(ROOT_DIR, '.env'));
loadEnv(path.join(__dirname, '.env'));

const PORT = boundedEnvironmentInteger('PORT', 8787, 1, 65_535);
const HOST = process.env.HOST || '127.0.0.1';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24
  * boundedEnvironmentInteger('SESSION_TTL_DAYS', 7, 1, 365);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
// The production build is served by this process. Keeping the browser and API
// same-site lets the session cookie stay Lax instead of depending on fragile
// third-party-cookie behavior.
const COOKIE_SAME_SITE = process.env.COOKIE_SAME_SITE || 'Lax';
const PROGRESS_STATUSES = new Set(['not-started', 'learning', 'confident', 'mastered']);
const COACH_REVISION = 'direct-history-v2';
const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.FRONTEND_ORIGINS || '', {
  includeLocal: !IS_PRODUCTION,
});
const AUTH_RATE_LIMITER = new FixedWindowRateLimiter({ windowMs: 15 * 60 * 1000 });
const TUTOR_RATE_LIMITER = new FixedWindowRateLimiter({ windowMs: 60 * 1000 });
const DAILY_AI_RATE_LIMITER = new FixedWindowRateLimiter({ windowMs: 24 * 60 * 60 * 1000 });
const LEARNER_WRITE_RATE_LIMITER = new FixedWindowRateLimiter({ windowMs: 60 * 1000 });
const AI_DAILY_REQUEST_LIMIT = boundedEnvironmentInteger('AI_DAILY_REQUEST_LIMIT', 150, 10, 100_000);
// Site-wide cap on AI provider calls per day, to stay inside a free tier.
// Past it (or past a learner's own daily limit) the offline tutor answers.
const AI_GLOBAL_DAILY_LIMIT = boundedEnvironmentInteger('AI_GLOBAL_DAILY_LIMIT', 1000, 10, 10_000_000);
const AI_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function takeGlobalAiSlot() {
  const result = await countRateLimit('ai-global:all', DAILY_AI_RATE_LIMITER, AI_GLOBAL_DAILY_LIMIT);
  return result.allowed;
}

function normaliseQuestion(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 400);
}
const MAX_PROVIDER_CONCURRENCY = boundedEnvironmentInteger('AI_PROVIDER_CONCURRENCY', 4, 1, 16);
const MAX_PROVIDER_QUEUE = boundedEnvironmentInteger('AI_PROVIDER_QUEUE_LIMIT', 40, 1, 200);
const MAX_BODY_BYTES = 64 * 1024;
const MAX_CONCEPT_PROGRESS_RECORDS = 512;
const MAX_PRACTICE_PROGRESS_RECORDS = 2_000;
const SAFE_CONCEPT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRACTICE_LANGUAGES = new Set([
  'javascript', 'typescript', 'python', 'java', 'cpp', 'c',
  'csharp', 'go', 'rust', 'kotlin', 'swift',
]);
if (IS_PRODUCTION && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must point to managed PostgreSQL in production.');
}
const storage = createStorage({ sessionTtlMs: TOKEN_TTL_MS });
let activeProviderCalls = 0;
const providerWaiters = [];

class HttpError extends Error {
  constructor(message, status = 400, code = 'bad_request') {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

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

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    if (!key || process.env[key]) continue;
    process.env[key] = rawValue.replace(/^["']|["']$/g, '');
  }
}

function sendJson(res, status, payload, origin, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...productionSecurityHeaders(IS_PRODUCTION),
    ...corsHeaders(origin, ALLOWED_ORIGINS),
    ...extraHeaders,
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('application/json')) {
      reject(new HttpError('Content-Type must be application/json.', 415, 'unsupported_media_type'));
      return;
    }

    const chunks = [];
    let bytes = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        settled = true;
        req.resume();
        reject(new HttpError('Request body is too large.', 413, 'body_too_large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks, bytes).toString('utf8');
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new HttpError('Request body must be valid JSON.', 400, 'invalid_json'));
      }
    });
    req.on('error', (error) => {
      if (!settled) reject(error);
    });
  });
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function authIdentity(email) {
  const pepper = process.env.RATE_LIMIT_PEPPER || process.env.SESSION_DIGEST_PEPPER || 'algovista-local-rate-limit';
  return crypto.createHmac('sha256', pepper).update(normalizeEmail(email)).digest('hex');
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

async function createSession(userId) {
  await storage.pruneExpiredSessions();
  return storage.createSession({ userId, ttlMs: TOKEN_TTL_MS });
}

function sessionCookie(token) {
  return createSessionCookie(token, {
    isProduction: IS_PRODUCTION,
    sameSite: COOKIE_SAME_SITE,
    maxAgeSeconds: Math.floor(TOKEN_TTL_MS / 1000),
  });
}

async function getAuthenticatedSession(req, { requireCsrf = false } = {}) {
  const token = getSessionTokenFromRequest(req, { isProduction: IS_PRODUCTION });
  if (!token) return { error: 'unauthenticated' };
  const session = await storage.getActiveSessionByToken(token);
  if (!session) return { error: 'unauthenticated' };
  if (requireCsrf) {
    const csrfToken = String(req.headers['x-csrf-token'] || '');
    const verified = await storage.getActiveSessionByToken(token, {
      csrfToken,
      requireCsrf: true,
    });
    if (!verified) return { error: 'csrf' };
  }
  const user = await storage.findUserById(session.userId);
  return user ? { user, session, token } : { error: 'unauthenticated' };
}

// Limits are counted in storage (shared across instances on Postgres). If
// storage is unreachable, the per-instance in-memory limiter still applies.
async function countRateLimit(key, limiter, limit) {
  try {
    return await storage.consumeRateLimit({ key, windowMs: limiter.windowMs, limit });
  } catch {
    return limiter.consume(key, limit);
  }
}

async function consumeRateLimit(req, res, origin, limiter, { prefix, limit, userId = null }) {
  const identity = userId ? `user:${userId}` : `ip:${getClientAddress(req)}`;
  const result = await countRateLimit(`${prefix}:${identity}`, limiter, limit);
  if (result.allowed) return result;
  sendJson(
    res,
    429,
    { error: 'Too many requests. Wait a moment and try again.' },
    origin,
    { 'Retry-After': String(result.retryAfterSeconds) }
  );
  return null;
}

async function requireUser(req, res, origin, { csrf = false } = {}) {
  const authenticated = await getAuthenticatedSession(req, { requireCsrf: csrf });
  if (authenticated.error === 'csrf') {
    sendJson(res, 403, {
      error: 'Your security token is missing or expired. Refresh and try again.',
      code: 'csrf_invalid',
    }, origin);
    return null;
  }
  if (authenticated.error) {
    sendJson(res, 401, { error: 'Please log in first.', code: 'auth_required' }, origin);
    return null;
  }
  return authenticated;
}

function validateAuthInput(body, isRegister) {
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');
  const name = String(body.name || '').trim();

  if (isRegister && (name.length < 2 || name.length > 120)) return 'Name must be between 2 and 120 characters.';
  if (email.length > 320) return 'Enter a valid email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (isRegister && password.length < 12) return 'Password must be at least 12 characters.';
  if (!isRegister && password.length < 8) return 'Email or password is incorrect.';
  return null;
}

async function conceptProgressMap(userId) {
  return storage.getConceptProgress(userId);
}

async function practiceProgressMap(userId) {
  return storage.getPracticeProgress(userId);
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
    mode: tutorProfile?.preferredMode || 'socratic',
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

async function handleApi(req, res, url, origin, requestId) {
  if (req.method === 'GET' && url.pathname === '/api/health') {
    const provider = getProviderConfig();
    sendJson(res, 200, {
      ok: true,
      service: 'algovista-backend',
      coachRevision: COACH_REVISION,
      aiProvider: {
        configured: provider.enabled,
        model: provider.model,
      },
      database: await storage.healthCheck(),
      commit: process.env.RENDER_GIT_COMMIT || null,
    }, origin);
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/register') {
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, { prefix: 'register', limit: 5 })) return;
    const body = await parseBody(req);
    const validationError = validateAuthInput(body, true);
    if (validationError) {
      sendJson(res, 400, { error: validationError }, origin);
      return;
    }
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, {
      prefix: 'register-email',
      limit: 3,
      userId: authIdentity(body.email),
    })) return;

    let user;
    try {
      user = await storage.createUser({
        id: crypto.randomUUID(),
        name: String(body.name).trim(),
        email: normalizeEmail(body.email),
        passwordHash: await hashPassword(String(body.password)),
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      if (error instanceof StorageConflictError) {
        sendJson(res, 409, { error: 'An account could not be created with those details.' }, origin);
        return;
      }
      throw error;
    }

    await storage.upsertTutorProfile({ userId: user.id });
    const session = await createSession(user.id);
    sendJson(res, 201, {
      user: publicUser(user),
      csrfToken: session.csrfToken,
      session: { expiresAt: session.session.expiresAt },
      progress: {},
      tutorProfile: await storage.getTutorProfile(user.id),
    }, origin, { 'Set-Cookie': sessionCookie(session.token) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/login') {
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, { prefix: 'login', limit: 10 })) return;
    const body = await parseBody(req);
    const validationError = validateAuthInput(body, false);
    if (validationError) {
      sendJson(res, 400, { error: validationError }, origin);
      return;
    }
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, {
      prefix: 'login-email',
      limit: 10,
      userId: authIdentity(body.email),
    })) return;

    const credential = await storage.findUserCredentialByEmail(normalizeEmail(body.email));
    const password = String(body.password);
    const candidateHash = credential?.passwordHash || await getDummyPasswordHash();
    const valid = await verifyPassword(password, candidateHash);
    if (!credential || !valid) {
      sendJson(res, 401, { error: 'Email or password is incorrect.' }, origin);
      return;
    }

    if (passwordHashNeedsUpgrade(credential.passwordHash)) {
      await storage.updateUserPasswordHash(credential.id, await hashPassword(password));
    }
    const user = await storage.findUserById(credential.id);
    if (!user) {
      sendJson(res, 401, { error: 'Email or password is incorrect.' }, origin);
      return;
    }
    const session = await createSession(credential.id);
    sendJson(res, 200, {
      user: publicUser(user),
      csrfToken: session.csrfToken,
      session: { expiresAt: session.session.expiresAt },
      progress: await conceptProgressMap(credential.id),
      tutorProfile: await storage.getTutorProfile(credential.id),
    }, origin, { 'Set-Cookie': sessionCookie(session.token) });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/auth/session') {
    // Cross-site navigation must not expose the session-bound CSRF token.
    if (!origin && String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
      sendJson(res, 403, { error: 'Origin is required for this request.' }, origin);
      return;
    }
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return;
    const csrfToken = await storage.getSessionCsrfToken(authenticated.token);
    if (!csrfToken) {
      sendJson(res, 401, { error: 'Please log in again.' }, origin);
      return;
    }
    sendJson(res, 200, {
      user: publicUser(authenticated.user),
      csrfToken,
      session: { expiresAt: authenticated.session.expiresAt },
      progress: await conceptProgressMap(authenticated.user.id),
      tutorProfile: await storage.getTutorProfile(authenticated.user.id),
    }, origin);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/me') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return;
    sendJson(res, 200, {
      user: publicUser(authenticated.user),
      progress: await conceptProgressMap(authenticated.user.id),
      tutorProfile: await storage.getTutorProfile(authenticated.user.id),
    }, origin);
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
    const active = await getAuthenticatedSession(req);
    if (!active.error) {
      const authenticated = await requireUser(req, res, origin, { csrf: true });
      if (!authenticated) return;
      await storage.revokeSession(authenticated.token);
    }
    sendJson(res, 200, { ok: true }, origin, {
      'Set-Cookie': clearSessionCookies({ isProduction: IS_PRODUCTION, sameSite: COOKIE_SAME_SITE }),
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/logout-all') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    await storage.revokeUserSessions(authenticated.user.id);
    sendJson(res, 200, { ok: true }, origin, {
      'Set-Cookie': clearSessionCookies({ isProduction: IS_PRODUCTION, sameSite: COOKIE_SAME_SITE }),
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/progress') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return;
    sendJson(res, 200, { progress: await conceptProgressMap(authenticated.user.id) }, origin);
    return;
  }

  if (req.method === 'PATCH' && url.pathname === '/api/progress') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    if (!await consumeRateLimit(req, res, origin, LEARNER_WRITE_RATE_LIMITER, {
      prefix: 'learner-write',
      limit: 120,
      userId: authenticated.user.id,
    })) return;

    const body = await parseBody(req);
    const conceptId = String(body.conceptId || '').trim();
    const status = String(body.status || '').trim();
    const confidence = Number(body.confidence || 0);
    const notes = String(body.notes || '').trim().slice(0, 1000);

    if (!conceptId || conceptId.length > 96 || !SAFE_CONCEPT_ID.test(conceptId)) {
      sendJson(res, 400, { error: 'conceptId must be a valid learning concept slug.' }, origin);
      return;
    }
    if (!PROGRESS_STATUSES.has(status)) {
      sendJson(res, 400, { error: 'Progress status is not valid.' }, origin);
      return;
    }

    const existingConcept = await storage.getConceptProgressItem(authenticated.user.id, conceptId);
    if (!existingConcept) {
      const existingProgress = await storage.getConceptProgress(authenticated.user.id);
      if (Object.keys(existingProgress).length >= MAX_CONCEPT_PROGRESS_RECORDS) {
        sendJson(res, 409, {
          error: 'The concept progress limit for this account has been reached.',
          code: 'progress_limit_reached',
        }, origin);
        return;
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
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/practice-progress') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return;
    sendJson(res, 200, { progress: await practiceProgressMap(authenticated.user.id) }, origin);
    return;
  }

  if (req.method === 'PATCH' && url.pathname === '/api/practice-progress') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    if (!await consumeRateLimit(req, res, origin, LEARNER_WRITE_RATE_LIMITER, {
      prefix: 'learner-write',
      limit: 120,
      userId: authenticated.user.id,
    })) return;
    const body = await parseBody(req);
    const problemId = String(body.problemId || '').trim();
    const canonicalProblem = resolveCanonicalProblem(problemId);
    if (!canonicalProblem) {
      sendJson(res, 422, {
        error: 'Practice progress must reference a problem from the AlgoVista catalog.',
        code: 'unknown_problem',
      }, origin);
      return;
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
      return;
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
        return;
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
    return;
  }

  if (req.method === 'GET' && ['/api/settings', '/api/tutor-profile'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return;
    const tutorProfile = await storage.getTutorProfile(authenticated.user.id);
    sendJson(res, 200, { settings: tutorProfile, tutorProfile }, origin);
    return;
  }

  if (req.method === 'PATCH' && ['/api/settings', '/api/tutor-profile'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    if (!await consumeRateLimit(req, res, origin, LEARNER_WRITE_RATE_LIMITER, {
      prefix: 'learner-write',
      limit: 120,
      userId: authenticated.user.id,
    })) return;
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
    return;
  }

  if (req.method === 'POST' && ['/api/tutor/v1/turn', '/api/tutor/v2/turn'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    const user = authenticated.user;
    const quotaChecks = [];
    const ipQuota = await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'tutor-ip',
      limit: 60,
    });
    if (!ipQuota) return;
    quotaChecks.push(ipQuota);
    const accountQuota = await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'tutor-account',
      limit: 30,
      userId: user.id,
    });
    if (!accountQuota) return;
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
        return;
      }
      const canonicalProblem = resolveCanonicalProblem(body.context.problem);
      if (!canonicalProblem) {
        sendJson(res, 422, {
          error: 'That practice problem is not available to the tutor.',
          code: 'unknown_problem_id',
          requestId,
        }, origin);
        return;
      }

      const language = String(body.context.execution?.language || 'javascript').trim().toLowerCase();
      if (!PRACTICE_LANGUAGES.has(language)) {
        sendJson(res, 400, {
          error: 'The selected programming language is not supported.',
          code: 'unsupported_language',
          requestId,
        }, origin);
        return;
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
        return;
      }
      sendJson(res, 500, {
        error: 'The tutor could not complete this request.',
        code: 'tutor_unavailable',
        requestId,
      }, origin);
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/coach/adaptation') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return;
    sendJson(res, 200, { adaptation: await storage.getCoachingSummary(authenticated.user.id) }, origin);
    return;
  }

  if (req.method === 'POST' && ['/api/coach/feedback', '/api/coach/transfer-outcome'].includes(url.pathname)) {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    const body = await parseBody(req);
    const transfer = url.pathname.endsWith('transfer-outcome');
    const allowedOutcomes = transfer
      ? new Set(['independent', 'guided', 'unsolved'])
      : new Set(['helpful', 'unhelpful']);
    if (!allowedOutcomes.has(body.outcome)) {
      sendJson(res, 400, { error: 'The coaching outcome is invalid.', code: 'invalid_coaching_outcome' }, origin);
      return;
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
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/coach') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return;
    const body = await parseBody(req);
    const message = String(body.message || '').trim();
    if (message.length < 2) {
      sendJson(res, 400, { error: 'Ask the coach a real question.' }, origin);
      return;
    }
    if (message.length > 2000) {
      sendJson(res, 413, { error: 'Coach questions must be 2000 characters or fewer.' }, origin);
      return;
    }

    if (isCoachGreeting(message)) {
      sendJson(res, 200, {
        provider: 'coach-guidance',
        model: null,
        reply: 'Hi! Pick a DSA concept or ask me a specific question. I can explain the intuition, trace an example, review complexity, or quiz you.',
        coachRevision: COACH_REVISION,
        usage: null,
      }, origin);
      return;
    }

    if (!await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'coach-ip',
      limit: 60,
    })) return;
    if (!await consumeRateLimit(req, res, origin, TUTOR_RATE_LIMITER, {
      prefix: 'coach-account',
      limit: 30,
      userId: authenticated.user.id,
    })) return;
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
    return;
  }

  sendJson(res, 404, { error: 'API route not found.' }, origin);
}

function serveStatic(req, res, url, origin) {
  const isHead = req.method === 'HEAD';
  if ((req.method !== 'GET' && !isHead) || !fs.existsSync(BUILD_DIR)) {
    sendJson(res, 404, { error: 'Not found.' }, origin);
    return;
  }

  const requestedPath = url.pathname === '/' ? '/index.html' : url.pathname;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(requestedPath);
  } catch {
    sendJson(res, 400, { error: 'Request path is not valid.', code: 'invalid_path' }, origin);
    return;
  }
  const safePath = path.normalize(decodedPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(BUILD_DIR, safePath);

  if (!filePath.startsWith(BUILD_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(BUILD_DIR, 'index.html');
  }

  const ext = path.extname(filePath);
  const type = {
    '.html': 'text/html',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.zip': 'application/zip',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml',
    '.ttf': 'font/ttf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.wasm': 'application/wasm',
  }[ext] || 'application/octet-stream';

  const isHashedAsset = filePath.startsWith(path.join(BUILD_DIR, 'assets') + path.sep)
    && /-[A-Za-z0-9_-]{6,}\.[^.]+$/.test(path.basename(filePath));
  const headers = {
    'Content-Type': type,
    'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...productionSecurityHeaders(IS_PRODUCTION),
    ...(path.basename(filePath) === 'testRunnerWorker.js'
      ? practiceRunnerSecurityHeaders(IS_PRODUCTION)
      : {}),
    ...(path.basename(filePath) === 'pythonRunnerWorker.js'
      ? pythonRunnerSecurityHeaders(IS_PRODUCTION)
      : {}),
    ...corsHeaders(origin, ALLOWED_ORIGINS),
  };
  res.writeHead(200, headers);
  if (isHead) {
    res.end();
    return;
  }

  const source = fs.createReadStream(filePath);
  pipeline(source, res, (error) => {
    if (error && !res.destroyed) res.destroy(error);
  });
}

async function requestHandler(req, res) {
  const origin = req.headers.origin || '';
  const requestId = crypto.randomUUID();
  res.setHeader('X-Request-Id', requestId);

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const requestProto = forwardedProto || (req.socket.encrypted ? 'https' : 'http');
  const sameOrigin = origin && req.headers.host
    ? normalizeOrigin(origin) === normalizeOrigin(`${requestProto}://${req.headers.host}`)
    : false;
  if (origin && !sameOrigin && !isOriginAllowed(origin, ALLOWED_ORIGINS)) {
    sendJson(res, 403, { error: 'Origin is not allowed.' }, '');
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      ...productionSecurityHeaders(IS_PRODUCTION),
      ...corsHeaders(origin, ALLOWED_ORIGINS),
    });
    res.end();
    return;
  }

  let url;
  try {
    url = new URL(req.url, 'http://algovista.invalid');
  } catch {
    sendJson(res, 400, { error: 'Request target is not valid.', code: 'invalid_request_target', requestId }, origin);
    return;
  }

  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  if (url.pathname.startsWith('/api/') && isMutation) {
    const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    const trustedCrossSite = fetchSite === 'cross-site' && isOriginAllowed(origin, ALLOWED_ORIGINS);
    if (!origin || (fetchSite === 'cross-site' && !trustedCrossSite)) {
      sendJson(res, 403, {
        error: 'A trusted browser origin is required for this request.',
        code: 'untrusted_request_origin',
        requestId,
      }, origin);
      return;
    }
  }

  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url, origin, requestId);
      return;
    }
    serveStatic(req, res, url, origin);
  } catch (error) {
    const safeStatus = error instanceof StorageValidationError
      ? 400
      : error instanceof StorageConflictError
        ? 409
        : error instanceof PasswordHashCapacityError
          ? 503
          : Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
            ? error.status
            : 500;
    const safeMessage = safeStatus === 500 ? 'The server could not complete this request.' : error.message;
    const extraHeaders = error?.code === 'password_service_busy' ? { 'Retry-After': '2' } : {};
    sendJson(
      res,
      safeStatus,
      { error: safeMessage, code: error?.code || 'server_error', requestId },
      origin,
      extraHeaders
    );
  }
}

const server = http.createServer(requestHandler);

server.headersTimeout = 15_000;
server.requestTimeout = 45_000;
server.keepAliveTimeout = 5_000;
server.maxRequestsPerSocket = 1_000;

let runtimeInitialization;

async function initializeRuntime() {
  if (!runtimeInitialization) {
    runtimeInitialization = Promise.all([storage.initialize(), getDummyPasswordHash()])
      .catch((error) => {
        runtimeInitialization = undefined;
        throw error;
      });
  }
  await runtimeInitialization;
}

async function startServer({ port = PORT, host = HOST } = {}) {
  await initializeRuntime();
  return new Promise((resolve, reject) => {
    const onError = (error) => reject(error);
    server.once('error', onError);
    server.listen(port, host, () => {
      server.off('error', onError);
      console.log(`AlgoVista backend running on http://${host}:${port}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`AlgoVista backend failed to start: ${error.message}`);
    process.exit(1);
  });
  const shutdown = () => {
    server.close(async () => {
      await storage.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

module.exports = {
  initializeRuntime,
  requestHandler,
  server,
  startServer,
};
