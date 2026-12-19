// Test helper: runs public/testRunnerWorker.js inside Node's vm the way a
// browser would (messages arrive through addEventListener), for unit tests.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const PUBLIC = path.resolve(__dirname, '../../../../public');
const workerSource = fs.readFileSync(path.join(PUBLIC, 'testRunnerWorker.js'), 'utf8');

export function runInWorker(request) {
  const messages = [];
  const listeners = [];
  const sandbox = {
    performance: { now: () => Date.now() },
    navigator: {},
    structuredClone,
    postMessage: (message) => messages.push(message),
    addEventListener: (type, listener) => { if (type === 'message') listeners.push(listener); },
    importScripts: (file) => vm.runInContext(fs.readFileSync(path.join(PUBLIC, file), 'utf8'), sandbox),
  };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(workerSource, sandbox, { timeout: 2000 });
  listeners[0]({ data: { protocol: 'algovista-runner-v1', requestId: 'test', ...request } });
  return messages.find((m) => m.event === 'complete');
}
