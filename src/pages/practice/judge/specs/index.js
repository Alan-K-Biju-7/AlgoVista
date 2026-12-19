// All judge test generators, keyed by problem id. See judge/README.md.
import linear from './linear';
import structures from './structures';
import searchAndGraphs from './searchAndGraphs';
import optimization from './optimization';

export const JUDGE_SPECS = {
  ...linear,
  ...structures,
  ...searchAndGraphs,
  ...optimization,
};
