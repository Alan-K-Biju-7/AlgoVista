/*
 * AlgoVista Python runner (a module worker). Runs learner Python with Pyodide (CPython compiled
 * to WebAssembly) inside a dedicated worker, away from page state, cookies and
 * authenticated APIs. The runtime is served from this site (public/pyodide),
 * so no third-party code is loaded.
 *
 * Protocol (same envelope as the JavaScript runner):
 *   in : { protocol, requestId, code, testCases, compare, inPlaceArg, collectOutputs }
 *   out: { event: 'ready' } once Python has loaded,
 *        { event: 'case-started', caseIndex, ... } before each case,
 *        { event: 'complete', results } at the end.
 */
import './judgeCore.js';
import { loadPyodide } from './pyodide/pyodide.mjs';

const workerGlobal = self;
const PROTOCOL = 'algovista-runner-v1';
const post = workerGlobal.postMessage.bind(workerGlobal);
const MAX_FORMATTED_CHARS = 12_000;

const judge = workerGlobal.AlgoVistaJudge;

// Python-side harness. Everything it needs is bound at load time, so learner
// code that rebinds json or builtins in its own namespace cannot change it.
const HARNESS = String.raw`
import json as _json, sys as _sys, traceback as _traceback, time as _time

def _to_plain(value):
    if isinstance(value, (set, frozenset)):
        return sorted(value, key=repr)
    if isinstance(value, tuple):
        return list(value)
    raise TypeError(f"Values of type {type(value).__name__} cannot be returned; use lists, dicts, numbers, strings or booleans.")

_dumps = _json.dumps
_loads = _json.loads

def _pick_function(namespace):
    if callable(namespace.get('solve')):
        return namespace['solve']
    solution = namespace.get('Solution')
    if isinstance(solution, type):
        methods = [name for name, value in vars(solution).items() if callable(value) and not name.startswith('_')]
        if len(methods) == 1:
            return getattr(solution(), methods[0])
    functions = [value for name, value in namespace.items() if callable(value) and getattr(value, '__module__', None) == '__main__' and not isinstance(value, type) and not name.startswith('_')]
    if len(functions) == 1:
        return functions[0]
    return None

class _RandomNode:
    def __init__(self, x=0, next=None, random=None):
        self.val, self.next, self.random = x, next, random

class _GraphNode:
    def __init__(self, val=0, neighbors=None):
        self.val, self.neighbors = val, neighbors if neighbors is not None else []

class _TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

_RandomNode.__name__ = _RandomNode.__qualname__ = 'Node'
_GraphNode.__name__ = _GraphNode.__qualname__ = 'Node'
_TreeNode.__name__ = _TreeNode.__qualname__ = 'TreeNode'

_HARNESS = {
    'randomList': ({'Node': _RandomNode}, ['solve']),
    'graph': ({'Node': _GraphNode}, ['solve']),
    'stringCodec': ({}, ['encode', 'decode']),
    'treeCodec': ({'TreeNode': _TreeNode}, ['serialize', 'deserialize']),
}
_LIMIT = 200000

class _HarnessError(Exception):
    pass

def _pick_named(namespace, name):
    if callable(namespace.get(name)):
        return namespace[name]
    # LeetCode style: class Codec with the two methods.
    for value in list(namespace.values()):
        if isinstance(value, type) and callable(getattr(value, name, None)) and getattr(value, '__module__', None) == '__main__':
            return getattr(value(), name)
    return None

def _build_tree(values):
    if not values or values[0] is None:
        return None
    root = _TreeNode(values[0])
    queue, head, i = [root], 0, 1
    while head < len(queue) and i < len(values):
        node = queue[head]; head += 1
        if i < len(values) and values[i] is not None:
            node.left = _TreeNode(values[i]); queue.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = _TreeNode(values[i]); queue.append(node.right)
        i += 1
    return root

def _read_tree(root):
    out, queue, head, seen = [], [root], 0, set()
    if root is None:
        return []
    while head < len(queue):
        node = queue[head]; head += 1
        if node is None:
            out.append(None)
            continue
        if id(node) in seen:
            raise _HarnessError('The rebuilt tree contains a cycle or a shared node.')
        seen.add(id(node))
        if len(seen) > _LIMIT:
            raise _HarnessError('The rebuilt tree is far larger than the original.')
        out.append(getattr(node, 'val', None))
        queue.append(getattr(node, 'left', None))
        queue.append(getattr(node, 'right', None))
    while out and out[-1] is None:
        out.pop()
    return out

class _Session:
    def __init__(self, code, harness=None):
        self.code = code
        self.harness = harness if harness in _HARNESS else None
        self.namespace = {'__name__': '__main__'}
        if self.harness:
            self.namespace.update(_HARNESS[self.harness][0])
        self.error = None
        try:
            exec(compile(code, '<solution.py>', 'exec'), self.namespace)
        except SyntaxError as error:
            self.error = ('syntax', f"Syntax error on line {error.lineno}: {error.msg}")
            return
        except BaseException as error:
            self.error = ('runtime', _format_error(error))
            return
        if self.harness:
            self.fn = None
            missing = [name for name in _HARNESS[self.harness][1] if _pick_named(self.namespace, name) is None]
            if missing:
                self.error = ('runtime', 'Define ' + ' and '.join(f'def {name}(...)' for name in missing) + ' for this problem.')
            return
        self.fn = _pick_function(self.namespace)
        if self.fn is None:
            self.error = ('runtime', 'Could not find a function to test. Define def solve(...) for this practice problem.')

    def _invoke(self, args, in_place_arg):
        if self.harness:
            return self._run_harness(args)
        returned = self.fn(*args)
        if returned is None and in_place_arg is not None:
            returned = args[in_place_arg]
        return returned

    def _run_harness(self, args):
        kind = self.harness
        data = args[0] if args else None
        if kind == 'randomList':
            encoded = data or []
            originals = [_RandomNode(pair[0]) for pair in encoded]
            for i, node in enumerate(originals):
                node.next = originals[i + 1] if i + 1 < len(originals) else None
                node.random = None if encoded[i][1] is None else originals[encoded[i][1]]
            original_ids = {id(n) for n in originals}
            head = _pick_named(self.namespace, 'solve')(originals[0] if originals else None)
            order, index = [], {}
            node = head
            while node is not None:
                if id(node) in original_ids:
                    raise _HarnessError('The returned list reuses an original node: build new nodes for a deep copy.')
                if id(node) in index:
                    raise _HarnessError('The returned list loops back on itself through next.')
                index[id(node)] = len(order)
                order.append(node)
                if len(order) > _LIMIT:
                    raise _HarnessError('The returned list is far longer than the original.')
                node = getattr(node, 'next', None)
            out = []
            for node in order:
                random = getattr(node, 'random', None)
                if random is None:
                    out.append([node.val, None])
                elif id(random) in original_ids:
                    raise _HarnessError('A random pointer in the copy points into the original list.')
                elif id(random) not in index:
                    raise _HarnessError('A random pointer in the copy points outside the copied list.')
                else:
                    out.append([node.val, index[id(random)]])
            return out
        if kind == 'graph':
            adj = data or []
            originals = [_GraphNode(i + 1) for i in range(len(adj))]
            for node, neighbors in zip(originals, adj):
                node.neighbors = [originals[v - 1] for v in neighbors]
            original_ids = {id(n) for n in originals}
            start = _pick_named(self.namespace, 'solve')(originals[0] if originals else None)
            if start is None:
                return []
            by_val, queue, head, seen = {}, [start], 0, {id(start)}
            while head < len(queue):
                node = queue[head]; head += 1
                if id(node) in original_ids:
                    raise _HarnessError('The returned graph reuses an original node: build new nodes for a deep copy.')
                if node.val in by_val:
                    raise _HarnessError(f'Two different copied nodes have the value {node.val}.')
                by_val[node.val] = node
                for nxt in node.neighbors:
                    if id(nxt) not in seen:
                        seen.add(id(nxt)); queue.append(nxt)
                if len(seen) > _LIMIT:
                    raise _HarnessError('The returned graph is far larger than the original.')
            out = []
            for v in range(1, len(by_val) + 1):
                if v not in by_val:
                    raise _HarnessError('The copied graph is missing a node or has wrong values.')
                out.append([n.val for n in by_val[v].neighbors])
            return out
        # Codecs: the second half runs in a fresh copy of the program, so only
        # the returned string can carry the data across.
        other = _Session(self.code, self.harness)
        if other.error:
            raise _HarnessError(other.error[1])
        if kind == 'stringCodec':
            encoded = _pick_named(self.namespace, 'encode')(list(data or []))
            if not isinstance(encoded, str):
                raise _HarnessError(f'encode must return a single string, not {type(encoded).__name__}.')
            return _pick_named(other.namespace, 'decode')(encoded)
        if kind == 'treeCodec':
            text = _pick_named(self.namespace, 'serialize')(_build_tree(data or []))
            if not isinstance(text, str):
                raise _HarnessError(f'serialize must return a string, not {type(text).__name__}.')
            return _read_tree(_pick_named(other.namespace, 'deserialize')(text))
        raise _HarnessError(f'Unknown harness {kind}.')

    def run(self, input_json, in_place_arg):
        args = _loads(input_json)
        started = _time.perf_counter()
        try:
            returned = self._invoke(args, in_place_arg)
        except _HarnessError as error:
            return _dumps({'ok': False, 'error': str(error), 'ms': (_time.perf_counter() - started) * 1000})
        except RecursionError:
            return _dumps({'ok': False, 'error': 'RecursionError: maximum recursion depth exceeded. Use an explicit stack or a loop for deep inputs.', 'ms': (_time.perf_counter() - started) * 1000})
        except BaseException as error:
            return _dumps({'ok': False, 'error': _format_error(error), 'ms': (_time.perf_counter() - started) * 1000})
        elapsed = (_time.perf_counter() - started) * 1000
        try:
            return _dumps({'ok': True, 'value': returned, 'ms': elapsed}, default=_to_plain, allow_nan=False)
        except (TypeError, ValueError) as error:
            return _dumps({'ok': False, 'error': str(error), 'ms': elapsed})

    def trace(self, input_json, in_place_arg, max_steps):
        # Record a step for every line of learner code, plus calls and
        # returns, in the same format as the JavaScript tracer.
        args = _loads(input_json)
        steps, keep = [], []
        ids = {}

        def ref(value):
            key = ids.get(id(value))
            if key is None:
                key = ids[id(value)] = len(ids) + 1
                keep.append(value)  # keep alive so ids are never reused
            return key

        def encode(value, heap):
            if value is None or isinstance(value, bool):
                return {'v': value}
            if isinstance(value, int):
                return {'v': value} if abs(value) < 2 ** 53 else {'n': str(value)}
            if isinstance(value, float):
                return {'v': value} if value == value and value not in (float('inf'), float('-inf')) else {'n': str(value)}
            if isinstance(value, str):
                return {'v': value if len(value) <= 400 else value[:400] + '…'}
            if callable(value) and not hasattr(value, '__dict__') or isinstance(value, type) or type(value).__name__ in ('function', 'method', 'module', 'builtin_function_or_method'):
                return None
            key = ref(value)
            if key in heap or len(heap) >= 400:
                return {'r': key}
            entry = heap[key] = {}
            try:
                if isinstance(value, (list, tuple)) or type(value).__name__ == 'deque':
                    entry.update(k='array', len=len(value), cls='' if isinstance(value, list) else type(value).__name__)
                    entry['items'] = [encode(item, heap) or {'n': '…'} for item in list(value)[:120]]
                elif isinstance(value, dict):
                    entry.update(k='map', len=len(value), cls='' if type(value) is dict else type(value).__name__)
                    entry['entries'] = [[encode(k, heap), encode(v, heap) or {'n': '…'}] for k, v in list(value.items())[:120]]
                elif isinstance(value, (set, frozenset)):
                    entry.update(k='set', len=len(value), items=[encode(item, heap) for item in list(value)[:120]])
                else:
                    fields = getattr(value, '__dict__', {})
                    entry.update(k='object', cls=type(value).__name__, len=len(fields))
                    entry['fields'] = {}
                    for name, item in list(fields.items())[:24]:
                        encoded = encode(item, heap)
                        if encoded is not None:
                            entry['fields'][name] = encoded
            except Exception:
                entry['k'] = 'opaque'
            return {'r': key}

        def snapshot(frame):
            heap, variables = {}, {}
            for name, value in list(frame.f_locals.items()):
                if name.startswith('__'):
                    continue
                encoded = encode(value, heap)
                if encoded is not None:
                    variables[name] = encoded
            return variables, heap

        def depth_of(frame):
            depth = 0
            while frame is not None:
                if frame.f_code.co_filename == '<solution.py>' and frame.f_code.co_name != '<module>':
                    depth += 1
                frame = frame.f_back
            return depth

        class _Limit(Exception):
            pass

        def tracer(frame, event, arg):
            code = frame.f_code
            if code.co_filename != '<solution.py>' or code.co_name.startswith('<'):
                return None
            if len(steps) >= max_steps:
                raise _Limit()
            name = code.co_name
            if event == 'call':
                variables, heap = snapshot(frame)
                steps.append({'e': 'call', 'line': code.co_firstlineno, 'd': depth_of(frame), 'fn': name, 'vars': variables, 'heap': heap})
            elif event == 'line':
                variables, heap = snapshot(frame)
                steps.append({'e': 'line', 'line': frame.f_lineno, 'd': depth_of(frame), 'fn': name, 'vars': variables, 'heap': heap})
            elif event == 'return':
                heap = {}
                steps.append({'e': 'return', 'line': frame.f_lineno, 'd': depth_of(frame), 'fn': name, 'value': encode(arg, heap) or {'u': 1}, 'heap': heap})
            return tracer

        outcome = {'ok': True}
        truncated = False
        _sys.settrace(tracer)
        try:
            outcome['value'] = self._invoke(args, in_place_arg)
        except _Limit:
            truncated = True
            outcome = {'ok': False, 'error': f'Trace stopped after {max_steps} steps.'}
        except BaseException as error:
            outcome = {'ok': False, 'error': _format_error(error)}
        finally:
            _sys.settrace(None)
        try:
            outcome_json = _dumps(outcome, default=_to_plain, allow_nan=False)
        except (TypeError, ValueError) as error:
            outcome_json = _dumps({'ok': False, 'error': str(error)})
        return _dumps({'outcome': _loads(outcome_json), 'steps': steps, 'truncated': truncated}, default=str)

def _format_error(error):
    frames = [frame for frame in _traceback.extract_tb(error.__traceback__) if frame.filename == '<solution.py>']
    where = f" (line {frames[-1].lineno})" if frames else ''
    return f"{type(error).__name__}: {error}{where}"

_sys.setrecursionlimit(3000)
`;

