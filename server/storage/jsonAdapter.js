'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  StorageConflictError,
  StorageCorruptionError,
  StorageError,
  StorageNotFoundError,
} = require('./errors');
const {
  JSON_SCHEMA_VERSION,
  FILE_MODE,
  LOCK_STALE_MS,
  LOCK_ATTEMPTS,
  clone,
  normalizeJsonState,
  emptyJsonState,
  delay,
} = require('./jsonState');

class JsonStorageAdapter {
  constructor({ filePath, maxFileBytes = 32 * 1024 * 1024 } = {}) {
    if (!filePath || typeof filePath !== 'string') {
      throw new StorageError('A local database file path is required.', 'invalid_json_storage_path');
    }
    this.kind = 'json';
    if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1024 || maxFileBytes > 512 * 1024 * 1024) {
      throw new StorageError('maxFileBytes is not valid.', 'invalid_json_storage_limit');
    }
    this.filePath = path.resolve(filePath);
    this.directory = path.dirname(this.filePath);
    this.lockPath = `${this.filePath}.lock`;
    this.maxFileBytes = maxFileBytes;
    this.queue = Promise.resolve();
    this.initializePromise = null;
  }

  enqueue(operation) {
    const current = this.queue.then(operation, operation);
    this.queue = current.catch(() => {});
    return current;
  }

  async acquireLock() {
    for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt += 1) {
      try {
        const handle = await fs.promises.open(this.lockPath, 'wx', FILE_MODE);
        await handle.writeFile(`${process.pid}\n`, 'utf8');
        return handle;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        try {
          const stat = await fs.promises.stat(this.lockPath);
          if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
            await fs.promises.unlink(this.lockPath);
            continue;
          }
        } catch (statError) {
          if (statError.code === 'ENOENT') continue;
          throw statError;
        }
        await delay(Math.min(40, 4 + attempt));
      }
    }
    throw new StorageError('The local database is busy.', 'json_storage_busy');
  }

  async releaseLock(handle) {
    try {
      await handle.close();
    } finally {
      await fs.promises.unlink(this.lockPath).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
  }

  async readState() {
    let raw;
    try {
      const stat = await fs.promises.stat(this.filePath);
      if (!stat.isFile() || stat.size > this.maxFileBytes) {
        throw new StorageCorruptionError('The local database file is not safe to read.');
      }
      raw = await fs.promises.readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return emptyJsonState();
      throw error;
    }
    try {
      return normalizeJsonState(JSON.parse(raw));
    } catch (error) {
      if (error instanceof StorageCorruptionError) throw error;
      throw new StorageCorruptionError('The local database is not valid JSON.', 'storage_corruption', { cause: error });
    }
  }

  async atomicWrite(state) {
    const serialized = `${JSON.stringify(normalizeJsonState(state), null, 2)}\n`;
    const temporaryPath = path.join(
      this.directory,
      `.${path.basename(this.filePath)}.${process.pid}.${crypto.randomUUID()}.tmp`
    );
    let handle;
    try {
      handle = await fs.promises.open(temporaryPath, 'wx', FILE_MODE);
      await handle.writeFile(serialized, 'utf8');
      await handle.sync();
      await handle.close();
      handle = null;
      await fs.promises.rename(temporaryPath, this.filePath);
      await fs.promises.chmod(this.filePath, FILE_MODE);

      // Persist the directory entry where the platform supports it.
      let directoryHandle;
      try {
        directoryHandle = await fs.promises.open(this.directory, 'r');
        await directoryHandle.sync();
      } catch (error) {
        if (!['EINVAL', 'ENOTSUP', 'EPERM', 'EISDIR'].includes(error.code)) throw error;
      } finally {
        if (directoryHandle) await directoryHandle.close();
      }
    } finally {
      if (handle) await handle.close().catch(() => {});
      await fs.promises.unlink(temporaryPath).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
  }

  async initialize() {
    if (!this.initializePromise) {
      this.initializePromise = this.enqueue(async () => {
        await fs.promises.mkdir(this.directory, { recursive: true, mode: 0o700 });
        const lock = await this.acquireLock();
        try {
          const state = await this.readState();
          await this.atomicWrite(state);
        } finally {
          await this.releaseLock(lock);
        }
      });
    }
    await this.initializePromise;
    return this;
  }

  async ready() {
    await this.initialize();
  }

  async read(operation) {
    await this.ready();
    await this.queue;
    return operation(await this.readState());
  }

  async update(operation) {
    await this.ready();
    return this.enqueue(async () => {
      const lock = await this.acquireLock();
      try {
        const state = await this.readState();
        const result = await operation(state);
        await this.atomicWrite(state);
        return clone(result);
      } finally {
        await this.releaseLock(lock);
      }
    });
  }

  async insertUser(user) {
    return this.update((state) => {
      if (state.users.some((item) => item.id === user.id || item.email === user.email)) {
        throw new StorageConflictError('A user with this id or email already exists.', 'user_conflict');
      }
      state.users.push(clone(user));
      return user;
    });
  }

  async findUserByEmail(email) {
    return this.read((state) => clone(state.users.find((user) => user.email === email) || null));
  }

  async findUserById(userId) {
    return this.read((state) => clone(state.users.find((user) => user.id === userId) || null));
  }

  async updateUserPasswordHash(userId, passwordHash, updatedAt) {
    return this.update((state) => {
      const user = state.users.find((item) => item.id === userId);
      if (!user) return null;
      user.passwordHash = passwordHash;
      user.updatedAt = updatedAt;
      return user;
    });
  }

  async insertSession(session) {
    return this.update((state) => {
      if (!state.users.some((user) => user.id === session.userId)) {
        throw new StorageNotFoundError('The session user does not exist.', 'user_not_found');
      }
      if (state.sessions.some((item) => item.tokenDigest === session.tokenDigest)) {
        throw new StorageConflictError('The session already exists.', 'session_conflict');
      }
      state.sessions.push(clone(session));
      return session;
    });
  }

  async findSessionByTokenDigest(tokenDigest) {
    return this.read((state) => clone(
      state.sessions.find((session) => session.tokenDigest === tokenDigest) || null
    ));
  }

  async revokeSession(tokenDigest, revokedAt) {
    return this.update((state) => {
      const session = state.sessions.find((item) => item.tokenDigest === tokenDigest);
      if (!session || session.revokedAt) return false;
      session.revokedAt = revokedAt;
      return true;
    });
  }

  async updateSessionCsrfDigest(tokenDigest, expectedCsrfDigest, csrfDigest, now) {
    return this.update((state) => {
      const session = state.sessions.find((item) => item.tokenDigest === tokenDigest);
      if (
        !session ||
        session.revokedAt ||
        session.csrfDigest !== expectedCsrfDigest ||
        new Date(session.expiresAt).getTime() <= new Date(now).getTime()
      ) return false;
      session.csrfDigest = csrfDigest;
      return true;
    });
  }

  async revokeUserSessions(userId, exceptDigest, revokedAt) {
    return this.update((state) => {
      let count = 0;
      for (const session of state.sessions) {
        if (session.userId !== userId || session.revokedAt || session.tokenDigest === exceptDigest) continue;
        session.revokedAt = revokedAt;
        count += 1;
      }
      return count;
    });
  }

  async deleteExpiredSessions(now) {
    return this.update((state) => {
      const before = state.sessions.length;
      const timestamp = new Date(now).getTime();
      state.sessions = state.sessions.filter((session) => new Date(session.expiresAt).getTime() > timestamp);
      return before - state.sessions.length;
    });
  }

  async listConceptProgress(userId) {
    return this.read((state) => clone(
      state.conceptProgress
        .filter((entry) => entry.userId === userId)
        .sort((left, right) => left.conceptId.localeCompare(right.conceptId))
    ));
  }

  async findConceptProgress(userId, conceptId) {
    return this.read((state) => clone(
      state.conceptProgress.find((entry) => (
        entry.userId === userId && entry.conceptId === conceptId
      )) || null
    ));
  }

  async upsertConceptProgress(progress) {
    return this.update((state) => {
      if (!state.users.some((user) => user.id === progress.userId)) {
        throw new StorageNotFoundError('The progress user does not exist.', 'user_not_found');
      }
      const existing = state.conceptProgress.find((entry) => (
        entry.userId === progress.userId && entry.conceptId === progress.conceptId
      ));
      if (existing) {
        existing.status = progress.status;
        existing.confidence = progress.confidence;
        existing.notes = progress.notes;
        existing.updatedAt = progress.updatedAt;
        return existing;
      }
      state.conceptProgress.push(clone(progress));
      return progress;
    });
  }

  async listPracticeProgress(userId) {
    return this.read((state) => clone(
      state.practiceProgress
        .filter((entry) => entry.userId === userId)
        .sort((left, right) => (
          left.problemId.localeCompare(right.problemId) || left.language.localeCompare(right.language)
        ))
    ));
  }

  async findPracticeProgress(userId, problemId, language) {
    return this.read((state) => clone(
      state.practiceProgress.find((entry) => (
        entry.userId === userId &&
        entry.problemId === problemId &&
        entry.language === language
      )) || null
    ));
  }

  async upsertPracticeProgress(progress) {
    return this.update((state) => {
      if (!state.users.some((user) => user.id === progress.userId)) {
        throw new StorageNotFoundError('The practice user does not exist.', 'user_not_found');
      }
      const existing = state.practiceProgress.find((entry) => (
        entry.userId === progress.userId &&
        entry.problemId === progress.problemId &&
        entry.language === progress.language
      ));
      if (existing) {
        const createdAt = existing.createdAt;
        Object.assign(existing, clone(progress), { createdAt });
        return existing;
      }
      state.practiceProgress.push(clone(progress));
      return progress;
    });
  }

  async findTutorProfile(userId) {
    return this.read((state) => clone(
      state.tutorProfiles.find((profile) => profile.userId === userId) || null
    ));
  }

  async upsertTutorProfile(profile) {
    return this.update((state) => {
      if (!state.users.some((user) => user.id === profile.userId)) {
        throw new StorageNotFoundError('The tutor profile user does not exist.', 'user_not_found');
      }
      const existing = state.tutorProfiles.find((item) => item.userId === profile.userId);
      if (existing) {
        const createdAt = existing.createdAt;
        Object.assign(existing, clone(profile), { createdAt });
        return existing;
      }
      state.tutorProfiles.push(clone(profile));
      return profile;
    });
  }

  async insertCoachingEvent(event) {
    return this.update((state) => {
      state.coachingEvents.push(clone(event));
      return event;
    });
  }

  async listCoachingEvents(userId) {
    return this.read((state) => clone(state.coachingEvents.filter((event) => event.userId === userId)));
  }

  async healthCheck() {
    return this.read((state) => ({
      ok: true,
      kind: this.kind,
      schemaVersion: state.schemaVersion,
    }));
  }

  // Rate limits and the answer cache stay in memory for the local adapter:
  // it serves one process, and none of this needs to survive a restart.
  async incrementRateLimit(keyDigest, now, windowMs) {
    this.rateLimits ||= new Map();
    if (this.rateLimits.size > 50_000) {
      for (const [k, v] of this.rateLimits) if (v.resetAt <= now) this.rateLimits.delete(k);
    }
    const current = this.rateLimits.get(keyDigest);
    const entry = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    entry.count += 1;
    this.rateLimits.set(keyDigest, entry);
    return { count: entry.count, resetAt: entry.resetAt };
  }

  async findCachedAnswer(keyDigest, now) {
    const hit = this.answerCache?.get(keyDigest);
    if (!hit || hit.expiresAt <= now) return null;
    hit.hits += 1;
    return JSON.parse(hit.text);
  }

  async storeCachedAnswer(keyDigest, text, expiresAt) {
    this.answerCache ||= new Map();
    if (this.answerCache.size >= 2000) this.answerCache.delete(this.answerCache.keys().next().value);
    this.answerCache.set(keyDigest, { text, expiresAt, hits: 0 });
  }

  async close() {
    await this.queue;
  }
}

module.exports = {
  JSON_SCHEMA_VERSION,
  JsonStorageAdapter,
  emptyJsonState,
  normalizeJsonState,
};
