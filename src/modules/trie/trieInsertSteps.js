import { cloneTrie, toChars, TrieNode } from './trieLogic';

export function generateInsertSteps(root, word) {
  const steps = [];
  const w = word.toLowerCase();
  const pathSoFar = [];

  const working = cloneTrie(root);
  steps.push({
    root: cloneTrie(working), highlightPath: [], highlightChar: null, phase: 'start', suggestions: [],
    message: `Insert "${w}". Walk character by character from root — create nodes for any missing letters.`,
  });

  let node = working;
  const chars = toChars(w);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    pathSoFar.push(ch);
    const exists = !!node.children[ch];
    if (!exists) node.children[ch] = new TrieNode();
    steps.push({
      root: cloneTrie(working), highlightPath: [...pathSoFar], highlightChar: ch, phase: 'walk', suggestions: [],
      message: exists
        ? `'${ch}' node already exists — traverse into it.`
        : `'${ch}' node missing — create new TrieNode for '${ch}'.`,
    });
    node = node.children[ch];
  }

  node.isEnd = true;
  node.word = w;
  const newRoot = working;
  steps.push({
    root: newRoot, highlightPath: [...pathSoFar], highlightChar: null, phase: 'done', suggestions: [],
    message: `Mark last node as end-of-word ✓  "${w}" inserted. isEnd = true.`,
  });

  return steps;
}
