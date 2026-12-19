(() => {
'use strict';

// This worker is an availability and DOM-isolation boundary. Keep learner code
// away from page state, authenticated APIs, browser storage, and the response
// protocol. A future multi-language judge can replace this transport without
// changing the Practice UI contract.
// Keep every trusted capability inside this closure. Function-constructor code
// runs in the worker's global environment, so top-level lexical bindings would
// otherwise be visible to learner source.
const workerGlobal = self;
const nativePostMessage = workerGlobal.postMessage.bind(workerGlobal);
// Load the shared judge before learner code exists, then keep it private.
workerGlobal.importScripts('./judgeCore.js');
const judge = workerGlobal.AlgoVistaJudge;
delete workerGlobal.AlgoVistaJudge;
const nativeStructuredClone = workerGlobal.structuredClone.bind(workerGlobal);
const nativeAddEventListener = workerGlobal.addEventListener.bind(workerGlobal);
const NativeFunction = Function;
const NativeAsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const NativeGeneratorFunction = Object.getPrototypeOf(function* () {}).constructor;
const NativeAsyncGeneratorFunction = Object.getPrototypeOf(async function* () {}).constructor;
const nativeArrayIsArray = Array.isArray.bind(Array);
const nativeArrayMap = Function.call.bind(Array.prototype.map);
const nativeArrayEvery = Function.call.bind(Array.prototype.every);
const nativeArrayFilter = Function.call.bind(Array.prototype.filter);
const nativeArrayForEach = Function.call.bind(Array.prototype.forEach);
const nativeJsonParse = JSON.parse.bind(JSON);
const nativeJsonStringify = JSON.stringify.bind(JSON);
const nativeObjectIs = Object.is.bind(Object);
const nativeObjectKeys = Object.keys.bind(Object);
const nativeDefineProperty = Object.defineProperty.bind(Object);
const nativeGetOwnPropertyDescriptor = Object.getOwnPropertyDescriptor.bind(Object);
const nativeGetPrototypeOf = Object.getPrototypeOf.bind(Object);
const nativeHasOwn = Function.call.bind(Object.prototype.hasOwnProperty);
const nativeMathAbs = Math.abs.bind(Math);
const nativeMathMax = Math.max.bind(Math);
const nativeMathRound = Math.round.bind(Math);
const nativeNow = performance.now.bind(performance);
const nativeString = String;
const nativeStringSlice = Function.call.bind(String.prototype.slice);
const blockedApi = () => {
  throw new Error('Network, storage, and worker APIs are unavailable in the practice runner.');
};

function replaceOwnProperty(target, name, value) {
  const descriptor = nativeGetOwnPropertyDescriptor(target, name);
  if (!descriptor) return true;
  try {
    nativeDefineProperty(target, name, {
      value,
      configurable: false,
      enumerable: false,
      writable: false,
    });
    return target[name] === value;
  } catch {
    return false;
  }
}

function sealReachableProperty(target, name, value) {
  let cursor = target;
  let safe = true;
  while (cursor) {
    if (nativeGetOwnPropertyDescriptor(cursor, name)) {
      safe = replaceOwnProperty(cursor, name, value) && safe;
    }
    cursor = nativeGetPrototypeOf(cursor);
  }
  if (!nativeGetOwnPropertyDescriptor(target, name)) {
    try {
      nativeDefineProperty(target, name, {
        value,
        configurable: false,
        enumerable: false,
        writable: false,
      });
    } catch {
      safe = false;
    }
  }
  return safe && target[name] === value;
}

const sealedGlobals = [
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts',
  'Worker', 'SharedWorker', 'BroadcastChannel', 'WebTransport',
  'WebSocketStream', 'RTCPeerConnection', 'webkitRTCPeerConnection',
  'FontFace', 'Notification', 'fetchLater', 'open',
  'setTimeout', 'setInterval', 'queueMicrotask', 'eval',
].every((name) => sealReachableProperty(workerGlobal, name, blockedApi));
const sealedStorage = ['indexedDB', 'caches', 'cookieStore', 'localStorage', 'sessionStorage']
  .every((name) => sealReachableProperty(workerGlobal, name, undefined));
const sealedMessaging = sealReachableProperty(workerGlobal, 'postMessage', blockedApi);

// Prevent learner code from manufacturing a fresh evaluator through
// (() => {}).constructor, async/generator variants, or global Function/eval.
const sealedConstructors = [
  NativeFunction.prototype,
  NativeAsyncFunction.prototype,
  NativeGeneratorFunction.prototype,
  NativeAsyncGeneratorFunction.prototype,
].every((prototype) => replaceOwnProperty(prototype, 'constructor', blockedApi));
const sealedFunctionGlobal = sealReachableProperty(workerGlobal, 'Function', blockedApi);

const sealedNavigator = !workerGlobal.navigator || (
  sealReachableProperty(workerGlobal.navigator, 'sendBeacon', blockedApi)
  && ['storage', 'locks', 'clipboard', 'serviceWorker']
    .every((name) => sealReachableProperty(workerGlobal.navigator, name, undefined))
);
const isolationReady = sealedGlobals
  && sealedStorage
  && sealedMessaging
  && sealedConstructors
  && sealedFunctionGlobal
  && sealedNavigator;

const MAX_FORMATTED_CHARS = 12_000;
const KNOWN_FUNCTION_NAMES = [
  'solve', 'twoSum', 'containsDuplicate', 'maxProfit', 'maxSubArray',
  'productExceptSelf', 'isValid', 'dailyTemperatures', 'hasCycle', 'search',
  'findMin', 'minEatingSpeed', 'findKthLargest', 'topKFrequent', 'canFinish',
  'numIslands', 'sortColors',
];

function candidateNames(code) {
  const names = new Set(KNOWN_FUNCTION_NAMES);
  const identifier = '[A-Za-z_$][\\w$]*';
  const patterns = [
    new RegExp(`function\\s+(${identifier})\\s*\\(`, 'g'),
    new RegExp(`(?:const|let|var)\\s+(${identifier})\\s*=\\s*function\\b`, 'g'),
    new RegExp(`(?:const|let|var)\\s+(${identifier})\\s*=\\s*(?:async\\s*)?(?:\\([^)]*\\)|${identifier})\\s*=>`, 'g'),
  ];
  nativeArrayForEach(patterns, (pattern) => {
    let match = pattern.exec(code);
    while (match) {
      names.add(match[1]);
      match = pattern.exec(code);
    }
  });
  return nativeArrayFilter([...names], (name) => /^[A-Za-z_$][\w$]*$/.test(name));
}

function toPlainData(value) {
  if (value === undefined) return undefined;
  try {
    return nativeStructuredClone(value);
  } catch {
    throw new Error('The returned value could not be read as plain data (arrays, objects, numbers, strings, booleans or null).');
  }
}

function clone(value) {
  return nativeJsonParse(nativeJsonStringify(value));
}

function boundedValue(value) {
  try {
    const serialized = nativeJsonStringify(value);
    if (serialized === undefined) return undefined;
    if (serialized.length > MAX_FORMATTED_CHARS) return '[output omitted: exceeded 12,000 characters]';
    return nativeJsonParse(serialized);
  } catch {
    return '[output omitted: value is not serializable]';
  }
}

function format(value) {
  let text;
  try {
    const json = nativeJsonStringify(value);
    text = json === undefined ? nativeString(value) : json;
  } catch {
    text = '[value is not serializable]';
  }
  return text.length > MAX_FORMATTED_CHARS
    ? `${nativeStringSlice(text, 0, MAX_FORMATTED_CHARS)}…`
    : text;
}

function execute(code, testCases, { compareSpec, inPlaceArg, collectOutputs }, onCaseStart = () => {}) {
  if (!isolationReady) {
    return [{ passed: false, kind: 'runner-unavailable', error: 'The browser could not establish the isolated runner boundary.', input: '', expected: '', got: '' }];
  }
  if (/\b(?:import|export)\b/.test(code)) {
    return [{ passed: false, kind: 'unsupported-runtime-api', error: 'Module loading is disabled in the isolated practice runner.', input: '', expected: '', got: '' }];
  }
  let fn;
  try {
    const resolver = nativeArrayMap(
      candidateNames(code),
      (name) => `typeof ${name} !== 'undefined' ? ${name} :`
    ).join('\n  ');
    fn = new NativeFunction(
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      `"use strict";\n${code}\nreturn ${resolver}\n  null;`
    )(undefined, undefined, undefined, undefined);
  } catch (error) {
    return [{ passed: false, kind: 'syntax', error: `Syntax error: ${error.message}`, input: '', expected: '', got: '' }];
  }
  if (!fn) {
    return [{ passed: false, kind: 'runtime', error: 'Could not find a function to test. Define function solve(...) for this practice problem.', input: '', expected: '', got: '' }];
  }

  return nativeArrayMap(testCases, (testCase, caseIndex) => {
    onCaseStart({
      caseIndex,
      input: format(testCase.input),
      expected: format(testCase.expected),
    });
    const startedAt = nativeNow();
    try {
      const inputCopy = clone(testCase.input);
      const returned = fn(...inputCopy);
      // Copy the learner's value into plain data before judging it, so getters,
      // proxies or overridden methods cannot fake a pass.
      // Only problems that modify an argument in place (e.g. rotate a matrix)
      // judge that argument when nothing is returned.
      const usesArgument = returned === undefined && typeof inPlaceArg === 'number';
      const actual = toPlainData(usesArgument ? inputCopy[inPlaceArg] : returned);
      const durationMs = nativeMathMax(0, nativeMathRound((nativeNow() - startedAt) * 100) / 100);
      const correct = judge.compare(actual, testCase.expected, compareSpec, testCase.input);
      const tooSlow = correct && typeof testCase.timeLimitMs === 'number' && durationMs > testCase.timeLimitMs;
      const passed = correct && !tooSlow;
      return {
        passed,
        kind: tooSlow ? 'too-slow' : passed ? 'accepted' : 'wrong-answer',
        hidden: testCase.hidden === true,
        performance: testCase.performance === true,
        timeLimitMs: typeof testCase.timeLimitMs === 'number' ? testCase.timeLimitMs : undefined,
        input: format(testCase.input),
        expected: format(testCase.expected),
        got: format(actual),
        actualValue: boundedValue(actual),
        ...(collectOutputs ? { output: actual } : {}),
        expectedValue: boundedValue(testCase.expected),
        durationMs,
        error: tooSlow
          ? `Correct output, but it took ${durationMs} ms on a large input (limit ${testCase.timeLimitMs} ms). The algorithm likely grows faster than needed.`
          : null,
      };
    } catch (error) {
      return {
        passed: false,
        kind: 'runtime',
        hidden: testCase.hidden === true,
        performance: testCase.performance === true,
        input: format(testCase.input),
        expected: format(testCase.expected),
        got: '',
        actualValue: undefined,
        expectedValue: testCase.expected,
        durationMs: nativeMathMax(0, nativeMathRound((nativeNow() - startedAt) * 100) / 100),
        error: error.message,
      };
    }
  });
}

const handleMessage = (event) => {
  const request = event.data || {};
  if (request.protocol !== 'algovista-runner-v1' || typeof request.requestId !== 'string') return;
  // A runner handles exactly one request. Hide the trusted handler before any
  // learner instruction runs so source cannot invoke it with a forged event.
  if (!replaceOwnProperty(workerGlobal, 'onmessage', blockedApi)) {
    nativePostMessage({
      protocol: 'algovista-runner-v1',
      requestId: request.requestId,
      event: 'complete',
      results: [{ passed: false, kind: 'runner-unavailable', error: 'The browser could not seal the runner message channel.', input: '', expected: '', got: '' }],
    });
    return;
  }
  const testCases = nativeArrayIsArray(request.testCases) ? request.testCases : [];
  const options = {
    compareSpec: request.compare ?? 'exact',
    inPlaceArg: Number.isInteger(request.inPlaceArg) ? request.inPlaceArg : null,
    collectOutputs: request.collectOutputs === true,
  };
  const results = execute(nativeString(request.code || ''), testCases, options, (activeCase) => {
    nativePostMessage({
      protocol: 'algovista-runner-v1',
      requestId: request.requestId,
      event: 'case-started',
      testSuiteSize: testCases.length,
      ...activeCase,
    });
  });
  nativePostMessage({
    protocol: 'algovista-runner-v1',
    requestId: request.requestId,
    event: 'complete',
    results,
  });
};

// Register through addEventListener captured before any learner code can run.
// Defining an own `onmessage` data property does not install an event handler
// in browsers (the real handler is an accessor on the worker prototype), which
// previously left the runner silent and made every run time out.
nativeAddEventListener('message', handleMessage, { once: true });
})();
