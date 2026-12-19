// Runs Python solutions in public/pythonRunnerWorker.js (Pyodide). The worker
// is kept warm between runs because loading Python takes a second or two;
// it is replaced whenever a run has to be stopped for taking too long.

const PROTOCOL = 'algovista-runner-v1';
const LOAD_TIMEOUT_MS = 45_000;

let worker = null;

function workerUrl() {
  const base = String(import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  return `${base}/pythonRunnerWorker.js`;
}

function getWorker() {
  if (!worker) {
    const created = new Worker(workerUrl(), { type: 'module' });
    // If the worker fails while idle (e.g. during warm-up), start fresh next time.
    created.addEventListener('error', () => { if (worker === created) worker = null; });
    worker = created;
  }
  return worker;
}

function discardWorker() {
  worker?.terminate();
  worker = null;
}

function newRequestId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function withRuntime(results, startedAt) {
  Object.defineProperty(results, 'runtimeMs', {
    value: Math.max(0, Math.round(performance.now() - startedAt)),
    enumerable: false,
    configurable: true,
  });
  return results;
}

// Start loading Python in the background (e.g. when the learner picks Python).
export function warmUpPython() {
  if (typeof Worker === 'undefined') return;
  try {
    getWorker().postMessage({ protocol: PROTOCOL, requestId: newRequestId(), warmup: true });
  } catch {
    discardWorker();
  }
}

export function runPythonTestsAsync(code, testCases, {
  timeoutMs = 3000,
  compare = 'exact',
  inPlaceArg = null,
  harness = null,
  collectOutputs = false,
  trace = false,
  maxSteps = 4000,
  onStatus = () => {},
} = {}) {
  if (typeof Worker === 'undefined') {
    return Promise.resolve([{ passed: false, kind: 'runner-unavailable', input: '', expected: '', got: '', error: 'This browser cannot start the Python runner.' }]);
  }

  return new Promise((resolve) => {
    let active;
    try {
      active = getWorker();
    } catch {
      resolve([{ passed: false, kind: 'runner-unavailable', input: '', expected: '', got: '', error: 'The Python runner could not start.' }]);
      return;
    }
    const requestId = newRequestId();
    const startedAt = performance.now();
    let activeCase = null;
    let timer = null;
    let finished = false;

    const finish = (results) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      active.removeEventListener('message', onMessage);
      active.removeEventListener('error', onError);
      const trace = results.trace;
      const done = withRuntime(results, startedAt);
      if (trace) done.trace = trace;
      resolve(done);
    };

    const stopForTimeout = (message) => {
      discardWorker();
      finish([{
        passed: false,
        kind: 'timeout',
        caseIndex: activeCase?.caseIndex ?? 0,
        testSuiteSize: testCases.length,
        input: activeCase?.input || '',
        expected: activeCase?.expected || '',
        got: '',
        error: message,
      }]);
    };

    const onMessage = (event) => {
      const data = event.data;
      if (data?.protocol !== PROTOCOL || data.requestId !== requestId) return;
      if (data.event === 'ready') {
        onStatus('running');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => stopForTimeout(
          `Execution exceeded ${timeoutMs} ms on case ${(activeCase?.caseIndex ?? 0) + 1}. Check for an infinite loop or an algorithm that grows too quickly.`,
        ), timeoutMs);
        return;
      }
      if (data.event === 'case-started') {
        activeCase = data;
        return;
      }
      if (data.event === 'complete') {
        const results = Array.isArray(data.results) ? data.results : [];
        if (data.trace) results.trace = data.trace;
        finish(results);
      }
    };

    const onError = (event) => {
      discardWorker();
      finish([{ passed: false, kind: 'runner-unavailable', input: '', expected: '', got: '', error: event.message || 'The Python runner stopped unexpectedly.' }]);
    };

    active.addEventListener('message', onMessage);
    active.addEventListener('error', onError);
    onStatus('loading');
    // Loading Python is not counted against the solution's time limit.
    timer = window.setTimeout(() => stopForTimeout('Python took too long to load. Check your connection and try again.'), LOAD_TIMEOUT_MS);
    active.postMessage({ protocol: PROTOCOL, requestId, code, testCases, compare, inPlaceArg, harness, collectOutputs, trace, maxSteps });
  });
}
