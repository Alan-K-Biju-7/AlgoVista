// Python reference solutions, keyed by problem id. Loaded only when a learner
// views the Solution tab in Python, so they do not grow the first page load.
import arraysAndWindows from './arraysAndWindows';
import stacksSearchLists from './stacksSearchLists';
import treesAndHeaps from './treesAndHeaps';
import backtrackingAndGraphs from './backtrackingAndGraphs';
import optimization from './optimization';

export const PYTHON_SOLUTIONS = {
  ...arraysAndWindows,
  ...stacksSearchLists,
  ...treesAndHeaps,
  ...backtrackingAndGraphs,
  ...optimization,
};
