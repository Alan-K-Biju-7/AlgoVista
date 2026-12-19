import { LINEAR_SECTIONS } from './linear';
import { STRUCTURE_SECTIONS } from './structures';
import { SORTING_SECTIONS } from './sorting';
import { SHORTEST_PATH_SECTIONS } from './shortestPaths';

export const SIMULATOR_SECTIONS = [
  ...LINEAR_SECTIONS,
  ...STRUCTURE_SECTIONS,
  ...SORTING_SECTIONS,
  ...SHORTEST_PATH_SECTIONS,
];

export const PHASE_GROUPS = [
  { phase: 'P1', label: 'Linear DS', color: '#00d4aa' },
  { phase: 'P2', label: 'Trees & ADT', color: '#4a9eff' },
  { phase: 'P3', label: 'Sorting & Search', color: '#8b7cf8' },
  { phase: 'P4', label: 'Graphs & Sorting', color: '#f5a623' },
];

export const WORKSPACE_TABS = ['overview', 'problem', 'editor', 'visualize'];
export const EDITOR_LANGUAGES = ['javascript', 'python', 'cpp'];
