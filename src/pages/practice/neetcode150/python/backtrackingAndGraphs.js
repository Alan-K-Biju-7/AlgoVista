// Python reference solutions: Backtracking and Graphs.

export default {
  subsets: String.raw`def solve(nums):
    result = [[]]
    for value in nums:
        result += [subset + [value] for subset in result]
    return result`,

  'combination-sum': String.raw`def solve(candidates, target):
    result = []
    def choose(start, remaining, path):
        if remaining == 0:
            result.append(path[:])
            return
        for i in range(start, len(candidates)):
            if candidates[i] <= remaining:
                path.append(candidates[i])
                choose(i, remaining - candidates[i], path)  # i again: reuse allowed
                path.pop()
    choose(0, target, [])
    return result`,

  permutations: String.raw`def solve(nums):
    result = []
    def arrange(path, remaining):
        if not remaining:
            result.append(path)
            return
        for i, value in enumerate(remaining):
            arrange(path + [value], remaining[:i] + remaining[i + 1 :])
    arrange([], nums)
    return result`,

  'subsets-ii': String.raw`def solve(nums):
    nums = sorted(nums)
    result = []
    def choose(start, path):
        result.append(path[:])
        for i in range(start, len(nums)):
            if i > start and nums[i] == nums[i - 1]:
                continue  # skip duplicates at the same depth
            path.append(nums[i])
            choose(i + 1, path)
            path.pop()
    choose(0, [])
    return result`,

  'combination-sum-ii': String.raw`def solve(candidates, target):
    candidates = sorted(candidates)
    result = []
    def choose(start, remaining, path):
        if remaining == 0:
            result.append(path[:])
            return
        for i in range(start, len(candidates)):
            if i > start and candidates[i] == candidates[i - 1]:
                continue
            if candidates[i] > remaining:
                break
            path.append(candidates[i])
            choose(i + 1, remaining - candidates[i], path)
            path.pop()
    choose(0, target, [])
    return result`,

  'word-search': String.raw`def solve(board, word):
    rows, cols = len(board), len(board[0])
    def found(r, c, i):
        if i == len(word):
            return True
        if not (0 <= r < rows and 0 <= c < cols) or board[r][c] != word[i]:
            return False
        board[r][c] = "#"
        ok = any(found(r + dr, c + dc, i + 1) for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        board[r][c] = word[i]
        return ok
    return any(found(r, c, 0) for r in range(rows) for c in range(cols))`,

  'palindrome-partitioning': String.raw`def solve(s):
    result = []
    def split(start, parts):
        if start == len(s):
            result.append(parts[:])
            return
        for end in range(start + 1, len(s) + 1):
            piece = s[start:end]
            if piece == piece[::-1]:
                parts.append(piece)
                split(end, parts)
                parts.pop()
    split(0, [])
    return result`,

  'letter-combinations-of-a-phone-number': String.raw`def solve(digits):
    if not digits:
        return []
    keys = {"2": "abc", "3": "def", "4": "ghi", "5": "jkl", "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz"}
    result = [""]
    for digit in digits:
        result = [prefix + letter for prefix in result for letter in keys[digit]]
    return result`,

  'n-queens': String.raw`def solve(n):
    boards, cols, diag, anti = [], set(), set(), set()
    placement = []
    def place(row):
        if row == n:
            boards.append(["." * c + "Q" + "." * (n - c - 1) for c in placement])
            return
        for c in range(n):
            if c in cols or row - c in diag or row + c in anti:
                continue
            cols.add(c); diag.add(row - c); anti.add(row + c); placement.append(c)
            place(row + 1)
            cols.remove(c); diag.remove(row - c); anti.remove(row + c); placement.pop()
    place(0)
    return boards`,

  'number-of-islands': String.raw`def solve(grid):
    rows, cols = len(grid), len(grid[0])
    islands = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != "1":
                continue
            islands += 1
            stack = [(r, c)]
            grid[r][c] = "0"
            while stack:  # sink the whole island
                y, x = stack.pop()
                for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= ny < rows and 0 <= nx < cols and grid[ny][nx] == "1":
                        grid[ny][nx] = "0"
                        stack.append((ny, nx))
    return islands`,

  'clone-graph': String.raw`# class Node: val, neighbors  (provided)
from collections import deque

def solve(node):
    if node is None:
        return None
    copies = {node: Node(node.val)}
    queue = deque([node])
    while queue:
        current = queue.popleft()
        for neighbor in current.neighbors:
            if neighbor not in copies:
                copies[neighbor] = Node(neighbor.val)
                queue.append(neighbor)
            copies[current].neighbors.append(copies[neighbor])
    return copies[node]`,

  'max-area-of-island': String.raw`def solve(grid):
    rows, cols = len(grid), len(grid[0])
    best = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != 1:
                continue
            area, stack = 0, [(r, c)]
            grid[r][c] = 0
            while stack:
                y, x = stack.pop()
                area += 1
                for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= ny < rows and 0 <= nx < cols and grid[ny][nx] == 1:
                        grid[ny][nx] = 0
                        stack.append((ny, nx))
            best = max(best, area)
    return best`,

  'pacific-atlantic-water-flow': String.raw`def solve(heights):
    rows, cols = len(heights), len(heights[0])
    def climb(starts):
        # Water flows downhill, so walk uphill from the ocean's edge.
        seen, stack = set(starts), list(starts)
        while stack:
            r, c = stack.pop()
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in seen and heights[nr][nc] >= heights[r][c]:
                    seen.add((nr, nc))
                    stack.append((nr, nc))
        return seen
    pacific = climb([(0, c) for c in range(cols)] + [(r, 0) for r in range(rows)])
    atlantic = climb([(rows - 1, c) for c in range(cols)] + [(r, cols - 1) for r in range(rows)])
    return [[r, c] for r, c in sorted(pacific & atlantic)]`,

  'surrounded-regions': String.raw`def solve(board):
    rows, cols = len(board), len(board[0])
    stack = [(r, c) for r in range(rows) for c in range(cols)
             if (r in (0, rows - 1) or c in (0, cols - 1)) and board[r][c] == "O"]
    while stack:  # mark every O connected to the border as safe
        r, c = stack.pop()
        if 0 <= r < rows and 0 <= c < cols and board[r][c] == "O":
            board[r][c] = "S"
            stack.extend([(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)])
    for r in range(rows):
        for c in range(cols):
            board[r][c] = "O" if board[r][c] == "S" else "X"
    return board`,

  'rotting-oranges': String.raw`from collections import deque

def solve(grid):
    rows, cols = len(grid), len(grid[0])
    queue = deque((r, c) for r in range(rows) for c in range(cols) if grid[r][c] == 2)
    fresh = sum(row.count(1) for row in grid)
    minutes = 0
    while queue and fresh:
        for _ in range(len(queue)):  # one minute = one BFS layer
            r, c = queue.popleft()
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
                    grid[nr][nc] = 2
                    fresh -= 1
                    queue.append((nr, nc))
        minutes += 1
    return -1 if fresh else minutes`,

  'walls-and-gates': String.raw`from collections import deque

def solve(rooms):
    INF = 2147483647
    rows, cols = len(rooms), len(rooms[0])
    queue = deque((r, c) for r in range(rows) for c in range(cols) if rooms[r][c] == 0)
    while queue:  # multi-source BFS from every gate
        r, c = queue.popleft()
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and rooms[nr][nc] == INF:
                rooms[nr][nc] = rooms[r][c] + 1
                queue.append((nr, nc))
    return rooms`,

  'course-schedule': String.raw`from collections import deque

def solve(numCourses, prerequisites):
    indegree = [0] * numCourses
    unlocks = [[] for _ in range(numCourses)]
    for course, before in prerequisites:
        indegree[course] += 1
        unlocks[before].append(course)
    ready = deque(i for i in range(numCourses) if indegree[i] == 0)
    taken = 0
    while ready:
        course = ready.popleft()
        taken += 1
        for nxt in unlocks[course]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                ready.append(nxt)
    return taken == numCourses`,

  'course-schedule-ii': String.raw`from collections import deque

def solve(numCourses, prerequisites):
    indegree = [0] * numCourses
    unlocks = [[] for _ in range(numCourses)]
    for course, before in prerequisites:
        indegree[course] += 1
        unlocks[before].append(course)
    ready = deque(i for i in range(numCourses) if indegree[i] == 0)
    order = []
    while ready:
        course = ready.popleft()
        order.append(course)
        for nxt in unlocks[course]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                ready.append(nxt)
    return order if len(order) == numCourses else []`,

  'redundant-connection': String.raw`def solve(edges):
    parent = list(range(len(edges) + 1))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:
            return [a, b]  # a and b were already connected
        parent[ra] = rb
    return []`,

  'number-of-connected-components-in-an-undirected-graph': String.raw`def solve(n, edges):
    parent = list(range(n))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    components = n
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb
            components -= 1
    return components`,

  'graph-valid-tree': String.raw`def solve(n, edges):
    if len(edges) != n - 1:
        return False
    parent = list(range(n))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:
            return False  # cycle
        parent[ra] = rb
    return True`,

  'word-ladder': String.raw`from collections import deque

def solve(beginWord, endWord, wordList):
    words = set(wordList)
    if endWord not in words:
        return 0
    queue, seen = deque([(beginWord, 1)]), {beginWord}
    while queue:
        word, steps = queue.popleft()
        if word == endWord:
            return steps
        for i in range(len(word)):
            for letter in "abcdefghijklmnopqrstuvwxyz":
                nxt = word[:i] + letter + word[i + 1 :]
                if nxt in words and nxt not in seen:
                    seen.add(nxt)
                    queue.append((nxt, steps + 1))
    return 0`,

  'reconstruct-itinerary': String.raw`from collections import defaultdict

def solve(tickets):
    flights = defaultdict(list)
    for src, dst in sorted(tickets, reverse=True):
        flights[src].append(dst)  # pop() then yields the smallest destination
    route, stack = [], ["JFK"]
    while stack:  # Hierholzer's algorithm
        while flights[stack[-1]]:
            stack.append(flights[stack[-1]].pop())
        route.append(stack.pop())
    return route[::-1]`,

  'min-cost-to-connect-all-points': String.raw`def solve(points):
    n = len(points)
    best = [float("inf")] * n   # cheapest edge into the tree so far (Prim)
    in_tree = [False] * n
    best[0], total = 0, 0
    for _ in range(n):
        u = min((i for i in range(n) if not in_tree[i]), key=best.__getitem__)
        in_tree[u] = True
        total += best[u]
        for v in range(n):
            if not in_tree[v]:
                cost = abs(points[u][0] - points[v][0]) + abs(points[u][1] - points[v][1])
                best[v] = min(best[v], cost)
    return total`,

  'network-delay-time': String.raw`import heapq
from collections import defaultdict

def solve(times, n, k):
    graph = defaultdict(list)
    for u, v, w in times:
        graph[u].append((v, w))
    arrival, heap = {}, [(0, k)]
    while heap:  # Dijkstra
        time, node = heapq.heappop(heap)
        if node in arrival:
            continue
        arrival[node] = time
        for nxt, w in graph[node]:
            if nxt not in arrival:
                heapq.heappush(heap, (time + w, nxt))
    return max(arrival.values()) if len(arrival) == n else -1`,

  'swim-in-rising-water': String.raw`import heapq

def solve(grid):
    n = len(grid)
    heap, seen = [(grid[0][0], 0, 0)], {(0, 0)}
    while heap:  # always extend through the lowest reachable cell
        level, r, c = heapq.heappop(heap)
        if (r, c) == (n - 1, n - 1):
            return level
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < n and 0 <= nc < n and (nr, nc) not in seen:
                seen.add((nr, nc))
                heapq.heappush(heap, (max(level, grid[nr][nc]), nr, nc))
    return -1`,

  'alien-dictionary': String.raw`from collections import deque

def solve(words):
    after = {ch: set() for word in words for ch in word}
    indegree = {ch: 0 for ch in after}
    for a, b in zip(words, words[1:]):
        for x, y in zip(a, b):
            if x != y:
                if y not in after[x]:
                    after[x].add(y)
                    indegree[y] += 1
                break
        else:
            if len(a) > len(b):
                return ""  # a longer word before its own prefix: impossible
    ready = deque(ch for ch in indegree if indegree[ch] == 0)
    order = []
    while ready:
        ch = ready.popleft()
        order.append(ch)
        for nxt in after[ch]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                ready.append(nxt)
    return "".join(order) if len(order) == len(indegree) else ""`,

  'cheapest-flights-within-k-stops': String.raw`def solve(n, flights, src, dst, k):
    cost = [float("inf")] * n
    cost[src] = 0
    for _ in range(k + 1):  # Bellman-Ford, one extra flight per round
        updated = cost[:]
        for a, b, price in flights:
            if cost[a] + price < updated[b]:
                updated[b] = cost[a] + price
        cost = updated
    return -1 if cost[dst] == float("inf") else cost[dst]`,
};
