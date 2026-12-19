// Python reference solutions: Arrays & Hashing, Two Pointers, Sliding Window,
// Stack, Binary Search and Linked List. Each uses the same inputs and outputs
// as the JavaScript reference and is checked against the same judge tests.

export default {
  'two-sum': String.raw`def solve(nums, target):
    seen = {}  # value -> index
    for i, value in enumerate(nums):
        if target - value in seen:
            return [seen[target - value], i]
        seen[value] = i
    return []`,

  'valid-anagram': String.raw`from collections import Counter

def solve(s, t):
    return Counter(s) == Counter(t)`,

  'contains-duplicate': String.raw`def solve(nums):
    return len(set(nums)) != len(nums)`,

  'group-anagrams': String.raw`from collections import defaultdict

def solve(strs):
    groups = defaultdict(list)
    for word in strs:
        groups["".join(sorted(word))].append(word)
    return list(groups.values())`,

  'top-k-frequent-elements': String.raw`from collections import Counter

def solve(nums, k):
    # Bucket sort by frequency: bucket[f] holds values seen f times.
    buckets = [[] for _ in range(len(nums) + 1)]
    for value, count in Counter(nums).items():
        buckets[count].append(value)
    result = []
    for count in range(len(buckets) - 1, 0, -1):
        for value in buckets[count]:
            result.append(value)
            if len(result) == k:
                return result
    return result`,

  'product-except-self': String.raw`def solve(nums):
    n = len(nums)
    result = [1] * n
    prefix = 1
    for i in range(n):
        result[i] = prefix
        prefix *= nums[i]
    suffix = 1
    for i in range(n - 1, -1, -1):
        result[i] *= suffix
        suffix *= nums[i]
    return result`,

  'valid-sudoku': String.raw`def solve(board):
    seen = set()
    for r in range(9):
        for c in range(9):
            digit = board[r][c]
            if digit == ".":
                continue
            keys = (("row", r, digit), ("col", c, digit), ("box", r // 3, c // 3, digit))
            if any(key in seen for key in keys):
                return False
            seen.update(keys)
    return True`,

  'encode-decode-strings': String.raw`def encode(strs):
    # Length-prefix each string so any character can appear inside it.
    return "".join(f"{len(s)}#{s}" for s in strs)

def decode(text):
    result, i = [], 0
    while i < len(text):
        j = text.index("#", i)
        length = int(text[i:j])
        result.append(text[j + 1 : j + 1 + length])
        i = j + 1 + length
    return result

def solve(strs):
    return decode(encode(strs))`,

  'longest-consecutive-sequence': String.raw`def solve(nums):
    values = set(nums)
    best = 0
    for value in values:
        if value - 1 not in values:  # only start counting at a run's first value
            length = 1
            while value + length in values:
                length += 1
            best = max(best, length)
    return best`,

  'valid-palindrome': String.raw`def solve(s):
    left, right = 0, len(s) - 1
    while left < right:
        if not s[left].isalnum():
            left += 1
        elif not s[right].isalnum():
            right -= 1
        elif s[left].lower() != s[right].lower():
            return False
        else:
            left, right = left + 1, right - 1
    return True`,

  'two-sum-ii-input-array-is-sorted': String.raw`def solve(numbers, target):
    left, right = 0, len(numbers) - 1
    while left < right:
        total = numbers[left] + numbers[right]
        if total == target:
            return [left + 1, right + 1]
        if total < target:
            left += 1
        else:
            right -= 1
    return []`,

  '3sum': String.raw`def solve(nums):
    nums = sorted(nums)
    result = []
    for i, first in enumerate(nums):
        if i > 0 and first == nums[i - 1]:
            continue
        left, right = i + 1, len(nums) - 1
        while left < right:
            total = first + nums[left] + nums[right]
            if total < 0:
                left += 1
            elif total > 0:
                right -= 1
            else:
                result.append([first, nums[left], nums[right]])
                left += 1
                while left < right and nums[left] == nums[left - 1]:
                    left += 1
    return result`,

  'container-with-most-water': String.raw`def solve(height):
    left, right, best = 0, len(height) - 1, 0
    while left < right:
        best = max(best, (right - left) * min(height[left], height[right]))
        if height[left] < height[right]:
            left += 1
        else:
            right -= 1
    return best`,

  'trapping-rain-water': String.raw`def solve(height):
    left, right = 0, len(height) - 1
    left_max = right_max = water = 0
    while left < right:
        if height[left] < height[right]:
            left_max = max(left_max, height[left])
            water += left_max - height[left]
            left += 1
        else:
            right_max = max(right_max, height[right])
            water += right_max - height[right]
            right -= 1
    return water`,

  'best-time-to-buy-and-sell-stock': String.raw`def solve(prices):
    lowest, best = float("inf"), 0
    for price in prices:
        lowest = min(lowest, price)
        best = max(best, price - lowest)
    return best`,

  'longest-substring-without-repeating-characters': String.raw`def solve(s):
    last_seen = {}
    start = best = 0
    for i, ch in enumerate(s):
        if last_seen.get(ch, -1) >= start:
            start = last_seen[ch] + 1
        last_seen[ch] = i
        best = max(best, i - start + 1)
    return best`,

  'longest-repeating-character-replacement': String.raw`from collections import defaultdict

def solve(s, k):
    counts = defaultdict(int)
    start = top = best = 0
    for end, ch in enumerate(s):
        counts[ch] += 1
        top = max(top, counts[ch])
        while (end - start + 1) - top > k:
            counts[s[start]] -= 1
            start += 1
        best = max(best, end - start + 1)
    return best`,

  'permutation-in-string': String.raw`from collections import Counter

def solve(s1, s2):
    need, window = Counter(s1), Counter(s2[: len(s1)])
    if need == window:
        return True
    for i in range(len(s1), len(s2)):
        window[s2[i]] += 1
        window[s2[i - len(s1)]] -= 1
        if need == window:
            return True
    return False`,

  'minimum-window-substring': String.raw`from collections import Counter

def solve(s, t):
    need = Counter(t)
    missing = len(t)
    start = best_start = 0
    best_len = float("inf")
    for end, ch in enumerate(s):
        if need[ch] > 0:
            missing -= 1
        need[ch] -= 1
        while missing == 0:
            if end - start + 1 < best_len:
                best_start, best_len = start, end - start + 1
            need[s[start]] += 1
            if need[s[start]] > 0:
                missing += 1
            start += 1
    return "" if best_len == float("inf") else s[best_start : best_start + best_len]`,

  'sliding-window-maximum': String.raw`from collections import deque

def solve(nums, k):
    window = deque()  # indexes; their values decrease from front to back
    result = []
    for i, value in enumerate(nums):
        while window and nums[window[-1]] <= value:
            window.pop()
        window.append(i)
        if window[0] <= i - k:
            window.popleft()
        if i >= k - 1:
            result.append(nums[window[0]])
    return result`,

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

  'copy-list-with-random-pointer': String.raw`class Node:
    def __init__(self, val):
        self.val, self.next, self.random = val, None, None

def solve(nodes):
    originals = [Node(val) for val, _ in nodes]
    for i, (_, random_index) in enumerate(nodes):
        if i + 1 < len(originals):
            originals[i].next = originals[i + 1]
        if random_index is not None:
            originals[i].random = originals[random_index]

    copies = {None: None}  # original node -> its copy
    node = originals[0] if originals else None
    while node:
        copies[node] = Node(node.val)
        node = node.next
    for original, copy in list(copies.items()):
        if original:
            copy.next, copy.random = copies[original.next], copies[original.random]

    index = {id(copies[o]): i for i, o in enumerate(originals)}
    out, node = [], copies[originals[0]] if originals else None
    while node:
        out.append([node.val, index[id(node.random)] if node.random else None])
        node = node.next
    return out`,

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
