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
const nativeArrayJoin = Function.call.bind(Array.prototype.join);
const nativeArrayConcat = Function.call.bind(Array.prototype.concat);
const nativeReflectApply = Reflect.apply;
const nativeReflectConstruct = Reflect.construct;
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


// --- Step tracer -----------------------------------------------------------
// Used only when the page asks for a trace of one test case. The page sends
// code already instrumented with calls to these hooks (see
// src/pages/practice/trace/instrumentJs.js). Each step stores the visible
// variables plus a small "heap" of the objects they reach, keyed by stable
// ids, so linked lists, trees and shared references keep their identity.
const nativeMapForEach = Function.call.bind(Map.prototype.forEach);
const nativeSetForEach = Function.call.bind(Set.prototype.forEach);
const nativeArrayPush = Function.call.bind(Array.prototype.push);
const nativeArrayPop = Function.call.bind(Array.prototype.pop);
const NativeWeakMap = WeakMap;
const nativeWeakMapGet = Function.call.bind(WeakMap.prototype.get);
const nativeWeakMapSet = Function.call.bind(WeakMap.prototype.set);
const nativeNumberIsFinite = Number.isFinite;
const NativeMap = Map;
const NativeSet = Set;
const TRACE_LIMITS = { heapEntries: 400, arrayItems: 120, objectFields: 24, stringChars: 400 };

class TraceLimitReached extends Error {}

function createTracer(maxSteps) {
  const steps = [];
  const frames = [];
  const ids = new NativeWeakMap();
  let nextId = 1;
  let active = false;

  const idOf = (object) => {
    let value = nativeWeakMapGet(ids, object);
    if (!value) { value = nextId; nextId += 1; nativeWeakMapSet(ids, object, value); }
    return value;
  };

  const encode = (value, heap) => {
    switch (typeof value) {
      case 'number': return nativeNumberIsFinite(value) ? { v: value } : { n: nativeString(value) };
      case 'string': return { v: value.length > TRACE_LIMITS.stringChars ? `${nativeStringSlice(value, 0, TRACE_LIMITS.stringChars)}…` : value };
      case 'boolean': return { v: value };
      case 'undefined': return { u: 1 };
      case 'bigint': return { n: `${nativeString(value)}n` };
      case 'function': return { fn: value.name || 'function' };
      case 'symbol': return { n: 'Symbol' };
      default: break;
    }
    if (value === null) return { v: null };
    const key = idOf(value);
    if (heap.size >= TRACE_LIMITS.heapEntries || nativeHasOwn(heap.entries, key)) return { r: key };
    const entry = {};
    heap.entries[key] = entry;
    heap.size += 1;
    try {
      if (nativeArrayIsArray(value)) {
        entry.k = 'array';
        entry.len = value.length;
        entry.items = [];
        const limit = value.length < TRACE_LIMITS.arrayItems ? value.length : TRACE_LIMITS.arrayItems;
        for (let i = 0; i < limit; i += 1) nativeArrayPush(entry.items, encode(value[i], heap));
      } else if (value instanceof NativeMap) {
        entry.k = 'map';
        entry.entries = [];
        nativeMapForEach(value, (v, k) => {
          if (entry.entries.length < TRACE_LIMITS.arrayItems) nativeArrayPush(entry.entries, [encode(k, heap), encode(v, heap)]);
        });
        entry.len = value.size;
      } else if (value instanceof NativeSet) {
        entry.k = 'set';
        entry.items = [];
        nativeSetForEach(value, (v) => {
          if (entry.items.length < TRACE_LIMITS.arrayItems) nativeArrayPush(entry.items, encode(v, heap));
        });
        entry.len = value.size;
      } else {
        entry.k = 'object';
        const proto = nativeGetPrototypeOf(value);
        const ctor = proto && nativeHasOwn(proto, 'constructor') ? proto.constructor : null;
        entry.cls = ctor && ctor !== Object && typeof ctor.name === 'string' ? ctor.name : '';
        entry.fields = {};
        const keys = nativeObjectKeys(value);
        const limit = keys.length < TRACE_LIMITS.objectFields ? keys.length : TRACE_LIMITS.objectFields;
        for (let i = 0; i < limit; i += 1) {
          try { entry.fields[keys[i]] = encode(value[keys[i]], heap); } catch { /* getter threw */ }
        }
        entry.len = keys.length;
      }
    } catch {
      entry.k = 'opaque';
    }
    return { r: key };
  };

  const snapshot = (get, names) => {
    const heap = { entries: {}, size: 0 };
    const vars = {};
    for (let i = 0; i < names.length; i += 1) {
      let value;
      try { value = get(i); } catch { continue; } // not yet initialised
      if (typeof value === 'function') continue;
      vars[names[i]] = encode(value, heap);
    }
    return { vars, heap: heap.entries };
  };

  const record = (step) => {
    if (steps.length >= maxSteps) throw new TraceLimitReached('trace-limit');
    nativeArrayPush(steps, step);
  };

  const hooks = {
    step(line, get, names) {
      if (!active) return;
      const frame = frames[frames.length - 1];
      record({ e: 'line', line, d: frames.length, fn: frame ? frame.name : '', ...snapshot(get, names) });
    },
    enter(name, line, get, names) {
      if (!active) return null;
      const frame = { name };
      nativeArrayPush(frames, frame);
      record({ e: 'call', line, d: frames.length, fn: name, ...snapshot(get, names) });
      return frame;
    },
    ret(line, value) {
      if (active) {
        const heap = { entries: {}, size: 0 };
        const frame = frames[frames.length - 1];
        record({ e: 'return', line, d: frames.length, fn: frame ? frame.name : '', value: encode(value, heap), heap: heap.entries });
      }
      return value;
    },
    leave(frame) {
      if (frame && frames[frames.length - 1] === frame) nativeArrayPop(frames);
    },
  };

  return {
    hooks,
    steps,
    start() { active = true; },
    stop() { active = false; },
  };
}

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

