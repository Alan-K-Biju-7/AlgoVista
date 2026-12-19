#!/usr/bin/env node
/*
 * Writes server/tutor/problemKnowledge.json: the server-owned facts the tutor
 * grounds its answers in (statement, examples, technique, invariant,
 * complexity and the hint ladder) for every catalog problem. The client may
 * only send a problem id, so without this the tutor knows just the title.
 *   node scripts/build-tutor-knowledge.mjs          write the file
 *   node scripts/build-tutor-knowledge.mjs --check  fail if it is out of date
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'server/tutor/problemKnowledge.json');
const check = process.argv.includes('--check');

const server = await createServer({ root: ROOT, configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { getAllProblemsFlat } = await server.ssrLoadModule('/src/pages/practice/allProblems.js');
  const { patternFor } = await server.ssrLoadModule('/src/pages/train/patternCatalog.js');
  const { buildStoryMode } = await server.ssrLoadModule('/src/pages/practice/storyMode.js');

  const knowledge = {};
  for (const problem of getAllProblemsFlat().sort((a, b) => a.id.localeCompare(b.id))) {
    const info = patternFor(problem.id);
    const story = buildStoryMode(problem);
    knowledge[problem.id] = {
      statement: problem.description,
      examples: (problem.examples || []).slice(0, 3).map((e) => ({ input: String(e.input), output: String(e.output) })),
      invariant: story.invariant,
      technique: info ? { name: info.technique.name, structure: info.technique.structure, idea: info.technique.idea, cue: info.technique.cue } : null,
      clue: info?.clue || '',
      timeO: problem.timeO || '',
      spaceO: problem.spaceO || '',
      explanation: problem.pattern_explanation || '',
      hints: (problem.hints || []).slice(0, 4),
      pitfalls: story.pitfalls.filter((p) => !/^Do not start coding/.test(p)),
    };
  }
  const text = `${JSON.stringify(knowledge, null, 1)}\n`;
  if (check) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (current !== text) {
      console.error('server/tutor/problemKnowledge.json is out of date. Run: node scripts/build-tutor-knowledge.mjs');
      process.exitCode = 1;
    } else {
      console.log(`Tutor knowledge is up to date (${Object.keys(knowledge).length} problems).`);
    }
  } else {
    fs.writeFileSync(OUT, text);
    console.log(`Wrote tutor knowledge for ${Object.keys(knowledge).length} problems (${Math.round(text.length / 1024)} KB).`);
  }
} finally {
  await server.close();
}
