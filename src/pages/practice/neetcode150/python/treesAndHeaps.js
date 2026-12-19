// Python reference solutions: Trees, Tries and Heaps. Trees arrive as level-order lists.

import { TO_LEVEL_ORDER, tree } from './treeHelpers';

export default {
  'invert-binary-tree': tree(`${TO_LEVEL_ORDER}
def solve(values):
    def invert(node):
        if node:
            node.left, node.right = invert(node.right), invert(node.left)
        return node
    return to_level_order(invert(build_tree(values)))`),

  'maximum-depth-of-binary-tree': tree(String.raw`
def solve(values):
    def depth(node):
        return 1 + max(depth(node.left), depth(node.right)) if node else 0
    return depth(build_tree(values))`),

  'diameter-of-binary-tree': tree(String.raw`
def solve(values):
    best = 0
    def height(node):
        nonlocal best
        if not node:
            return 0
        left, right = height(node.left), height(node.right)
        best = max(best, left + right)
        return 1 + max(left, right)
    height(build_tree(values))
    return best`),

  'balanced-binary-tree': tree(String.raw`
def solve(values):
    def height(node):  # -1 means "unbalanced below here"
        if not node:
            return 0
        left, right = height(node.left), height(node.right)
        if left < 0 or right < 0 or abs(left - right) > 1:
            return -1
        return 1 + max(left, right)
    return height(build_tree(values)) >= 0`),

  'same-tree': tree(String.raw`
def same(a, b):
    if not a or not b:
        return a is b
    return a.val == b.val and same(a.left, b.left) and same(a.right, b.right)

def solve(p, q):
    return same(build_tree(p), build_tree(q))`),

  'subtree-of-another-tree': tree(String.raw`
def same(a, b):
    if not a or not b:
        return a is b
    return a.val == b.val and same(a.left, b.left) and same(a.right, b.right)

def solve(root, subRoot):
    sub = build_tree(subRoot)
    def search(node):
        if not node:
            return sub is None
        return same(node, sub) or search(node.left) or search(node.right)
    return search(build_tree(root))`),

  'lowest-common-ancestor-of-a-binary-search-tree': tree(String.raw`
def solve(values, p, q):
    node = build_tree(values)
    while node:
        if p < node.val and q < node.val:
            node = node.left
        elif p > node.val and q > node.val:
            node = node.right
        else:
            return node.val
    return None`),

  'binary-tree-level-order-traversal': tree(String.raw`
def solve(values):
    root = build_tree(values)
    levels, level = [], [root] if root else []
    while level:
        levels.append([node.val for node in level])
        level = [child for node in level for child in (node.left, node.right) if child]
    return levels`),

  'binary-tree-right-side-view': tree(String.raw`
def solve(values):
    root = build_tree(values)
    view, level = [], [root] if root else []
    while level:
        view.append(level[-1].val)
        level = [child for node in level for child in (node.left, node.right) if child]
    return view`),

  'count-good-nodes-in-binary-tree': tree(String.raw`
def solve(values):
    def count(node, highest):
        if not node:
            return 0
        good = 1 if node.val >= highest else 0
        highest = max(highest, node.val)
        return good + count(node.left, highest) + count(node.right, highest)
    return count(build_tree(values), float("-inf"))`),

  'validate-binary-search-tree': tree(String.raw`
def solve(values):
    def valid(node, low, high):
        if not node:
            return True
        if not (low < node.val < high):
            return False
        return valid(node.left, low, node.val) and valid(node.right, node.val, high)
    return valid(build_tree(values), float("-inf"), float("inf"))`),

  'kth-smallest-integer-in-bst': tree(String.raw`
def solve(values, k):
    stack, node = [], build_tree(values)
    while stack or node:
        while node:
            stack.append(node)
            node = node.left
        node = stack.pop()
        k -= 1
        if k == 0:
            return node.val
        node = node.right
    return None`),

  'construct-binary-tree-from-preorder-and-inorder-traversal': tree(`${TO_LEVEL_ORDER}
def solve(preorder, inorder):
    position = {value: i for i, value in enumerate(inorder)}
    next_root = iter(preorder)
    def build(low, high):
        if low > high:
            return None
        value = next(next_root)
        middle = position[value]
        node = TreeNode(value)
        node.left = build(low, middle - 1)
        node.right = build(middle + 1, high)
        return node
    return to_level_order(build(0, len(inorder) - 1))`),

  'binary-tree-maximum-path-sum': tree(String.raw`
def solve(values):
    best = float("-inf")
    def gain(node):
        nonlocal best
        if not node:
            return 0
        left, right = max(0, gain(node.left)), max(0, gain(node.right))
        best = max(best, node.val + left + right)
        return node.val + max(left, right)
    gain(build_tree(values))
    return best`),

  'serialize-and-deserialize-binary-tree': String.raw`# class TreeNode: val, left, right  (provided)

def serialize(root):
    out, stack = [], [root]
    while stack:
        node = stack.pop()
        if node is None:
            out.append("N")
        else:
            out.append(str(node.val))
            stack.extend([node.right, node.left])
    return ",".join(out)


def deserialize(data):
    values = iter(data.split(","))

    def read():
        value = next(values)
        return None if value == "N" else TreeNode(int(value))

    root = read()
    slots = [(root, "right"), (root, "left")] if root else []
    while slots:
        parent, side = slots.pop()
        child = read()
        setattr(parent, side, child)
        if child:
            slots.extend([(child, "right"), (child, "left")])
    return root`,

  'implement-trie-prefix-tree': String.raw`class Trie:
    def __init__(self):
        self.root = {}

    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["$"] = True  # end-of-word marker

    def _walk(self, text):
        node = self.root
        for ch in text:
            if ch not in node:
                return None
            node = node[ch]
        return node

    def search(self, word):
        node = self._walk(word)
        return bool(node and node.get("$"))

    def startsWith(self, prefix):
        return self._walk(prefix) is not None

def solve(ops):
    trie, out = Trie(), []
    for op, word in ops:
        result = getattr(trie, op)(word)
        if op != "insert":
            out.append(result)
    return out`,

  'design-add-and-search-words-data-structure': String.raw`class WordDictionary:
    def __init__(self):
        self.root = {}

    def addWord(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node["$"] = True

    def search(self, word):
        def match(node, i):
            if i == len(word):
                return node.get("$", False)
            if word[i] == ".":
                return any(match(child, i + 1) for key, child in node.items() if key != "$")
            return word[i] in node and match(node[word[i]], i + 1)
        return match(self.root, 0)

def solve(ops):
    words, out = WordDictionary(), []
    for op, word in ops:
        if op == "addWord":
            words.addWord(word)
        else:
            out.append(words.search(word))
    return out`,

  'word-search-ii': String.raw`def solve(board, words):
    trie = {}
    for word in words:
        node = trie
        for ch in word:
            node = node.setdefault(ch, {})
        node["$"] = word
    rows, cols = len(board), len(board[0])
    found = set()

    def dfs(r, c, node):
        ch = board[r][c]
        if ch not in node:
            return
        nxt = node[ch]
        if "$" in nxt:
            found.add(nxt["$"])
        board[r][c] = "#"  # mark as used on this path
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and board[nr][nc] != "#":
                dfs(nr, nc, nxt)
        board[r][c] = ch

    for r in range(rows):
        for c in range(cols):
            dfs(r, c, trie)
    return list(found)`,

  'kth-largest-element-in-a-stream': String.raw`import heapq

def solve(k, nums, additions):
    heap = []  # the k largest values seen so far; heap[0] is the k-th largest
    def add(value):
        heapq.heappush(heap, value)
        if len(heap) > k:
            heapq.heappop(heap)
        return heap[0]
    for value in nums:
        add(value)
    return [add(value) for value in additions]`,

  'last-stone-weight': String.raw`import heapq

def solve(stones):
    heap = [-s for s in stones]  # max-heap via negation
    heapq.heapify(heap)
    while len(heap) > 1:
        y, x = -heapq.heappop(heap), -heapq.heappop(heap)
        if y != x:
            heapq.heappush(heap, -(y - x))
    return -heap[0] if heap else 0`,

  'k-closest-points-to-origin': String.raw`import heapq

def solve(points, k):
    return heapq.nsmallest(k, points, key=lambda p: p[0] * p[0] + p[1] * p[1])`,

  'kth-largest-element-in-an-array': String.raw`import heapq

def solve(nums, k):
    return heapq.nlargest(k, nums)[-1]`,

  'task-scheduler': String.raw`from collections import Counter

def solve(tasks, n):
    counts = Counter(tasks).values()
    top = max(counts)
    ties = sum(1 for c in counts if c == top)
    return max(len(tasks), (top - 1) * (n + 1) + ties)`,

  'design-twitter': String.raw`import heapq
from collections import defaultdict
from itertools import count

class Twitter:
    def __init__(self):
        self.clock = count()
        self.tweets = defaultdict(list)     # user -> [(time, tweet id)]
        self.following = defaultdict(set)

    def postTweet(self, user, tweet):
        self.tweets[user].append((next(self.clock), tweet))

    def follow(self, follower, followee):
        self.following[follower].add(followee)

    def unfollow(self, follower, followee):
        self.following[follower].discard(followee)

    def getNewsFeed(self, user):
        users = self.following[user] | {user}
        recent = heapq.nlargest(10, (t for u in users for t in self.tweets[u]))
        return [tweet for _, tweet in recent]

def solve(ops):
    twitter, out = Twitter(), []
    for op, *args in ops:
        result = getattr(twitter, op)(*args)
        if op == "getNewsFeed":
            out.append(result)
    return out`,

  'find-median-from-data-stream': String.raw`import heapq

class MedianFinder:
    def __init__(self):
        self.low = []   # max-heap (negated) for the smaller half
        self.high = []  # min-heap for the larger half

    def add(self, value):
        heapq.heappush(self.low, -value)
        heapq.heappush(self.high, -heapq.heappop(self.low))
        if len(self.high) > len(self.low):
            heapq.heappush(self.low, -heapq.heappop(self.high))

    def median(self):
        if len(self.low) > len(self.high):
            return -self.low[0]
        return (-self.low[0] + self.high[0]) / 2

def solve(operations):
    finder, out = MedianFinder(), []
    for op, *args in operations:
        if op == "add":
            finder.add(*args)
        else:
            out.append(finder.median())
    return out`,

};