function execute(code, testCases, { compareSpec, inPlaceArg, collectOutputs, tracer, harness }, onCaseStart = () => {}) {
  if (!isolationReady) {
    return [{ passed: false, kind: 'runner-unavailable', error: 'The browser could not establish the isolated runner boundary.', input: '', expected: '', got: '' }];
  }
  if (/\b(?:import|export)\b/.test(code)) {
    return [{ passed: false, kind: 'unsupported-runtime-api', error: 'Module loading is disabled in the isolated practice runner.', input: '', expected: '', got: '' }];
  }
  // Object-harness problems: each call evaluates the program afresh with the
  // harness's constructors (Node, TreeNode) in scope, so encode/decode or
  // serialize/deserialize cannot pass data through shared variables.
  const harnessNames = harness ? judge.harnessFunctions[harness] : null;
  const instantiate = harnessNames ? (bindings) => {
    const bindingNames = nativeObjectKeys(bindings);
    const hooks = tracer ? tracer.hooks : null;
    const exported = nativeArrayJoin(nativeArrayMap(harnessNames, (name) => `${name}: typeof ${name} !== 'undefined' ? ${name} : undefined`), ', ');
    const factory = nativeReflectConstruct(NativeFunction, nativeArrayConcat(
      ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', '__avStep', '__avEnter', '__avRet', '__avLeave'],
      bindingNames,
      [`"use strict"; return (function () {\n${code}\nreturn { ${exported} };\n})();`],
    ));
    return nativeReflectApply(factory, undefined, nativeArrayConcat(
      [undefined, undefined, undefined, undefined,
        hooks ? hooks.step : undefined,
        hooks ? hooks.enter : undefined,
        hooks ? hooks.ret : undefined,
        hooks ? hooks.leave : undefined],
      nativeArrayMap(bindingNames, (name) => bindings[name]),
    ));
  } : null;
  if (instantiate) {
    try {
      new NativeFunction(`"use strict"; return (function () {\n${code}\n});`);
    } catch (error) {
      return [{ passed: false, kind: 'syntax', error: `Syntax error: ${error.message}`, input: '', expected: '', got: '' }];
    }
  }

  let fn = null;
  if (!instantiate) try {
    const resolver = nativeArrayMap(
      candidateNames(code),
      (name) => `typeof ${name} !== 'undefined' ? ${name} :`
    ).join('\n  ');
    const hooks = tracer ? tracer.hooks : null;
    fn = new NativeFunction(
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      '__avStep',
      '__avEnter',
      '__avRet',
      '__avLeave',
      `"use strict";\n${code}\nreturn ${resolver}\n  null;`
    )(undefined, undefined, undefined, undefined,
      hooks ? hooks.step : undefined,
      hooks ? hooks.enter : undefined,
      hooks ? hooks.ret : undefined,
      hooks ? hooks.leave : undefined);
  } catch (error) {
    return [{ passed: false, kind: 'syntax', error: `Syntax error: ${error.message}`, input: '', expected: '', got: '' }];
  }
  if (!fn && !instantiate) {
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
      if (tracer) tracer.start();
      let returned;
      try {
        returned = instantiate
          ? judge.runHarness(harness, inputCopy, instantiate)
          : fn(...inputCopy);
      } finally {
        if (tracer) tracer.stop();
      }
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
    harness: typeof request.harness === 'string' && judge.harnessNames.includes(request.harness) ? request.harness : null,
    tracer: request.trace ? createTracer(Math.min(Number(request.maxSteps) || 4000, 20000)) : null,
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
    ...(options.tracer ? { trace: { steps: options.tracer.steps, truncated: options.tracer.steps.length >= (Number(request.maxSteps) || 4000) } } : {}),
  });
};

// Register through addEventListener captured before any learner code can run.
// Defining an own `onmessage` data property does not install an event handler
// in browsers (the real handler is an accessor on the worker prototype), which
// previously left the runner silent and made every run time out.
nativeAddEventListener('message', handleMessage, { once: true });
})();
