// Python reference solutions, keyed by problem id. Loaded only when a learner
// views the Solution tab in Python, so they do not grow the first page load.
import linear from './linear';
import nonlinear from './nonlinear';
import optimization from './optimization';

export const PYTHON_SOLUTIONS = { ...linear, ...nonlinear, ...optimization };
