'use strict';

// AI quota, answer cache and hint ladder through the real HTTP routes, with a
// fake AI provider that counts how often it is called.
process.env.FRONTEND_ORIGINS = 'https://app.algovista.test';
process.env.AI_DAILY_REQUEST_LIMIT = '10';
process.env.AI_GLOBAL_DAILY_LIMIT = '10';
delete process.env.AI_TUTOR_OFFLINE;

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'algovista-quota-'));
process.env.LOCAL_DATABASE_PATH = path.join(directory, 'db.json');

let providerCalls = 0;
let lastPrompt = '';
const provider = http.createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    providerCalls += 1;
    lastPrompt = JSON.parse(body).messages.map((m) => m.content).join('\n');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      model: 'fake-model',
      choices: [{ message: { content: JSON.stringify({
        message: 'Look at where the complement is checked.',
        nextQuestion: 'What is in the map at that moment?',
        nextAction: 'inspect-state',
        hintLevel: 0,
        solutionRevealed: false,
        citations: [],
        masterySignal: { evidence: 'attempted', confidenceDelta: 0 },
        warnings: [],
      }) } }],
    }));
  });
});

const { server } = require('./index');

function turn(question, extra = {}) {
  return {
    version: 2,
    question,
    mode: 'debug',
    hintLevel: 3,
    context: {
      problem: { id: 'two-sum' },
      execution: { language: 'javascript', verdict: 'wrong-answer', firstMismatch: '`i` first differs on line 3: yours is 1, the reference has 0.' },
      learner: {},
    },
    privacy: { shareCode: false, shareHistory: false, retainConversation: false },
    coachingState: { sessionId: 's1', attemptId: 'a1', consumedHintLevels: [] },
    ...extra,
  };
}

test('cache, per-learner and site-wide daily limits, and the hint ladder', async (t) => {
  await new Promise((resolve) => provider.listen(0, '127.0.0.1', resolve));
  process.env.AI_PROVIDER_API_KEY = 'test-key';
  process.env.AI_PROVIDER_BASE_URL = `http://127.0.0.1:${provider.address().port}`;
  process.env.AI_PROVIDER_MODEL = 'fake-model';
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => provider.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const origin = 'https://app.algovista.test';

  async function signUp(name) {
    const res = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({ name, email: `${name}@example.test`, password: 'a long practice passphrase' }),
    });
    assert.equal(res.status, 201);
    return { cookie: res.headers.get('set-cookie').split(';')[0], csrf: (await res.json()).csrfToken };
  }
  const ask = async (who, body) => {
    const res = await fetch(`${base}/api/tutor/v2/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: who.cookie, 'X-CSRF-Token': who.csrf },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 200);
    return res.json();
  };

  const ana = await signUp('ana');
  const first = await ask(ana, turn('Why does my duplicate case fail?'));
  assert.equal(first.source, 'ai-provider');
  assert.equal(providerCalls, 1);
  // Ladder: hint level 3 was asked for, but nothing was given yet, so rung 0.
  assert.equal(first.tutor.hintLevel, 0);
  assert.match(lastPrompt, /Hint rung 0 \(nudge\)/);
  // Rung 0 grounding withholds the technique.
  assert.doesNotMatch(lastPrompt, /Technique: Hash map lookup/);
  assert.match(lastPrompt, /first differs on line 3/);

  // Same non-personal question again: served from the cache.
  const again = await ask(ana, turn('why does my duplicate case FAIL'));
  assert.equal(again.source, 'ai-cache');
  assert.equal(providerCalls, 1);

  // Higher rung once lower rungs were given: the technique is now grounded.
  await ask(ana, turn('And now?', { coachingState: { sessionId: 's1', attemptId: 'a1', consumedHintLevels: [0] } }));
  assert.match(lastPrompt, /Hint rung 1 \(question\)/);
  assert.match(lastPrompt, /Technique: Hash map lookup/);

  // Sharing code is personal: never cached.
  const withCode = turn('Why does my duplicate case fail?', { privacy: { shareCode: true, shareHistory: false, retainConversation: false } });
  withCode.context.execution.code = 'function solve(nums, target) { return [0, 0]; }';
  assert.equal((await ask(ana, withCode)).source, 'ai-provider');

  // Use up Ana's daily allowance: 10 requests, the cached one included.
  let last;
  for (let i = 0; i < 6; i += 1) last = await ask(ana, turn(`Distinct question number ${i}`));
  assert.equal(last.source, 'ai-provider');
  const over = await ask(ana, turn('One more question after the limit'));
  assert.equal(over.source, 'local-fallback');
  assert.ok(over.tutor.warnings.includes('ai-user-daily-limit'));
  assert.ok(over.tutor.message.length > 20);
  assert.equal(providerCalls, 9);

  // Ben's first question takes the site's 10th AI call; after that the
  // site-wide cap applies to everyone.
  const ben = await signUp('ben');
  assert.equal((await ask(ben, turn('A brand new question from Ben'))).source, 'ai-provider');
  const callsSoFar = providerCalls;
  const siteCapped = await ask(ben, turn('Another new question from Ben'));
  assert.equal(siteCapped.source, 'local-fallback');
  assert.ok(siteCapped.tutor.warnings.includes('ai-site-daily-limit'));
  assert.equal(providerCalls, callsSoFar);
  // Cached answers still work past the cap.
  assert.equal((await ask(ben, turn('Why does my duplicate case fail?'))).source, 'ai-cache');
});