let pyodideReady = null;
let harness = null;

function loadPython() {
  if (!pyodideReady) {
    pyodideReady = loadPyodide({ indexURL: new URL('./pyodide/', import.meta.url).href }).then((pyodide) => {
      const namespace = pyodide.globals.get('dict')();
      pyodide.runPython(HARNESS, { globals: namespace });
      harness = { Session: namespace.get('_Session') };
      // After the runtime and standard library are loaded, remove the browser
      // networking and storage APIs so Python code (via the js module) cannot
      // reach them.
      for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'Worker', 'SharedWorker', 'BroadcastChannel', 'indexedDB', 'caches']) {
        try {
          Object.defineProperty(workerGlobal, name, { value: undefined, configurable: false, writable: false });
        } catch { /* already locked */ }
      }
      return pyodide;
    });
  }
  return pyodideReady;
}

function format(value) {
  let text;
  try {
    const json = JSON.stringify(value);
    text = json === undefined ? String(value) : json;
  } catch {
    text = '[value is not serializable]';
  }
  return text.length > MAX_FORMATTED_CHARS ? `${text.slice(0, MAX_FORMATTED_CHARS)}…` : text;
}

function bounded(value) {
  const text = JSON.stringify(value);
  if (text === undefined) return undefined;
  return text.length > MAX_FORMATTED_CHARS ? '[output omitted: exceeded 12,000 characters]' : JSON.parse(text);
}

