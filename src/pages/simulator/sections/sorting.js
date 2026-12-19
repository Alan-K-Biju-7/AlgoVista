// Simulator sections: lesson copy and starter code shown beside each visual lab.
// The visual components themselves load on demand (see ../visualizers.js).

export const SORTING_SECTIONS = [
  {
    id: 'bubble',
    label: 'Bubble Sort',
    phase: 'P3',
    color: '#8b7cf8',
    summary: 'Adjacent swaps, repeated passes, and comparison-heavy sorting.',
    difficulty: 'Beginner',
    outcome: 'Observe how repeated local swaps gradually create global order.',
    prerequisite: 'Loops, swaps, and comparison operators.',
    pattern: 'Pass shrinking, adjacent inversion fixing.',
    examplePrompt: 'Sort a small list while counting swaps.',
    coachTip: 'Notice what becomes guaranteed after each full pass.',
    starterPlan: ['Compare adjacent values', 'Swap when needed', 'Finish one full pass', 'Shrink the unsorted region'],
    editorTemplates: {
      javascript: `function bubbleSort(nums) {
  let swaps = 0;

  for (let end = nums.length - 1; end > 0; end--) {
    let changed = false;

    for (let i = 0; i < end; i++) {
      if (nums[i] > nums[i + 1]) {
        [nums[i], nums[i + 1]] = [nums[i + 1], nums[i]];
        swaps++;
        changed = true;
      }
    }

    if (!changed) break;
  }

  return { nums, swaps };
}`,
      python: `def bubble_sort(nums):
    swaps = 0

    for end in range(len(nums) - 1, 0, -1):
        changed = False
        for i in range(end):
            if nums[i] > nums[i + 1]:
                nums[i], nums[i + 1] = nums[i + 1], nums[i]
                swaps += 1
                changed = True

        if not changed:
            break

    return nums, swaps`,
      cpp: `pair<vector<int>, int> bubbleSort(vector<int> nums) {
    int swaps = 0;

    for (int end = nums.size() - 1; end > 0; end--) {
        bool changed = false;

        for (int i = 0; i < end; i++) {
            if (nums[i] > nums[i + 1]) {
                swap(nums[i], nums[i + 1]);
                swaps++;
                changed = true;
            }
        }

        if (!changed) break;
    }

    return {nums, swaps};
}`,
    },
    problem: {
      title: 'Bubble Sort With Swap Count',
      statement:
        'Sort an array in ascending order using bubble sort and report how many swaps were performed.',
      constraints: ['Need adjacent swaps only', 'Repeated passes are required', 'Can stop early if no swaps happen', 'Time complexity is quadratic in worst case'],
      examples: [
        'Input: [5, 1, 4, 2] → Sorted: [1, 2, 4, 5]',
        'A pass with zero swaps means the array is already sorted',
      ],
      hints: ['What element is guaranteed after each pass?', 'How can a boolean flag help stop early?'],
    },
  },
  {
    id: 'insertion',
    label: 'Insertion Sort',
    phase: 'P3',
    color: '#8b7cf8',
    summary: 'Build a sorted region step by step through insertion and shifting.',
    difficulty: 'Beginner',
    outcome: 'See how partial order grows as each value finds its position.',
    prerequisite: 'Array traversal and shifting values.',
    pattern: 'Growing sorted prefix, local insertion.',
    examplePrompt: 'Insert each number into the right place of a sorted prefix.',
    coachTip: 'Keep the sorted prefix mentally separate from the rest of the array.',
    starterPlan: ['Pick current value', 'Shift larger items right', 'Insert into gap', 'Expand sorted prefix'],
    editorTemplates: {
      javascript: `function insertionSort(nums) {
  for (let i = 1; i < nums.length; i++) {
    const value = nums[i];
    let j = i - 1;

    while (j >= 0 && nums[j] > value) {
      nums[j + 1] = nums[j];
      j--;
    }

    nums[j + 1] = value;
  }

  return nums;
}`,
      python: `def insertion_sort(nums):
    for i in range(1, len(nums)):
        value = nums[i]
        j = i - 1

        while j >= 0 and nums[j] > value:
            nums[j + 1] = nums[j]
            j -= 1

        nums[j + 1] = value

    return nums`,
      cpp: `vector<int> insertionSort(vector<int> nums) {
    for (int i = 1; i < nums.size(); i++) {
        int value = nums[i];
        int j = i - 1;

        while (j >= 0 && nums[j] > value) {
            nums[j + 1] = nums[j];
            j--;
        }

        nums[j + 1] = value;
    }

    return nums;
}`,
    },
    problem: {
      title: 'Insertion Sort Walkthrough',
      statement:
        'Sort an array using insertion sort by growing a sorted prefix one element at a time.',
      constraints: ['Shift larger values right before inserting', 'Sorted region grows from left to right', 'In-place updates are expected', 'Worst-case time is O(n^2)'],
      examples: [
        'Input: [4, 3, 2, 10] → Output: [2, 3, 4, 10]',
        'After each step, the left prefix should stay sorted',
      ],
      hints: ['What part of the array is guaranteed sorted before each insertion?', 'When should shifting stop?'],
    },
  },
  {
    id: 'selection',
    label: 'Selection Sort',
    phase: 'P3',
    color: '#8b7cf8',
    summary: 'Repeated minimum selection and controlled swap placement.',
    difficulty: 'Beginner',
    outcome: 'Develop a clean mental model for selection and fixed progress.',
    prerequisite: 'Nested loops and min tracking.',
    pattern: 'Find-min then place, deterministic progress.',
    examplePrompt: 'Select the minimum value for each array position.',
    coachTip: 'Separate the search phase from the swap phase in your head.',
    starterPlan: ['Mark current index', 'Scan for minimum', 'Swap once per pass', 'Move boundary forward'],
    editorTemplates: {
      javascript: `function selectionSort(nums) {
  for (let i = 0; i < nums.length; i++) {
    let minIdx = i;

    for (let j = i + 1; j < nums.length; j++) {
      if (nums[j] < nums[minIdx]) {
        minIdx = j;
      }
    }

    [nums[i], nums[minIdx]] = [nums[minIdx], nums[i]];
  }

  return nums;
}`,
      python: `def selection_sort(nums):
    for i in range(len(nums)):
        min_idx = i

        for j in range(i + 1, len(nums)):
            if nums[j] < nums[min_idx]:
                min_idx = j

        nums[i], nums[min_idx] = nums[min_idx], nums[i]

    return nums`,
      cpp: `vector<int> selectionSort(vector<int> nums) {
    for (int i = 0; i < nums.size(); i++) {
        int minIdx = i;

        for (int j = i + 1; j < nums.size(); j++) {
            if (nums[j] < nums[minIdx]) {
                minIdx = j;
            }
        }

        swap(nums[i], nums[minIdx]);
    }

    return nums;
}`,
    },
    problem: {
      title: 'Selection Sort Passes',
      statement:
        'Sort an array by repeatedly selecting the minimum element from the unsorted part and placing it at the current index.',
      constraints: ['One selected minimum per pass', 'The left side becomes fixed gradually', 'In-place swapping is expected', 'Worst-case time is O(n^2)'],
      examples: [
        'Input: [64, 25, 12, 22, 11] → Output: [11, 12, 22, 25, 64]',
        'After each pass, one more position is finalized',
      ],
      hints: ['What index should track the current minimum?', 'Why is only one swap needed per pass?'],
    },
  },
  {
    id: 'mergesort',
    label: 'Merge Sort',
    phase: 'P4',
    color: '#f5a623',
    summary: 'Divide-and-conquer splitting, merging, and recursive composition.',
    difficulty: 'Advanced',
    outcome: 'Understand recursive splitting and stable merging mechanics.',
    prerequisite: 'Recursion, temporary arrays, merge logic.',
    pattern: 'Divide and conquer, stable sorting, recursion tree.',
    examplePrompt: 'Sort an unsorted array using merge steps.',
    coachTip: 'Track split boundaries and merge order separately.',
    starterPlan: ['Find midpoint', 'Sort both halves', 'Merge in order', 'Copy leftovers carefully'],
    editorTemplates: {
      javascript: `function mergeSort(nums) {
  if (nums.length <= 1) return nums;

  const mid = Math.floor(nums.length / 2);
  const left = mergeSort(nums.slice(0, mid));
  const right = mergeSort(nums.slice(mid));

  return merge(left, right);
}`,
      python: `def merge_sort(nums):
    if len(nums) <= 1:
        return nums

    mid = len(nums) // 2
    left = merge_sort(nums[:mid])
    right = merge_sort(nums[mid:])

    return merge(left, right)`,
      cpp: `vector<int> mergeSort(vector<int> nums) {
    if (nums.size() <= 1) return nums;

    int mid = nums.size() / 2;
    vector<int> left(nums.begin(), nums.begin() + mid);
    vector<int> right(nums.begin() + mid, nums.end());

    left = mergeSort(left);
    right = mergeSort(right);

    return merge(left, right);
}`,
    },
    problem: {
      title: 'Merge Sort an Array',
      statement:
        'Sort an unsorted array using merge sort by recursively splitting the array and merging sorted halves.',
      constraints: ['Use divide and conquer', 'Need a correct merge routine', 'Stable ordering should be preserved', 'Target time is O(n log n)'],
      examples: [
        'Input: [5, 2, 3, 1] → Output: [1, 2, 3, 5]',
        'Split until single elements, then merge upward',
      ],
      hints: ['What is the base case of the recursion?', 'During merge, which pointer should move next?'],
    },
  },
  {
    id: 'quicksort',
    label: 'Quick Sort',
    phase: 'P4',
    color: '#f5a623',
    summary: 'Pivot partitioning, recursive sorting, and in-place strategy.',
    difficulty: 'Advanced',
    outcome: 'Track pivots, partitions, and recursive boundaries with confidence.',
    prerequisite: 'Pointers, swapping, and recursion basics.',
    pattern: 'Partition around pivot, in-place divide and conquer.',
    examplePrompt: 'Place each pivot so smaller values go left and larger go right.',
    coachTip: 'Make the partition invariant explicit before coding swaps.',
    starterPlan: ['Choose pivot', 'Move pointers inward', 'Partition correctly', 'Recurse on both sides'],
    editorTemplates: {
      javascript: `function quickSort(nums, left = 0, right = nums.length - 1) {
  if (left >= right) return nums;

  const pivot = partition(nums, left, right);
  quickSort(nums, left, pivot - 1);
  quickSort(nums, pivot + 1, right);

  return nums;
}`,
      python: `def quick_sort(nums, left=0, right=None):
    if right is None:
        right = len(nums) - 1

    if left >= right:
        return nums

    pivot = partition(nums, left, right)
    quick_sort(nums, left, pivot - 1)
    quick_sort(nums, pivot + 1, right)
    return nums`,
      cpp: `vector<int>& quickSort(vector<int>& nums, int left, int right) {
    if (left >= right) return nums;

    int pivot = partition(nums, left, right);
    quickSort(nums, left, pivot - 1);
    quickSort(nums, pivot + 1, right);

    return nums;
}`,
    },
    problem: {
      title: 'Quick Sort Partition and Recurse',
      statement:
        'Sort an array using quick sort by choosing a pivot, partitioning the array, and recursively sorting both sides.',
      constraints: ['Partitioning must maintain a correct invariant', 'Recursion uses subarray boundaries', 'In-place approach is preferred', 'Average time target is O(n log n)'],
      examples: [
        'Input: [8, 3, 1, 7, 0, 10, 2] → Output: sorted array',
        'All values smaller than pivot should end up on one side after partition',
      ],
      hints: ['What condition must be true before and after partition?', 'Which indices define the next recursive calls?'],
    },
  },
];
