const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pipeline } = require('stream');
const zlib = require('zlib');
const { boundedEnvironmentInteger } = require('./config');
const {
  PasswordHashCapacityError,
  getDummyPasswordHash,
} = require('./passwords');
const {
  StorageConflictError,
  StorageValidationError,
  createStorage,
} = require('./storage');
const {
  FixedWindowRateLimiter,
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
  normaliseQuestion,
  isCoachGreeting,
  coachReply,
  callTutorProvider,
  canonicalTutorRequest,
  tutorErrorStatus,
  COACH_REVISION,
} = require('./aiTurns');
const { handleAuthRoutes } = require('./routes/auth');
const { handleProgressRoutes } = require('./routes/progress');
const { handleTutorRoutes } = require('./routes/tutor');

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

class HttpError extends Error {
  constructor(message, status = 400, code = 'bad_request') {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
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

// Shared helpers handed to the route modules in ./routes.
const ROUTE_CONTEXT = {
  AI_CACHE_TTL_MS,
  AI_DAILY_REQUEST_LIMIT,
  AUTH_RATE_LIMITER,
  COACH_REVISION,
  COOKIE_SAME_SITE,
  DAILY_AI_RATE_LIMITER,
  HttpError,
  IS_PRODUCTION,
  LEARNER_WRITE_RATE_LIMITER,
  MAX_CONCEPT_PROGRESS_RECORDS,
  MAX_PRACTICE_PROGRESS_RECORDS,
  PRACTICE_LANGUAGES,
  PROGRESS_STATUSES,
  SAFE_CONCEPT_ID,
  TUTOR_RATE_LIMITER,
  authIdentity,
  callTutorProvider,
  canonicalTutorRequest,
  coachReply,
  conceptProgressMap,
  consumeRateLimit,
  countRateLimit,
  createSession,
  getAuthenticatedSession,
  isCoachGreeting,
  normaliseQuestion,
  normalizeEmail,
  parseBody,
  practiceProgressMap,
  publicUser,
  requireUser,
  sendJson,
  sessionCookie,
  storage,
  takeGlobalAiSlot,
  tutorErrorStatus,
  validateAuthInput,
};

const ROUTES = [handleAuthRoutes, handleProgressRoutes, handleTutorRoutes];

async function handleApi(req, res, url, origin, requestId) {
  for (const route of ROUTES) {
    if (await route(ROUTE_CONTEXT, req, res, url, origin, requestId)) return;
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
  const encoding = compressible(type) ? preferredEncoding(req.headers['accept-encoding']) : null;
  if (encoding) {
    headers.Vary = 'Accept-Encoding';
    headers['Content-Encoding'] = encoding;
  }
  res.writeHead(200, headers);
  if (isHead) {
    res.end();
    return;
  }
  if (encoding) {
    sendCompressed(res, filePath, encoding);
    return;
  }

  const source = fs.createReadStream(filePath);
  pipeline(source, res, (error) => {
    if (error && !res.destroyed) res.destroy(error);
  });
}

// Text assets are compressed once and kept in memory (keyed by path, size and
// modification time); very large files are compressed as they stream.
const COMPRESSED_CACHE = new Map();
const COMPRESSED_CACHE_LIMIT = 64 * 1024 * 1024;
const STREAM_COMPRESS_OVER = 4 * 1024 * 1024;
let compressedCacheBytes = 0;

function compressible(type) {
  return /^(text\/|application\/(javascript|json|wasm)|image\/svg)/.test(type);
}

function preferredEncoding(acceptEncoding = '') {
  const accepted = String(acceptEncoding).toLowerCase();
  if (/\bbr\b/.test(accepted)) return 'br';
  if (/\bgzip\b/.test(accepted)) return 'gzip';
  return null;
}

function sendCompressed(res, filePath, encoding) {
  const fail = (error) => { if (error && !res.destroyed) res.destroy(error); };
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (error) {
    fail(error);
    return;
  }
  const make = () => (encoding === 'br'
    ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: stat.size > STREAM_COMPRESS_OVER ? 4 : 9 } })
    : zlib.createGzip({ level: stat.size > STREAM_COMPRESS_OVER ? 6 : 9 }));
  if (stat.size > STREAM_COMPRESS_OVER) {
    pipeline(fs.createReadStream(filePath), make(), res, fail);
    return;
  }
  const key = `${encoding}:${filePath}:${stat.size}:${stat.mtimeMs}`;
  const cached = COMPRESSED_CACHE.get(key);
  if (cached) {
    res.end(cached);
    return;
  }
  const chunks = [];
  const compressor = make();
  compressor.on('data', (chunk) => chunks.push(chunk));
  compressor.on('end', () => {
    const body = Buffer.concat(chunks);
    if (compressedCacheBytes + body.length <= COMPRESSED_CACHE_LIMIT) {
      COMPRESSED_CACHE.set(key, body);
      compressedCacheBytes += body.length;
    }
    res.end(body);
  });
  pipeline(fs.createReadStream(filePath), compressor, (error) => fail(error));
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