async function handle(request) {
  const send = (message) => post({ protocol: PROTOCOL, requestId: request.requestId, ...message });
  try {
    await loadPython();
  } catch (error) {
    send({ event: 'complete', results: [{ passed: false, kind: 'runner-unavailable', error: `Python could not start in this browser: ${error.message}`, input: '', expected: '', got: '' }] });
    return;
  }
  send({ event: 'ready' });

  const testCases = Array.isArray(request.testCases) ? request.testCases : [];
  const compareSpec = request.compare ?? 'exact';
  const inPlaceArg = Number.isInteger(request.inPlaceArg) ? request.inPlaceArg : null;
  const harnessKind = typeof request.harness === 'string' && judge.harnessNames.includes(request.harness) ? request.harness : null;
  const session = harness.Session(String(request.code || ''), harnessKind);
  const setupError = session.error ? session.error.toJs() : null;
  if (setupError) {
    const [kind, message] = setupError;
    send({ event: 'complete', results: [{ passed: false, kind, error: message, input: '', expected: '', got: '' }] });
    session.destroy();
    return;
  }

  if (request.trace && testCases.length) {
    const testCase = testCases[0];
    const traced = JSON.parse(session.trace(JSON.stringify(testCase.input), inPlaceArg, Math.min(Number(request.maxSteps) || 4000, 20000)));
    session.destroy();
    const outcome = traced.outcome;
    const base = { input: format(testCase.input), expected: format(testCase.expected), hidden: false, performance: false };
    const result = outcome.ok
      ? (() => {
        const correct = judge.compare(outcome.value, testCase.expected, compareSpec, testCase.input);
        return { ...base, passed: correct, kind: correct ? 'accepted' : 'wrong-answer', got: format(outcome.value), actualValue: bounded(outcome.value), expectedValue: bounded(testCase.expected), error: null };
      })()
      : { ...base, passed: false, kind: 'runtime', got: '', error: outcome.error };
    send({ event: 'complete', results: [result], trace: { steps: traced.steps, truncated: traced.truncated } });
    return;
  }

  const results = testCases.map((testCase, caseIndex) => {
    send({ event: 'case-started', caseIndex, testSuiteSize: testCases.length, input: format(testCase.input), expected: format(testCase.expected) });
    const outcome = JSON.parse(session.run(JSON.stringify(testCase.input), inPlaceArg));
    const durationMs = Math.round(outcome.ms * 100) / 100;
    const base = {
      hidden: testCase.hidden === true,
      performance: testCase.performance === true,
      input: format(testCase.input),
      expected: format(testCase.expected),
      durationMs,
    };
    if (!outcome.ok) {
      return { ...base, passed: false, kind: 'runtime', got: '', actualValue: undefined, expectedValue: testCase.expected, error: outcome.error };
    }
    const actual = outcome.value;
    const correct = judge.compare(actual, testCase.expected, compareSpec, testCase.input);
    const tooSlow = correct && typeof testCase.timeLimitMs === 'number' && durationMs > testCase.timeLimitMs;
    return {
      ...base,
      passed: correct && !tooSlow,
      kind: tooSlow ? 'too-slow' : correct ? 'accepted' : 'wrong-answer',
      got: format(actual),
      actualValue: bounded(actual),
      expectedValue: bounded(testCase.expected),
      ...(request.collectOutputs ? { output: actual } : {}),
      timeLimitMs: typeof testCase.timeLimitMs === 'number' ? testCase.timeLimitMs : undefined,
      error: tooSlow ? `Correct output, but it took ${durationMs} ms on a large input (limit ${testCase.timeLimitMs} ms).` : null,
    };
  });
  session.destroy();
  send({ event: 'complete', results });
}

workerGlobal.addEventListener('message', (event) => {
  const request = event.data || {};
  if (request.protocol !== PROTOCOL || typeof request.requestId !== 'string') return;
  if (request.warmup) {
    loadPython().then(() => post({ protocol: PROTOCOL, requestId: request.requestId, event: 'ready' }), () => {});
    return;
  }
  handle(request);
});
