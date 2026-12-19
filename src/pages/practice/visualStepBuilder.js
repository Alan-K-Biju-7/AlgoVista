import { genericSteps } from './visualSteps/shared';
import { twoSumSteps, groupAnagramsSteps, containsDuplicateSteps, productExceptSelfSteps, validAnagramSteps, validPalindromeSteps, stockProfitSteps } from './visualSteps/arraySteps';
import { longestSubstringSteps, binarySearchSteps, reverseLinkedListSteps, stackParenthesesSteps, dailyTemperaturesSteps, numberOfIslandsSteps } from './visualSteps/structureSteps';

export function buildVisualSteps(problem) {
  if (problem.id === 'two-sum') return twoSumSteps(problem);
  if (problem.id === 'group-anagrams') return groupAnagramsSteps(problem);
  if (problem.id === 'contains-duplicate') return containsDuplicateSteps(problem);
  if (problem.id === 'product-except-self') return productExceptSelfSteps(problem);
  if (problem.id === 'valid-anagram') return validAnagramSteps(problem);
  if (problem.id === 'valid-palindrome') return validPalindromeSteps(problem);
  if (problem.id === 'best-time-to-buy-and-sell-stock') return stockProfitSteps(problem);
  if (problem.id === 'longest-substring-without-repeating-characters') return longestSubstringSteps(problem);
  if (problem.id === 'binary-search') return binarySearchSteps(problem);
  if (problem.id === 'reverse-linked-list') return reverseLinkedListSteps(problem);
  if (problem.id === 'valid-parentheses') return stackParenthesesSteps(problem);
  if (problem.id === 'daily-temperatures') return dailyTemperaturesSteps(problem);
  if (problem.id === 'number-of-islands') return numberOfIslandsSteps(problem);
  return genericSteps(problem);
}
