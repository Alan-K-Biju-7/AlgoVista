// Simulator sections: lesson copy and starter code shown beside each visual lab.
// The visual components themselves load on demand (see ../visualizers.js).

export const STRUCTURE_SECTIONS = [
  {
    id: 'graph',
    label: 'Graph',
    phase: 'P2',
    color: '#4a9eff',
    summary: 'Vertices, edges, traversals, adjacency logic, and connectivity.',
    difficulty: 'Intermediate',
    outcome: 'Map problems to graph models and inspect traversal state clearly.',
    prerequisite: 'Sets, adjacency lists, and traversal fundamentals.',
    pattern: 'DFS, BFS, visited tracking, connected components.',
    examplePrompt: 'Count connected components in an undirected graph.',
    coachTip: 'Decide early whether the graph is directed, weighted, or cyclic.',
    starterPlan: ['Choose graph representation', 'Write visited logic', 'Simulate one traversal', 'Count what changes per node'],
    editorTemplates: {
      javascript: `function countComponents(n, edges) {
  const graph = Array.from({ length: n }, () => []);
  const seen = new Array(n).fill(false);
  let count = 0;

  for (const [u, v] of edges) {
    graph[u].push(v);
    graph[v].push(u);
  }

  function dfs(node) {
    seen[node] = true;
    for (const next of graph[node]) {
      if (!seen[next]) dfs(next);
    }
  }

  for (let node = 0; node < n; node++) {
    if (!seen[node]) {
      count++;
      dfs(node);
    }
  }

  return count;
}`,
      python: `def count_components(n, edges):
    graph = [[] for _ in range(n)]
    seen = [False] * n
    count = 0

    for u, v in edges:
        graph[u].append(v)
        graph[v].append(u)

    def dfs(node):
        seen[node] = True
        for nxt in graph[node]:
            if not seen[nxt]:
                dfs(nxt)

    for node in range(n):
        if not seen[node]:
            count += 1
            dfs(node)

    return count`,
      cpp: `int countComponents(int n, vector<vector<int>>& edges) {
    vector<vector<int>> graph(n);
    vector<bool> seen(n, false);
    int count = 0;

    for (auto& edge : edges) {
        graph[edge[0]].push_back(edge[1]);
        graph[edge[1]].push_back(edge[0]);
    }

    function<void(int)> dfs = [&](int node) {
        seen[node] = true;
        for (int next : graph[node]) {
            if (!seen[next]) dfs(next);
        }
    };

    for (int node = 0; node < n; node++) {
        if (!seen[node]) {
            count++;
            dfs(node);
        }
    }

    return count;
}`,
    },
    problem: {
      title: 'Count Connected Components',
      statement:
        'Given n nodes labeled from 0 to n - 1 and a list of undirected edges, return the number of connected components in the graph.',
      constraints: ['1 <= n <= 2000', 'Graph may be disconnected', 'Edges are undirected', 'Need to avoid recounting visited nodes'],
      examples: [
        'n = 5, edges = [[0,1],[1,2],[3,4]] → Output: 2',
        'n = 4, edges = [] → Output: 4',
      ],
      hints: ['What starts a new component count?', 'How do DFS or BFS prevent double counting?'],
    },
  },
  {
    id: 'heap',
    label: 'Heap',
    phase: 'P2',
    color: '#4a9eff',
    summary: 'Priority-based structure with heapify, insert, and delete behavior.',
    difficulty: 'Intermediate',
    outcome: 'Understand parent-child ordering and priority queue mechanics.',
    prerequisite: 'Tree indexing inside arrays and swap operations.',
    pattern: 'Top-k, greedy selection, priority-driven processing.',
    examplePrompt: 'Return the k largest elements from a stream.',
    coachTip: 'Focus on heap property, not full sorting of the array.',
    starterPlan: ['Define min-heap or max-heap', 'Trace parent-child indices', 'Simulate one sift operation', 'Check the root after updates'],
    editorTemplates: {
      javascript: `function topK(nums, k) {
  const minHeap = [];

  for (const num of nums) {
    pushHeap(minHeap, num);

    if (minHeap.length > k) {
      popHeap(minHeap);
    }
  }

  return minHeap;
}`,
      python: `import heapq

def top_k(nums, k):
    heap = []

    for num in nums:
        heapq.heappush(heap, num)
        if len(heap) > k:
            heapq.heappop(heap)

    return heap`,
      cpp: `vector<int> topK(vector<int>& nums, int k) {
    priority_queue<int, vector<int>, greater<int>> pq;

    for (int num : nums) {
        pq.push(num);
        if (pq.size() > k) {
            pq.pop();
        }
    }

    vector<int> result;
    while (!pq.empty()) {
        result.push_back(pq.top());
        pq.pop();
    }

    return result;
}`,
    },
    problem: {
      title: 'K Largest Elements in a Stream',
      statement:
        'Process a stream of integers and return the k largest elements seen so far after all insertions.',
      constraints: ['Stream can be large', 'Need to keep only useful elements', 'Aim for O(n log k)', 'Heap size should stay bounded by k'],
      examples: [
        'stream = [5, 12, 3, 17, 10], k = 3 → Output: [10, 12, 17] in any order',
        'If current value is smaller than heap minimum, it may be ignored',
      ],
      hints: ['What heap type should track the current top k?', 'What happens when heap size becomes larger than k?'],
    },
  },
  {
    id: 'hashtable',
    label: 'Hash Table',
    phase: 'P2',
    color: '#4a9eff',
    summary: 'Hashing, collisions, bucket behavior, and lookup efficiency.',
    difficulty: 'Intermediate',
    outcome: 'Visualize hashing tradeoffs, collisions, and bucket placement.',
    prerequisite: 'Arrays, modulo intuition, key-value storage.',
    pattern: 'Frequency maps, caching, counting, quick membership checks.',
    examplePrompt: 'Find the first repeated value in an array.',
    coachTip: 'Use the map to remove repeated scanning, not just to store everything.',
    starterPlan: ['Decide key and value meaning', 'Process one element at a time', 'Update frequency or lookup', 'Stop when condition is met'],
    editorTemplates: {
      javascript: `function firstRepeated(nums) {
  const seen = new Set();

  for (const num of nums) {
    if (seen.has(num)) return num;
    seen.add(num);
  }

  return null;
}`,
      python: `def first_repeated(nums):
    seen = set()

    for num in nums:
        if num in seen:
            return num
        seen.add(num)

    return None`,
      cpp: `int firstRepeated(vector<int>& nums) {
    unordered_set<int> seen;

    for (int num : nums) {
        if (seen.count(num)) return num;
        seen.insert(num);
    }

    return -1;
}`,
    },
    problem: {
      title: 'First Repeated Value',
      statement:
        'Given an integer array, return the first value that appears more than once when scanning from left to right.',
      constraints: ['Array length can be large', 'Need fast membership checking', 'Return the repeated value, not its count', 'Prefer O(n) time'],
      examples: [
        'Input: [2, 5, 1, 2, 3, 5, 1] → Output: 2',
        'Input: [1, 2, 3, 4] → Output: no repeated value',
      ],
      hints: ['What information should be stored after seeing each value?', 'When can you return immediately?'],
    },
  },
  {
    id: 'trie',
    label: 'Trie',
    phase: 'P2',
    color: '#4a9eff',
    summary: 'Prefix-based lookup, branching paths, and string search structure.',
    difficulty: 'Intermediate',
    outcome: 'Think in prefixes and branching character paths for fast lookup.',
    prerequisite: 'Strings, character iteration, tree basics.',
    pattern: 'Prefix search, autocomplete, dictionary matching.',
    examplePrompt: 'Build autocomplete suggestions for a search box.',
    coachTip: 'Treat each character like a branching decision, not a full string compare.',
    starterPlan: ['Walk one character at a time', 'Create missing nodes', 'Mark word endings', 'Verify one prefix query'],
    editorTemplates: {
      javascript: `class TrieNode {
  constructor() {
    this.children = {};
    this.isWord = false;
  }
}

function insert(root, word) {
  let node = root;
  for (const ch of word) {
    if (!node.children[ch]) {
      node.children[ch] = new TrieNode();
    }
    node = node.children[ch];
  }
  node.isWord = true;
}`,
      python: `class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False

def insert(root, word):
    node = root
    for ch in word:
        if ch not in node.children:
            node.children[ch] = TrieNode()
        node = node.children[ch]
    node.is_word = True`,
      cpp: `struct TrieNode {
    unordered_map<char, TrieNode*> children;
    bool isWord = false;
};

void insert(TrieNode* root, string word) {
    TrieNode* node = root;

    for (char ch : word) {
        if (!node->children.count(ch)) {
            node->children[ch] = new TrieNode();
        }
        node = node->children[ch];
    }

    node->isWord = true;
}`,
    },
    problem: {
      title: 'Autocomplete Prefix Search',
      statement:
        'Design a trie that stores words and returns all words that begin with a given prefix.',
      constraints: ['Words contain lowercase English letters', 'Prefix queries may be frequent', 'Insertion and prefix walk should be efficient', 'Need a word-end marker'],
      examples: [
        'Insert: apple, app, apt → Query: "ap" → Output includes apple, app, apt',
        'Query: "bat" with no branch → Output: empty list',
      ],
      hints: ['What should each node store besides child references?', 'What happens if a prefix path breaks early?'],
    },
  },
  {
    id: 'bsearch',
    label: 'Binary Search',
    phase: 'P3',
    color: '#8b7cf8',
    summary: 'Midpoint reasoning, shrinking search space, and sorted-array logic.',
    difficulty: 'Beginner',
    outcome: 'Practice boundary updates and off-by-one safe reasoning.',
    prerequisite: 'Sorted arrays and loop invariants.',
    pattern: 'Lower bound, upper bound, answer-space search.',
    examplePrompt: 'Find the first index where value is at least target.',
    coachTip: 'Write down the meaning of left and right before entering the loop.',
    starterPlan: ['Define search interval', 'Choose loop condition', 'Update one boundary only', 'Return the invariant result'],
    editorTemplates: {
      javascript: `function lowerBound(nums, target) {
  let left = 0;
  let right = nums.length;

  while (left < right) {
    const mid = Math.floor((left + right) / 2);

    if (nums[mid] < target) {
      left = mid + 1;
    } else {
      right = mid;
    }
  }

  return left;
}`,
      python: `def lower_bound(nums, target):
    left, right = 0, len(nums)

    while left < right:
        mid = (left + right) // 2
        if nums[mid] < target:
            left = mid + 1
        else:
            right = mid

    return left`,
      cpp: `int lowerBound(vector<int>& nums, int target) {
    int left = 0, right = nums.size();

    while (left < right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] < target) {
            left = mid + 1;
        } else {
            right = mid;
        }
    }

    return left;
}`,
    },
    problem: {
      title: 'First Position Greater Than or Equal to Target',
      statement:
        'Given a sorted array and a target value, return the first index where the value is greater than or equal to the target.',
      constraints: ['Array is sorted in non-decreasing order', 'Duplicates may exist', 'Need boundary-safe logic', 'Prefer O(log n) time'],
      examples: [
        'Input: nums = [1,2,4,4,5], target = 4 → Output: 2',
        'Input: nums = [1,3,5], target = 2 → Output: 1',
      ],
      hints: ['Should you move right when nums[mid] equals target?', 'What invariant should remain true after each update?'],
    },
  },
];
