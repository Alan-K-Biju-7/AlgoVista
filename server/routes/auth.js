'use strict';

// Health, registration, sign-in, sessions and the current user.
const { getProviderConfig } = require('../aiProvider');
const { getDummyPasswordHash, hashPassword, passwordHashNeedsUpgrade, verifyPassword } = require('../passwords');
const { StorageConflictError } = require('../storage');
const { clearSessionCookies, getSessionTokenFromRequest } = require('../security');
const crypto = require('crypto');

/**
 * Handles this group's routes. Returns true when the request was answered.
 * ctx carries the server's shared helpers and configuration (see index.js).
 */
async function handleAuthRoutes(ctx, req, res, url, origin, _requestId) {
  const {
    AUTH_RATE_LIMITER,
    COACH_REVISION,
    COOKIE_SAME_SITE,
    IS_PRODUCTION,
    authIdentity,
    conceptProgressMap,
    consumeRateLimit,
    createSession,
    getAuthenticatedSession,
    normalizeEmail,
    parseBody,
    publicUser,
    requireUser,
    sendJson,
    sessionCookie,
    storage,
    validateAuthInput,
  } = ctx;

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
    return true;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/register') {
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, { prefix: 'register', limit: 5 })) return true;
    const body = await parseBody(req);
    const validationError = validateAuthInput(body, true);
    if (validationError) {
      sendJson(res, 400, { error: validationError }, origin);
      return true;
    }
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, {
      prefix: 'register-email',
      limit: 3,
      userId: authIdentity(body.email),
    })) return true;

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
        return true;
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
    return true;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/login') {
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, { prefix: 'login', limit: 10 })) return true;
    const body = await parseBody(req);
    const validationError = validateAuthInput(body, false);
    if (validationError) {
      sendJson(res, 400, { error: validationError }, origin);
      return true;
    }
    if (!await consumeRateLimit(req, res, origin, AUTH_RATE_LIMITER, {
      prefix: 'login-email',
      limit: 10,
      userId: authIdentity(body.email),
    })) return true;

    const credential = await storage.findUserCredentialByEmail(normalizeEmail(body.email));
    const password = String(body.password);
    const candidateHash = credential?.passwordHash || await getDummyPasswordHash();
    const valid = await verifyPassword(password, candidateHash);
    if (!credential || !valid) {
      sendJson(res, 401, { error: 'Email or password is incorrect.' }, origin);
      return true;
    }

    if (passwordHashNeedsUpgrade(credential.passwordHash)) {
      await storage.updateUserPasswordHash(credential.id, await hashPassword(password));
    }
    const user = await storage.findUserById(credential.id);
    if (!user) {
      sendJson(res, 401, { error: 'Email or password is incorrect.' }, origin);
      return true;
    }
    const session = await createSession(credential.id);
    sendJson(res, 200, {
      user: publicUser(user),
      csrfToken: session.csrfToken,
      session: { expiresAt: session.session.expiresAt },
      progress: await conceptProgressMap(credential.id),
      tutorProfile: await storage.getTutorProfile(credential.id),
    }, origin, { 'Set-Cookie': sessionCookie(session.token) });
    return true;
  }

  if (req.method === 'GET' && url.pathname === '/api/auth/session') {
    // Cross-site navigation must not expose the session-bound CSRF token.
    if (!origin && String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
      sendJson(res, 403, { error: 'Origin is required for this request.' }, origin);
      return true;
    }
    // A visitor who never signed in is not an error: answering 200 keeps the
    // browser console free of a failed request on every page load. An expired
    // or invalid session cookie still gets 401.
    if (!getSessionTokenFromRequest(req, { isProduction: IS_PRODUCTION })) {
      sendJson(res, 200, { user: null }, origin);
      return true;
    }
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return true;
    const csrfToken = await storage.getSessionCsrfToken(authenticated.token);
    if (!csrfToken) {
      sendJson(res, 401, { error: 'Please log in again.' }, origin);
      return true;
    }
    sendJson(res, 200, {
      user: publicUser(authenticated.user),
      csrfToken,
      session: { expiresAt: authenticated.session.expiresAt },
      progress: await conceptProgressMap(authenticated.user.id),
      tutorProfile: await storage.getTutorProfile(authenticated.user.id),
    }, origin);
    return true;
  }

  if (req.method === 'GET' && url.pathname === '/api/me') {
    const authenticated = await requireUser(req, res, origin);
    if (!authenticated) return true;
    sendJson(res, 200, {
      user: publicUser(authenticated.user),
      progress: await conceptProgressMap(authenticated.user.id),
      tutorProfile: await storage.getTutorProfile(authenticated.user.id),
    }, origin);
    return true;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
    const active = await getAuthenticatedSession(req);
    if (!active.error) {
      const authenticated = await requireUser(req, res, origin, { csrf: true });
      if (!authenticated) return true;
      await storage.revokeSession(authenticated.token);
    }
    sendJson(res, 200, { ok: true }, origin, {
      'Set-Cookie': clearSessionCookies({ isProduction: IS_PRODUCTION, sameSite: COOKIE_SAME_SITE }),
    });
    return true;
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/logout-all') {
    const authenticated = await requireUser(req, res, origin, { csrf: true });
    if (!authenticated) return true;
    await storage.revokeUserSessions(authenticated.user.id);
    sendJson(res, 200, { ok: true }, origin, {
      'Set-Cookie': clearSessionCookies({ isProduction: IS_PRODUCTION, sameSite: COOKIE_SAME_SITE }),
    });
    return true;
  }


  return false;
}

module.exports = { handleAuthRoutes };
