# AlgoVista

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=fff)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=node.js&logoColor=fff)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-production-4169E1?logo=postgresql&logoColor=fff)
[![Live application](https://img.shields.io/badge/live%20app-Vercel-000?logo=vercel)](https://algovista-seven.vercel.app/)

## Live demo

**[Launch AlgoVista →](https://algovista-seven.vercel.app/)**

Sign in to use synced progress and the live AI coach. Lessons, visualizations, and practice tools are available from the same deployment.

**AlgoVista is a visual, full-stack DSA learning platform that connects understanding, simulation, deliberate practice, failure diagnosis, and personalized coaching.**

The product is designed around a learning loop, not a problem counter:

1. Build a mental model in a detailed concept lesson.
2. Predict the next state before revealing it.
3. Manipulate the idea in an interactive simulator.
4. Transfer the pattern to an interview problem.
5. Inspect the first failed state, revise, and review later.

![AlgoVista dashboard](docs/assets/algovista-dashboard.svg)

## Product experience

### Visual concept learning

- A guided beginner-to-advanced curriculum with 100+ concept checkpoints.
- Eighteen interactive modules spanning linear structures, trees, heaps, hashing, tries, graphs, shortest paths, searching, and sorting.
- Lessons connect the invariant, a worked trace, complexity, retrieval questions, interview prompts, and the relevant simulator.
- Searchable concept phases and keyboard-accessible controls make it easier to enter at the right level.

![DSA learning path](docs/assets/dsa-path.jpg)

### Practice command center

- A curated 150-problem interview deck with topic, difficulty, status, bookmark, and review filters.
- Daily recommendations, mastery evidence, review queues, Story Mode, progressive hints, submission history, and transferable local progress.
- A resizable code workspace with language-specific drafts, keyboard controls, run/submit states, and a resilient text-editor fallback.
- Test diagnostics identify the first mismatching index or field, compare actual and expected structures, classify likely causes, and suggest the next debugging experiment.
- Contextual tutoring modes include Socratic, Debug, Dry run, Quiz, Complexity, and Review.

![Practice command center](docs/assets/practice-command-center.svg)

The language selector provides starter templates and drafts for JavaScript, TypeScript, Python, Java, C++, C, C#, Go, Rust, Kotlin, and Swift. **JavaScript and Python 3 run and are judged in the browser** (Python through Pyodide, served from the app itself). Other languages are editing mode until a server-side judge is connected.

**Run** checks 10 visible tests per problem. **Submit** adds 40 hidden tests and one large speed test that separates O(n) from O(n²) solutions. Problems whose answer can come in any order, or that have several valid answers, accept every correct form. Every expected answer is cross-checked against an independent brute-force solution, and every Python reference solution is checked against the same tests. See [the judge README](src/pages/practice/judge/README.md).

### Failure-first feedback

A failed case is treated as a learning event. AlgoVista shows:

- the verdict and smallest visible failing case;
- the first structural divergence between the learner's value and the expected value;
- a likely failure category such as boundary, state update, early termination, or invariant;
- a focused experiment to run next; and
- an authenticated “Explain this failure” tutor handoff using bounded evidence.

### Step-by-step tracing of your own code

Every practice problem has a **Trace** tab that runs your own JavaScript or Python on any test case and replays it line by line: arrays with pointer arrows, DP tables, hash maps, linked lists and trees are drawn as they change, along with the call stack and the recursion tree. When an answer is wrong, AlgoVista traces a correct solution on the same input and points to the first variable whose value departs from it, the line that wrote it, or the repeated state that makes a loop endless. See [the tracer README](src/pages/practice/trace/README.md).

### Learning tools on every problem

- **Explain it.** A four-step depth control on every problem: *I'm new* (plain words and a picture), *Intuition* (why the technique fits), *Step by step*, and *Interview-ready* (invariant, complexity, edge cases and a 30-second script to say out loud). The chosen depth is remembered.
- **Build it yourself.** The reference solution with one key line hidden. Your line is judged by running the real tests, so any correct line passes. Works in JavaScript and Python.
- **Speed lab.** Runs your code on inputs that double in size, plots time against O(n), O(n log n) and O(n²) on log scales, estimates the growth rate, and compares it with the target (optionally next to the reference solution).
- **Placement check** on the beginner path: ten questions that place you at the right section of the map.

### Interview training (`/train`)

- **Pattern drill.** You see only a problem statement and pick the technique, the data structure and the target complexity. Every one of the 150 problems is mapped to one of 36 techniques; wrong options are drawn from the techniques people confuse, and later rounds lean towards the ones you miss.
- **Spaced review.** Each solve schedules the problem again with an SM-2 style interval based on what happened: alone and quickly pushes it out, hints bring it back sooner, a failed review resets it to tomorrow. The schedule is synced to your account (`review_ease`, `review_interval_days`).
- **Mock interview.** Explain your approach, complexity and edge cases first, then code against a clock. Hints and failed submissions cost points. The report scores communication, correctness, complexity and edge cases out of 100, with a hire/no-hire verdict.
- **Mistakes.** Every failed submission is kept with the case it failed on and your code. Replay the case ("what should this return?"), note what went wrong, and it closes itself when you later pass.
- **Mastery map.** For each technique: how far your evidence goes (seen, with help, alone, recalled later, under time), whether it is interview-ready, and the next problem to do.


Learners can step, play, pause, reset, change speed, and inspect algorithm state in visual labs. The lesson and simulator share vocabulary so the visualization reinforces the same invariant instead of becoming a disconnected animation.

Turn on **Predict before each step** in the sorting, binary search, Dijkstra, Bellman-Ford, quick sort and merge sort labs: before each step you are asked what happens next (does this pair swap, which half does the search keep, which node is settled next), and your answer is scored before the step is shown.

![Simulator workspace](docs/assets/simulator-workspace.svg)

### Authenticated AI coaching

AI coaching is available only after sign-in. Provider credentials remain on the server; the browser authenticates with an opaque `HttpOnly` session cookie and sends a CSRF token for mutations.

The backend grounds practice tutoring in AlgoVista's canonical problem catalog and the signed-in learner's bounded profile. Complete solutions and hidden tests are withheld by policy. Sharing editor code and prior practice questions requires separate, explicit consent; AlgoVista does not store tutor conversations or raw code in the learner profile.

When no model provider is configured, authenticated learners receive a deterministic local tutor response with the same structured contract. Guests can still use lessons, simulations, and local practice, but AI controls remain locked rather than silently calling a model.

![AI coach](docs/assets/ai-coach.jpg)

## Dedicated tutor model or model API?

AlgoVista currently uses a **dedicated tutoring orchestration layer over a replaceable model provider**. This is the stronger option at this stage than training a foundation model from scratch:

- AlgoVista owns the pedagogy, canonical content, privacy boundary, response schema, hint policy, mastery signals, and evaluations.
- The underlying model can be upgraded or replaced without rewriting the learning product.
- Deterministic visual diagnostics and progress events remain authoritative; model output is advisory.
- The system can collect quality measurements before committing to an expensive training path.

A later fine-tuned tutor may be useful for tone, misconception classification, or response structure, but only after there is a consented, de-identified, high-quality dataset and repeatable safety/learning evaluations. Training a general DSA model from scratch is not required to deliver personalized tutoring and would add substantial cost and risk.


**How the tutor stays useful on a free tier**

- **Hint ladder.** Hints come one rung at a time: *nudge* (where to look), *question* (leading toward the technique), *key line* (the exact line or variable), *pseudocode* (plain steps, never runnable code). The server will not skip a rung, and never gives a full solution.
- **Grounded in your run.** With your consent, the tutor receives one sentence from the tracer: the first variable where your code differs from a correct solution. Your code itself stays private unless you share it.
- **Server-owned problem facts.** Statements, techniques, hints and complexity targets for all 150 problems are generated into `server/tutor/problemKnowledge.json` (`npm run tutor:knowledge`; CI checks it is current) and unlocked rung by rung, so the model cannot leak the technique on the first hint.
- **Limits that hold on serverless.** Rate limits for sign-in, writes and AI are counted in Postgres, shared by every instance (keys are stored only as digests). Each learner has a daily AI allowance and the site has a daily cap; past either, the built-in tutor answers instead of an error.
- **Answer cache.** Answers to questions that carry nothing personal (no code, no history) are cached for 7 days, so a repeated question costs no AI call.

### Adaptive tutor v2

`POST /api/tutor/v2/turn` extends the stable v1 contract with opaque coaching session and attempt identifiers, consumed hint levels, and a learning objective. Responses add a bounded misconception diagnosis, teaching intervention, understanding check, and recommended follow-up. The v1 endpoint remains available during migration.

External retrieval records fail closed unless they carry a license, source URL, revision, and an explicit `grounding` or `evaluation` permitted use. No scraped LeetCode statements, submissions, editorials, or hidden tests are bundled. Model-improvement examples require separate active consent, are de-identified into quarantine, and are excluded from exports until approved; revoked records are excluded from subsequent exports.

## Full-stack architecture

```text
Browser (React + Vite)
  ├─ guest lessons, simulations, drafts and portable local progress
  └─ same-origin /api requests with HttpOnly session cookie + CSRF token
                         │
                         ▼
Node.js application server
  ├─ authentication, sessions, origin checks and rate limits
  ├─ concept/practice progress and bounded tutor profiles
  ├─ canonical tutoring policy and deterministic fallback
  ├─ production static asset serving
  ├──────────────────────────► managed PostgreSQL
  └──────────────────────────► replaceable AI provider (optional)
```

Production uses PostgreSQL with idempotent transactional migrations for users, revocable sessions, concept progress, language-specific practice evidence, and tutor preferences. Local development uses an atomic private JSON adapter when `DATABASE_URL` is absent.

Raw session and CSRF secrets are not stored in the database. Passwords are hashed with Argon2id on Node 24; supported legacy PBKDF2 hashes are upgraded after a successful login.

See [SECURITY.md](SECURITY.md) for trust boundaries, controls, deployment requirements, and known limitations. Security is an ongoing process; this repository does not claim a literal guarantee of zero vulnerabilities.

## Tech stack

- React 19 and React Router 7
- Vite 8 and Vitest 4
- Feature-scoped CSS with responsive, reduced-motion, focus, and high-contrast considerations
- Node.js 24 built-in HTTP/crypto APIs
- PostgreSQL through `pg` in production
- Atomic JSON repository for local development
- Provider-neutral, OpenAI-compatible tutor adapter

## Local setup

Prerequisite: Node.js 24.14.x (the supported engine is declared in `package.json`).

```bash
npm ci
cp server/.env.example server/.env
```

Start the API in one terminal:

```bash
npm run backend
```

Start Vite in a second terminal:

```bash
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The API and health endpoint are available at [http://127.0.0.1:8787](http://127.0.0.1:8787) and [http://127.0.0.1:8787/api/health](http://127.0.0.1:8787/api/health). Vite proxies `/api` to the backend, so no browser API-base setting is needed locally.

The local database defaults to `server/data/db.json` and is gitignored. Set a dedicated `LOCAL_DATABASE_PATH` when running parallel local instances.

To enable the live provider, put the key only in `server/.env`:

```env
AI_TUTOR_OFFLINE=false
GEMINI_API_KEY=replace_with_your_server_side_key
AI_PROVIDER_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_PROVIDER_MODEL=gemini-3.6-flash
```

Leave the key empty or set `AI_TUTOR_OFFLINE=true` to exercise the deterministic authenticated tutor. Never put provider keys in a `VITE_*` variable: Vite variables are shipped to every browser.

## Important environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string; required whenever `NODE_ENV=production` |
| `LOCAL_DATABASE_PATH` | Atomic JSON database used only when `DATABASE_URL` is absent |
| `SESSION_DIGEST_PEPPER` | Server secret used when digesting session material |
| `CSRF_DIGEST_PEPPER` | Independent server secret for CSRF material |
| `RATE_LIMIT_PEPPER` | Independent secret for privacy-preserving rate-limit identities |
| `SESSION_TTL_DAYS` | Revocable session lifetime; defaults to seven days |
| `COOKIE_SAME_SITE` | Use `Lax` for the recommended same-origin deployment |
| `TRUST_PROXY` | Trust the platform's forwarding headers; enable only behind a trusted proxy |
| `FRONTEND_ORIGINS` | Exact comma-separated allowlist used only for an intentionally separate frontend |
| `PASSWORD_HASH_CONCURRENCY` | Bounds concurrent memory-hard password work |
| `PASSWORD_HASH_QUEUE_LIMIT` | Fails excess password work closed instead of allowing an unbounded queue |
| `AI_DAILY_REQUEST_LIMIT` | AI answers per learner per day (default 150); past it the built-in tutor answers |
| `AI_GLOBAL_DAILY_LIMIT` | AI provider calls per day for the whole site (default 1000), to stay inside a free tier; past it the built-in tutor answers |
| `AI_PROVIDER_CONCURRENCY` | Maximum simultaneous provider requests |
| `AI_PROVIDER_QUEUE_LIMIT` | Maximum bounded wait queue for provider calls |
| `AI_PROVIDER_TIMEOUT_MS` | Upstream provider deadline |
| `AI_TUTOR_OFFLINE` | Forces deterministic tutor mode when `true` |
| `VITE_API_BASE_URL` | Browser-visible API origin for an intentional split deployment; omit for same-origin |

Use long, independently generated production peppers. Do not reuse a provider key, database password, or cookie secret as another secret.

## Production deployment on Vercel

[`vercel.json`](vercel.json) deploys the Vite frontend and the catch-all API function in
[`api/[...path].js`](api/%5B...path%5D.js) on one origin. The function reuses the same
authenticated Node request handler used in local development.

Configure `DATABASE_URL`, independent session/CSRF/rate-limit peppers, and one supported
server-side model provider key in the Vercel Production environment. Set
`AI_TUTOR_OFFLINE=false` for live model responses. These values must remain server-side;
do not prefix them with `VITE_`.

The same-origin Vercel deployment is the production application. The GitHub Pages URL
redirects to it so existing links open the authenticated application instead of a static-only copy.

The same-origin topology is intentional. A static site on one domain calling an API on another needs `SameSite=None`, exact credentialed CORS, and browser acceptance of third-party cookies; modern privacy controls make that less reliable. Serve authenticated AlgoVista from the Node service (or same-site custom subdomains) for production.

GitHub Pages, Netlify, and Vercel can still host a static guest demo. They cannot provide durable auth, synced progress, or server-side AI without a separately deployed API. The one-shot JavaScript practice worker keeps trusted capabilities closure-private and refuses execution when its runtime isolation checks cannot be established; the Node deployment adds a worker-specific no-network CSP that a generic static host may not provide. This browser boundary remains an educational runner, not a hostile-code judge. Monaco and its workers are bundled from pinned npm packages and served from the application origin, so the professional editor remains compatible with the strict production script policy; the accessible textarea remains a compatibility fallback. Traces of learner and reference code run inside the same sandboxed workers as the judge, so the application page itself still needs no `unsafe-eval`.

## Verification

Everything CI runs, in order:

```bash
npm run lint                  # ESLint, zero warnings allowed
npm run test:ci               # lint, unit + component tests, server tests, judge and tutor checks
npm run judge:verify-python   # all 150 Python solutions against the same judge suites
npm run test:e2e              # real-browser tests (Chrome; Firefox too in CI), incl. axe and 390 px journeys
npm run build && npx -y @lhci/cli@0.15 autorun --config=lighthouserc.cjs   # Lighthouse on the main pages
```

`npm run judge:verify` checks every generated judge suite against independent oracles and confirms that
obviously wrong and cheating programs fail. `npm run tutor:knowledge:check` confirms the tutor's problem
facts match the catalog. Test totals are not hard-coded here; the command output is the source of truth.

Build a static-host artifact with an SPA `404.html` fallback with `npm run build:spa`, and check production
dependencies with `npm run audit:production`.

## Repository map

```text
src/
  components/              auth gates, placement check and reusable learning UI
  context/                 in-memory auth/CSRF and learner state
  data/                    curriculum, lesson content and placement questions
  modules/                 interactive DSA visualizers (+ shared predict-before-you-see)
  pages/
    practice/              problem page, editor, judge, tracer, speed lab, tutor UI
      neetcode150/         the 150 problems, judge suites and Python solutions
      problemDetail/       parts of the problem page
      trace/               step tracer for JavaScript and Python
    simulator/             simulator section content and lazily loaded labs
    train/                 pattern drill, review, mock interview, mistakes, mastery map
public/
  judgeCore.js             shared judge: comparators, validators, object harnesses
  testRunnerWorker.js      sandboxed JavaScript runner
  pythonRunnerWorker.js    Pyodide Python runner
server/
  index.js                 HTTP server, shared helpers and static files
  routes/                  API routes: auth, progress, tutor and coach
  aiTurns.js               AI provider calls and coach/tutor turn helpers
  storage/                 PostgreSQL/JSON repository, migrations, rate limits, answer cache
  tutor/                   tutoring contract, grounding, hint ladder and problem knowledge
  security.js              cookies, CORS/origin checks and security headers
scripts/                   judge generation and verification, tutor knowledge
e2e/                       Playwright tests
api/[...path].js           Vercel serverless entry point for the Node API
vercel.json                same-origin frontend and API deployment
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add a problem.

## Current boundaries and next platform steps

AlgoVista already provides the complete learning flow, durable signed-in profiles, and an authenticated tutor contract. The largest production expansion still required for parity with mature online judges is a separately isolated, quota-controlled judge for non-JavaScript compilation, hidden cases, CPU/memory limits, and hostile-code containment. The browser worker is deliberately not presented as that service.

Other high-value next steps are adding email verification/password reset through a transactional email provider, database backup/restore drills, shared abuse controls, provider-response evaluations, and independent penetration testing before storing high-value production data.

---

<p align="center"><b>AlgoVista — understand the state, then write the code.</b></p>
