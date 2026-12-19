import { buildStoryMode } from './storyMode';
import { patternFor } from '../train/patternCatalog';

export const LEVELS = [
  { id: 'new', label: "I'm new", short: 'New' },
  { id: 'intuition', label: 'Intuition', short: 'Intuition' },
  { id: 'steps', label: 'Step by step', short: 'Steps' },
  { id: 'interview', label: 'Interview-ready', short: 'Interview' },
];
export const LEVEL_STORAGE_KEY = 'algovista.explain.level.v1';

const upperFirst = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
const lowerFirst = (text) => (text ? text.charAt(0).toLowerCase() + text.slice(1) : '');
const stripDot = (text) => String(text || '').trim().replace(/[.\s]+$/, '');

function example(problem) {
  const ex = problem.examples?.[0];
  return ex ? { input: ex.input, output: ex.output } : null;
}

/**
 * Four explanations of one problem, from plain words to what to say in an
 * interview. Built from the problem's own fields (description, hints,
 * pattern explanation, complexity) and the technique map, so every problem
 * gets all four without hand-written copies drifting apart.
 */
export function buildExplanationLayers(problem) {
  const story = buildStoryMode(problem);
  const info = patternFor(problem.id);
  const technique = info?.technique;
  const ex = example(problem);
  const hints = (problem.hints || []).filter(Boolean);

  return {
    new: {
      title: 'In plain words',
      paragraphs: [
        stripDot(problem.description) + '.',
        `Picture ${story.setting}.${technique ? ` The trick is to ${lowerFirst(stripDot(technique.idea))}.` : ''}`,
      ],
      example: ex,
      takeaway: technique ? `This kind of problem shows up whenever you need to ${stripDot(info.clue)}.` : null,
    },
    intuition: {
      title: technique ? `Why ${technique.name.toLowerCase()} works here` : 'Why this approach works',
      paragraphs: [
        info ? `The signal in the statement: ${stripDot(info.clue)}.` : null,
        technique ? `${stripDot(technique.idea)}.` : null,
        problem.pattern_explanation || null,
        'A first, slow idea is usually to try every possibility; the technique removes the repeated work that makes that slow.',
      ].filter(Boolean),
      takeaway: technique ? `Recognise it next time: look for ${stripDot(technique.cue)}.` : null,
    },
    steps: {
      title: 'Step by step',
      steps: [
        ex ? `Work the first example by hand: ${ex.input} should give ${ex.output}.` : 'Work a tiny example by hand first.',
        technique ? `Set up the ${technique.structure.toLowerCase()} you will need.` : 'Set up the state you need to remember.',
        ...hints,
        `Return the answer, then check it against the edge cases.`,
      ],
      takeaway: 'Each step should change the state in a way you can explain in one sentence.',
    },
    interview: {
      title: 'Interview-ready',
      facts: [
        ['Technique', technique ? technique.name : problem.pattern],
        ['Invariant', `${upperFirst(stripDot(story.invariant))}.`],
        ['Time', problem.timeO || info?.complexity || 'Work it out from the loops.'],
        ['Space', problem.spaceO || '—'],
        ['Edge cases and traps', story.pitfalls.filter((p) => !/^Do not start coding/.test(p)).join(' ')],
      ],
      script: technique
        ? `"Because the problem asks me to ${lowerFirst(stripDot(info.clue))}, I'll use ${technique.name.toLowerCase()}: ${lowerFirst(stripDot(technique.idea))}. That gives ${problem.timeO || info.complexity} time and ${problem.spaceO || 'constant extra'} space. I'll check ${story.pitfalls.length ? 'empty input, one item and duplicates' : 'the edge cases'} before I finish."`
        : null,
    },
  };
}

export function readLevel(storage = globalThis.localStorage) {
  try {
    const value = storage?.getItem(LEVEL_STORAGE_KEY);
    return LEVELS.some((l) => l.id === value) ? value : 'new';
  } catch {
    return 'new';
  }
}

export function saveLevel(level, storage = globalThis.localStorage) {
  try {
    storage?.setItem(LEVEL_STORAGE_KEY, level);
  } catch {
    // The choice still applies for this visit.
  }
}
