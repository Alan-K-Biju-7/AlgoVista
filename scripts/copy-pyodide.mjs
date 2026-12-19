#!/usr/bin/env node
// Copies the Pyodide runtime from node_modules into public/pyodide so Python
// runs from the app's own origin (no CDN, works with strict CSP and offline).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'node_modules/pyodide');
const TARGET = path.join(ROOT, 'public/pyodide');
const FILES = ['pyodide.js', 'pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json', 'package.json'];

fs.mkdirSync(TARGET, { recursive: true });
for (const file of FILES) {
  const from = path.join(SOURCE, file);
  if (!fs.existsSync(from)) continue;
  const to = path.join(TARGET, file);
  if (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(from).size) fs.copyFileSync(from, to);
}
console.log(`Pyodide runtime ready in public/pyodide (${FILES.filter((f) => fs.existsSync(path.join(TARGET, f))).length} files).`);
