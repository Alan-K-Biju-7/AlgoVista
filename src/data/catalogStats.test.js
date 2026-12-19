import { NEETCODE150 } from '../pages/practice/neetcode150';
import { PRACTICE_PROBLEM_COUNT } from './catalogStats';

test('the home page problem count matches the catalog', () => {
  expect(PRACTICE_PROBLEM_COUNT).toBe(NEETCODE150.length);
});
