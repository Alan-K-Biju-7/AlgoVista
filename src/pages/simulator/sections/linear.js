// Simulator sections: lesson copy and starter code shown beside each visual lab.
// The visual components themselves load on demand (see ../visualizers.js).

export const LINEAR_SECTIONS = [
  {
    id: 'array',
    label: 'Array',
    phase: 'P1',
    color: '#00d4aa',
    summary: 'Index-based storage, traversal, updates, and shifting operations.',
    difficulty: 'Beginner',
    outcome: 'Understand contiguous memory, indexing, and common mutations.',
    prerequisite: 'Comfort with loops, variables, and zero-based indexing.',
    pattern: 'Two pointers, sliding window, prefix processing.',
    examplePrompt: 'Find the maximum sum subarray of size k.',
    coachTip: 'Track exactly what each index means before you optimize anything.',
    starterPlan: ['Read the prompt slowly', 'Write brute force first', 'Identify repeated work', 'Map it to a known pattern'],
    editorTemplates: {
      javascript: `function maxSumSubarray(nums, k) {
  let windowSum = 0;
  let best = -Infinity;

  for (let i = 0; i < nums.length; i++) {
    windowSum += nums[i];

    if (i >= k) {
      windowSum -= nums[i - k];
    }

    if (i >= k - 1) {
      best = Math.max(best, windowSum);
    }
  }

  return best;
}`,
      python: `def max_sum_subarray(nums, k):
    window_sum = 0
    best = float("-inf")

    for i, value in enumerate(nums):
        window_sum += value

        if i >= k:
            window_sum -= nums[i - k]

        if i >= k - 1:
            best = max(best, window_sum)

    return best`,
      cpp: `int maxSumSubarray(vector<int>& nums, int k) {
    int windowSum = 0;
    int best = INT_MIN;

    for (int i = 0; i < nums.size(); i++) {
        windowSum += nums[i];

        if (i >= k) {
            windowSum -= nums[i - k];
        }

        if (i >= k - 1) {
            best = max(best, windowSum);
        }
    }

    return best;
}`,
    },
    problem: {
      title: 'Maximum Sum Subarray of Size K',
      statement:
        'Given an integer array and a positive integer k, return the maximum sum of any contiguous subarray of size k.',
      constraints: ['1 <= array length <= 10^5', 'Values may be negative', 'Need a contiguous window', 'Target time should be near O(n)'],
      examples: [
        'Input: nums = [2, 1, 5, 1, 3, 2], k = 3 → Output: 9',
        'Input: nums = [-1, -2, -3, -4], k = 2 → Output: -3',
      ],
      hints: ['What part of the sum changes when the window moves by one?', 'Can you reuse the previous window sum instead of recomputing it?'],
    },
  },
  {
    id: 'linkedlist',
    label: 'Linked List',
    phase: 'P1',
    color: '#00d4aa',
    summary: 'Node connections, pointer movement, insertion, and deletion flow.',
    difficulty: 'Beginner',
    outcome: 'Track references clearly and reason about node-by-node changes.',
    prerequisite: 'Pointers or references, null checks, iterative traversal.',
    pattern: 'Fast and slow pointers, dummy node, pointer rewiring.',
    examplePrompt: 'Reverse a linked list in-place.',
    coachTip: 'Draw next pointers before changing them so you never lose the chain.',
    starterPlan: ['Name current and next pointers', 'Sketch one small list', 'Simulate one mutation', 'Only then code the loop'],
    editorTemplates: {
      javascript: `function reverseList(head) {
  let prev = null;
  let curr = head;

  while (curr) {
    const nextNode = curr.next;
    curr.next = prev;
    prev = curr;
    curr = nextNode;
  }

  return prev;
}`,
      python: `def reverse_list(head):
    prev = None
    curr = head

    while curr:
        next_node = curr.next
        curr.next = prev
        prev = curr
        curr = next_node

    return prev`,
      cpp: `ListNode* reverseList(ListNode* head) {
    ListNode* prev = nullptr;
    ListNode* curr = head;

    while (curr) {
        ListNode* nextNode = curr->next;
        curr->next = prev;
        prev = curr;
        curr = nextNode;
    }

    return prev;
}`,
    },
    problem: {
      title: 'Reverse a Linked List',
      statement:
        'Given the head of a singly linked list, reverse the list and return the new head.',
      constraints: ['Number of nodes is in the range [0, 5000]', 'Do not create a second full list', 'Rewire pointers safely', 'Aim for O(n) time'],
      examples: [
        'Input: 1 -> 2 -> 3 -> 4 -> 5 → Output: 5 -> 4 -> 3 -> 2 -> 1',
        'Input: 1 -> 2 → Output: 2 -> 1',
      ],
      hints: ['What pointer do you lose if you overwrite next too early?', 'Can you keep prev, curr, and next in each step?'],
    },
  },
  {
    id: 'stack',
    label: 'Stack',
    phase: 'P1',
    color: '#00d4aa',
    summary: 'LIFO behavior with push, pop, peek, and execution-style thinking.',
    difficulty: 'Beginner',
    outcome: 'Build intuition for undo flows, recursion, and nested evaluation.',
    prerequisite: 'Arrays, loops, and conditional branching.',
    pattern: 'Monotonic stack, bracket matching, call stack simulation.',
    examplePrompt: 'Validate whether a parentheses string is balanced.',
    coachTip: 'Ask what the stack should contain after every character or step.',
    starterPlan: ['Define what goes on the stack', 'List push and pop cases', 'Simulate with a tiny input', 'Check the final stack state'],
    editorTemplates: {
      javascript: `function isValid(s) {
  const stack = [];
  const pairs = { ')': '(', ']': '[', '}': '{' };

  for (const ch of s) {
    if (!pairs[ch]) {
      stack.push(ch);
      continue;
    }

    if (stack.pop() !== pairs[ch]) {
      return false;
    }
  }

  return stack.length === 0;
}`,
      python: `def is_valid(s):
    stack = []
    pairs = {')': '(', ']': '[', '}': '{'}

    for ch in s:
        if ch not in pairs:
            stack.append(ch)
            continue

        if not stack or stack.pop() != pairs[ch]:
            return False

    return len(stack) == 0`,
      cpp: `bool isValid(string s) {
    stack<char> st;
    unordered_map<char, char> pairs = {
        {')', '('}, {']', '['}, {'}', '{'}
    };

    for (char ch : s) {
        if (!pairs.count(ch)) {
            st.push(ch);
            continue;
        }

        if (st.empty() || st.top() != pairs[ch]) {
            return false;
        }

        st.pop();
    }

    return st.empty();
}`,
    },
    problem: {
      title: 'Valid Parentheses',
      statement:
        'Given a string containing only brackets (), {}, and [], determine whether the input string is valid.',
      constraints: ['1 <= string length <= 10^4', 'Every closing bracket must match type', 'Order matters', 'Use linear time if possible'],
      examples: [
        'Input: "()[]{}" → Output: true',
        'Input: "([)]" → Output: false',
      ],
      hints: ['What should the top of the stack represent?', 'When do you immediately know the string is invalid?'],
    },
  },
  {
    id: 'queue',
    label: 'Queue',
    phase: 'P1',
    color: '#00d4aa',
    summary: 'FIFO processing with enqueue, dequeue, and ordering intuition.',
    difficulty: 'Beginner',
    outcome: 'Understand service order, buffering, and breadth-first processing.',
    prerequisite: 'Basic arrays and front/back update logic.',
    pattern: 'Level-order traversal, task scheduling, stream buffering.',
    examplePrompt: 'Simulate a queue of requests arriving over time.',
    coachTip: 'Be explicit about what enters first and what leaves first.',
    starterPlan: ['Mark front and back clearly', 'Trace two enqueue operations', 'Trace one dequeue', 'Confirm order is preserved'],
    editorTemplates: {
      javascript: `class RecentCounter {
  constructor() {
    this.queue = [];
  }

  ping(t) {
    this.queue.push(t);

    while (this.queue[0] < t - 3000) {
      this.queue.shift();
    }

    return this.queue.length;
  }
}`,
      python: `from collections import deque

class RecentCounter:
    def __init__(self):
        self.queue = deque()

    def ping(self, t):
        self.queue.append(t)

        while self.queue and self.queue[0] < t - 3000:
            self.queue.popleft()

        return len(self.queue)`,
      cpp: `class RecentCounter {
public:
    queue<int> q;

    int ping(int t) {
        q.push(t);

        while (!q.empty() && q.front() < t - 3000) {
            q.pop();
        }

        return q.size();
    }
};`,
    },
    problem: {
      title: 'Number of Recent Calls',
      statement:
        'Implement a class that counts requests made in the last 3000 milliseconds, where each new request arrives in increasing time order.',
      constraints: ['Times are strictly increasing', 'Need efficient eviction of old requests', 'Many queries may occur', 'A queue-based approach is expected'],
      examples: [
        'ping(1) → 1, ping(100) → 2, ping(3001) → 3, ping(3002) → 3',
        'Requests older than current time minus 3000 should be removed',
      ],
      hints: ['Which end should receive new timestamps?', 'Which end should remove expired timestamps?'],
    },
  },
  {
    id: 'bst',
    label: 'BST',
    phase: 'P2',
    color: '#4a9eff',
    summary: 'Binary search tree operations, ordering rules, and recursive paths.',
    difficulty: 'Intermediate',
    outcome: 'Reason about ordered insertion, lookup, and tree traversal paths.',
    prerequisite: 'Recursion, tree terminology, binary decisions.',
    pattern: 'Ordered recursion, subtree bounds, successor/predecessor logic.',
    examplePrompt: 'Validate whether a binary tree is a BST.',
    coachTip: 'Think in value ranges, not just parent-child comparisons.',
    starterPlan: ['State the BST rule', 'Decide recursive information', 'Test a broken edge case', 'Then implement bounds cleanly'],
    editorTemplates: {
      javascript: `function isValidBST(root, low = -Infinity, high = Infinity) {
  if (!root) return true;
  if (root.val <= low || root.val >= high) return false;

  return (
    isValidBST(root.left, low, root.val) &&
    isValidBST(root.right, root.val, high)
  );
}`,
      python: `def is_valid_bst(root, low=float("-inf"), high=float("inf")):
    if not root:
        return True

    if root.val <= low or root.val >= high:
        return False

    return (
        is_valid_bst(root.left, low, root.val)
        and
        is_valid_bst(root.right, root.val, high)
    )`,
      cpp: `bool isValidBST(TreeNode* root, long low = LONG_MIN, long high = LONG_MAX) {
    if (!root) return true;
    if (root->val <= low || root->val >= high) return false;

    return isValidBST(root->left, low, root->val) &&
           isValidBST(root->right, root->val, high);
}`,
    },
    problem: {
      title: 'Validate Binary Search Tree',
      statement:
        'Given the root of a binary tree, determine whether it is a valid binary search tree.',
      constraints: ['Node values can be large positive or negative integers', 'Every node in left subtree must be smaller', 'Every node in right subtree must be larger', 'Need a full-tree check, not only parent-child checks'],
      examples: [
        'Input: [2,1,3] → Output: true',
        'Input: [5,1,4,null,null,3,6] → Output: false',
      ],
      hints: ['What range of values is valid for each subtree?', 'Why is comparing only with the parent insufficient?'],
    },
  },
  {
    id: 'avl',
    label: 'AVL Tree',
    phase: 'P2',
    color: '#4a9eff',
    summary: 'Self-balancing tree behavior with rotations and height updates.',
    difficulty: 'Intermediate',
    outcome: 'See how rotations preserve balance after insertions and deletions.',
    prerequisite: 'BST basics, tree height, recursion.',
    pattern: 'Rebalancing, LL/LR/RR/RL rotations, height propagation.',
    examplePrompt: 'Insert a sequence of keys and rebalance after each step.',
    coachTip: 'Memorize rotation triggers visually before coding the cases.',
    starterPlan: ['Compute balance factor', 'Identify imbalance type', 'Apply correct rotation', 'Update heights afterward'],
    editorTemplates: {
      javascript: `function getBalance(node) {
  return node ? height(node.left) - height(node.right) : 0;
}

function rebalance(node) {
  const balance = getBalance(node);

  if (balance > 1 && getBalance(node.left) >= 0) {
    return rotateRight(node);
  }

  if (balance > 1 && getBalance(node.left) < 0) {
    node.left = rotateLeft(node.left);
    return rotateRight(node);
  }

  if (balance < -1 && getBalance(node.right) <= 0) {
    return rotateLeft(node);
  }

  if (balance < -1 && getBalance(node.right) > 0) {
    node.right = rotateRight(node.right);
    return rotateLeft(node);
  }

  return node;
}`,
      python: `def rebalance(node):
    balance = get_balance(node)

    if balance > 1 and get_balance(node.left) >= 0:
        return rotate_right(node)

    if balance > 1 and get_balance(node.left) < 0:
        node.left = rotate_left(node.left)
        return rotate_right(node)

    if balance < -1 and get_balance(node.right) <= 0:
        return rotate_left(node)

    if balance < -1 and get_balance(node.right) > 0:
        node.right = rotate_right(node.right)
        return rotate_left(node)

    return node`,
      cpp: `Node* rebalance(Node* node) {
    int balance = getBalance(node);

    if (balance > 1 && getBalance(node->left) >= 0) {
        return rotateRight(node);
    }

    if (balance > 1 && getBalance(node->left) < 0) {
        node->left = rotateLeft(node->left);
        return rotateRight(node);
    }

    if (balance < -1 && getBalance(node->right) <= 0) {
        return rotateLeft(node);
    }

    if (balance < -1 && getBalance(node->right) > 0) {
        node->right = rotateRight(node->right);
        return rotateLeft(node);
    }

    return node;
}`,
    },
    problem: {
      title: 'AVL Insert and Rebalance',
      statement:
        'Insert keys into an AVL tree one by one and rebalance after each insertion so that the balance factor of every node stays within the allowed range.',
      constraints: ['Balance factor must remain between -1 and 1', 'Rotations must preserve BST order', 'Height updates are required after structural changes', 'Insertion should remain logarithmic on balanced trees'],
      examples: [
        'Insert [30, 20, 10] → right rotation needed',
        'Insert [30, 10, 20] → left-right rotation needed',
      ],
      hints: ['Which four imbalance cases can happen after insertion?', 'When should height be updated relative to rotation?'],
    },
  },
];
