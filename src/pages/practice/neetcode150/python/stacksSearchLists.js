// Python reference solutions: Stack, Binary Search and Linked List.

export default {
  'valid-parentheses': String.raw`def solve(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack`,

  'min-stack': String.raw`class MinStack:
    def __init__(self):
        self.stack = []  # (value, minimum so far)

    def push(self, value):
        low = min(value, self.stack[-1][1]) if self.stack else value
        self.stack.append((value, low))

    def pop(self):
        self.stack.pop()

    def top(self):
        return self.stack[-1][0]

    def getMin(self):
        return self.stack[-1][1]

def solve(ops):
    stack, out = MinStack(), []
    for op, *args in ops:
        result = getattr(stack, op)(*args)
        if op in ("top", "getMin"):
            out.append(result)
    return out`,

  'evaluate-reverse-polish-notation': String.raw`def solve(tokens):
    stack = []
    for token in tokens:
        if token in ("+", "-", "*", "/"):
            b, a = stack.pop(), stack.pop()
            if token == "+":
                stack.append(a + b)
            elif token == "-":
                stack.append(a - b)
            elif token == "*":
                stack.append(a * b)
            else:
                stack.append(int(a / b))  # truncate toward zero
        else:
            stack.append(int(token))
    return stack[0]`,

  'generate-parentheses': String.raw`def solve(n):
    result = []

    def build(text, opened, closed):
        if len(text) == 2 * n:
            result.append(text)
            return
        if opened < n:
            build(text + "(", opened + 1, closed)
        if closed < opened:
            build(text + ")", opened, closed + 1)

    build("", 0, 0)
    return result`,

  'daily-temperatures': String.raw`def solve(temperatures):
    answer = [0] * len(temperatures)
    stack = []  # indexes still waiting for a warmer day
    for i, temp in enumerate(temperatures):
        while stack and temperatures[stack[-1]] < temp:
            j = stack.pop()
            answer[j] = i - j
        stack.append(i)
    return answer`,

  'car-fleet': String.raw`def solve(target, position, speed):
    fleets, slowest = 0, 0.0
    for pos, spd in sorted(zip(position, speed), reverse=True):
        arrival = (target - pos) / spd
        if arrival > slowest:  # cannot catch the fleet ahead
            fleets += 1
            slowest = arrival
    return fleets`,

  'largest-rectangle-in-histogram': String.raw`def solve(heights):
    stack = []  # (start index, height), heights increasing
    best = 0
    for i, h in enumerate(heights + [0]):
        start = i
        while stack and stack[-1][1] >= h:
            index, height = stack.pop()
            best = max(best, height * (i - index))
            start = index
        stack.append((start, h))
    return best`,

  'binary-search': String.raw`def solve(nums, target):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`,

  'search-a-2d-matrix': String.raw`def solve(matrix, target):
    rows, cols = len(matrix), len(matrix[0])
    low, high = 0, rows * cols - 1
    while low <= high:
        mid = (low + high) // 2
        value = matrix[mid // cols][mid % cols]
        if value == target:
            return True
        if value < target:
            low = mid + 1
        else:
            high = mid - 1
    return False`,

  'koko-eating-bananas': String.raw`def solve(piles, h):
    low, high = 1, max(piles)
    while low < high:
        speed = (low + high) // 2
        hours = sum((pile + speed - 1) // speed for pile in piles)
        if hours <= h:
            high = speed
        else:
            low = speed + 1
    return low`,

  'find-minimum-in-rotated-sorted-array': String.raw`def solve(nums):
    low, high = 0, len(nums) - 1
    while low < high:
        mid = (low + high) // 2
        if nums[mid] > nums[high]:
            low = mid + 1
        else:
            high = mid
    return nums[low]`,

  'search-in-rotated-sorted-array': String.raw`def solve(nums, target):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        if nums[low] <= nums[mid]:  # left half is sorted
            if nums[low] <= target < nums[mid]:
                high = mid - 1
            else:
                low = mid + 1
        else:  # right half is sorted
            if nums[mid] < target <= nums[high]:
                low = mid + 1
            else:
                high = mid - 1
    return -1`,

  'time-based-key-value-store': String.raw`from bisect import bisect_right
from collections import defaultdict

class TimeMap:
    def __init__(self):
        self.times = defaultdict(list)
        self.values = defaultdict(list)

    def set(self, key, value, timestamp):
        self.times[key].append(timestamp)
        self.values[key].append(value)

    def get(self, key, timestamp):
        i = bisect_right(self.times[key], timestamp)
        return self.values[key][i - 1] if i else ""

def solve(ops):
    store, out = TimeMap(), []
    for op, *args in ops:
        if op == "set":
            store.set(*args)
        else:
            out.append(store.get(*args))
    return out`,

  'median-of-two-sorted-arrays': String.raw`def solve(nums1, nums2):
    a, b = (nums1, nums2) if len(nums1) <= len(nums2) else (nums2, nums1)
    total = len(a) + len(b)
    half = total // 2
    low, high = 0, len(a)
    while True:
        i = (low + high) // 2        # take i items from a
        j = half - i                 # and the rest from b
        a_left = a[i - 1] if i > 0 else float("-inf")
        a_right = a[i] if i < len(a) else float("inf")
        b_left = b[j - 1] if j > 0 else float("-inf")
        b_right = b[j] if j < len(b) else float("inf")
        if a_left <= b_right and b_left <= a_right:
            if total % 2:
                return min(a_right, b_right)
            return (max(a_left, b_left) + min(a_right, b_right)) / 2
        if a_left > b_right:
            high = i - 1
        else:
            low = i + 1`,

  'reverse-linked-list': String.raw`class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(values):
    head = None
    for value in reversed(values):
        head = ListNode(value, head)
    return head

def to_list(node):
    out = []
    while node:
        out.append(node.val)
        node = node.next
    return out

def solve(values):
    prev, node = None, build(values)
    while node:
        node.next, prev, node = prev, node, node.next
    return to_list(prev)`,

  'merge-two-sorted-lists': String.raw`class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(values):
    head = None
    for value in reversed(values):
        head = ListNode(value, head)
    return head

def solve(list1, list2):
    a, b = build(list1), build(list2)
    dummy = tail = ListNode(0)
    while a and b:
        if a.val <= b.val:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b
    out, node = [], dummy.next
    while node:
        out.append(node.val)
        node = node.next
    return out`,

  'reorder-list': String.raw`def solve(values):
    # Alternate between the front and the back of the list.
    out, left, right = [], 0, len(values) - 1
    while left <= right:
        out.append(values[left])
        if left != right:
            out.append(values[right])
        left, right = left + 1, right - 1
    return out`,

  'remove-nth-node-from-end-of-list': String.raw`class ListNode:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def solve(values, n):
    dummy = ListNode(0)
    tail = dummy
    for value in values:
        tail.next = ListNode(value)
        tail = tail.next
    fast = slow = dummy
    for _ in range(n + 1):     # keep a gap of n nodes
        fast = fast.next
    while fast:
        fast, slow = fast.next, slow.next
    slow.next = slow.next.next
    out, node = [], dummy.next
    while node:
        out.append(node.val)
        node = node.next
    return out`,

  'copy-list-with-random-pointer': String.raw`# class Node: val, next, random  (provided)

def solve(head):
    copies = {None: None}  # original node -> its copy
    node = head
    while node:
        copies[node] = Node(node.val)
        node = node.next
    node = head
    while node:
        copies[node].next = copies[node.next]
        copies[node].random = copies[node.random]
        node = node.next
    return copies[head]`,

  'add-two-numbers': String.raw`def solve(l1, l2):
    # Digits are stored least significant first.
    out, carry, i = [], 0, 0
    while i < len(l1) or i < len(l2) or carry:
        total = carry + (l1[i] if i < len(l1) else 0) + (l2[i] if i < len(l2) else 0)
        out.append(total % 10)
        carry = total // 10
        i += 1
    return out`,

  'linked-list-cycle': String.raw`class ListNode:
    def __init__(self, val):
        self.val, self.next = val, None

def solve(values, pos):
    nodes = [ListNode(v) for v in values]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if nodes and pos >= 0:
        nodes[-1].next = nodes[pos]
    slow = fast = nodes[0] if nodes else None
    while fast and fast.next:   # Floyd's tortoise and hare
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            return True
    return False`,

  'find-the-duplicate-number': String.raw`def solve(nums):
    # Treat i -> nums[i] as a linked list; the duplicate is the cycle entrance.
    slow = fast = 0
    while True:
        slow, fast = nums[slow], nums[nums[fast]]
        if slow == fast:
            break
    slow = 0
    while slow != fast:
        slow, fast = nums[slow], nums[fast]
    return slow`,

  'lru-cache': String.raw`from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.items = OrderedDict()

    def get(self, key):
        if key not in self.items:
            return -1
        self.items.move_to_end(key)
        return self.items[key]

    def put(self, key, value):
        self.items[key] = value
        self.items.move_to_end(key)
        if len(self.items) > self.capacity:
            self.items.popitem(last=False)

def solve(capacity, *ops):
    cache, out = LRUCache(capacity), []
    for op, *args in ops:
        if op == "get":
            out.append(cache.get(*args))
        else:
            cache.put(*args)
    return out`,

  'merge-k-sorted-lists': String.raw`import heapq

def solve(lists):
    heap = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
    heapq.heapify(heap)
    out = []
    while heap:
        value, i, j = heapq.heappop(heap)
        out.append(value)
        if j + 1 < len(lists[i]):
            heapq.heappush(heap, (lists[i][j + 1], i, j + 1))
    return out`,

  'reverse-nodes-in-k-group': String.raw`def solve(values, k):
    out = []
    for start in range(0, len(values), k):
        group = values[start : start + k]
        out.extend(reversed(group) if len(group) == k else group)
    return out`,
};
