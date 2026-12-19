// Python reference solutions: 1-D and 2-D Dynamic Programming, Greedy,
// Intervals, Math & Geometry and Bit Manipulation.

export default {
  'climbing-stairs': String.raw`def solve(n):
    one_back, two_back = 1, 1  # ways to reach step i-1 and i-2
    for _ in range(n - 1):
        one_back, two_back = one_back + two_back, one_back
    return one_back`,

  'min-cost-climbing-stairs': String.raw`def solve(cost):
    a = b = 0  # cheapest cost to stand on step i-2 and i-1
    for i in range(2, len(cost) + 1):
        a, b = b, min(b + cost[i - 1], a + cost[i - 2])
    return b`,

  'house-robber': String.raw`def solve(nums):
    skip = take = 0
    for value in nums:
        skip, take = max(skip, take), skip + value
    return max(skip, take)`,

  'house-robber-ii': String.raw`def rob_line(nums):
    skip = take = 0
    for value in nums:
        skip, take = max(skip, take), skip + value
    return max(skip, take)

def solve(nums):
    if len(nums) == 1:
        return nums[0]
    # The first and last house touch, so rob one end or the other.
    return max(rob_line(nums[1:]), rob_line(nums[:-1]))`,

  'longest-palindromic-substring': String.raw`def solve(s):
    best = ""
    for center in range(len(s)):
        for left, right in ((center, center), (center, center + 1)):
            while left >= 0 and right < len(s) and s[left] == s[right]:
                left, right = left - 1, right + 1
            if right - left - 1 > len(best):
                best = s[left + 1 : right]
    return best`,

  'palindromic-substrings': String.raw`def solve(s):
    count = 0
    for center in range(len(s)):
        for left, right in ((center, center), (center, center + 1)):
            while left >= 0 and right < len(s) and s[left] == s[right]:
                count += 1
                left, right = left - 1, right + 1
    return count`,

  'decode-ways': String.raw`def solve(s):
    next_one, next_two = 1, 0  # ways to decode s[i+1:] and s[i+2:]
    for i in range(len(s) - 1, -1, -1):
        current = 0
        if s[i] != "0":
            current = next_one
            if i + 1 < len(s) and 10 <= int(s[i : i + 2]) <= 26:
                current += next_two
        next_one, next_two = current, next_one
    return next_one`,

  'coin-change': String.raw`def solve(coins, amount):
    fewest = [0] + [float("inf")] * amount
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total:
                fewest[total] = min(fewest[total], fewest[total - coin] + 1)
    return -1 if fewest[amount] == float("inf") else fewest[amount]`,

  'maximum-product-subarray': String.raw`def solve(nums):
    best = high = low = nums[0]
    for value in nums[1:]:
        # A negative value swaps the largest and smallest products.
        candidates = (value, high * value, low * value)
        high, low = max(candidates), min(candidates)
        best = max(best, high)
    return best`,

  'word-break': String.raw`def solve(s, wordDict):
    words = set(wordDict)
    can_end = [True] + [False] * len(s)  # can_end[i]: s[:i] splits into words
    for i in range(1, len(s) + 1):
        can_end[i] = any(can_end[j] and s[j:i] in words for j in range(i))
    return can_end[len(s)]`,

  'longest-increasing-subsequence': String.raw`from bisect import bisect_left

def solve(nums):
    tails = []  # tails[k]: smallest tail of an increasing run of length k+1
    for value in nums:
        i = bisect_left(tails, value)
        if i == len(tails):
            tails.append(value)
        else:
            tails[i] = value
    return len(tails)`,

  'partition-equal-subset-sum': String.raw`def solve(nums):
    total = sum(nums)
    if total % 2:
        return False
    reachable = {0}
    for value in nums:
        reachable |= {s + value for s in reachable}
    return total // 2 in reachable`,

  'unique-paths': String.raw`from math import comb

def solve(m, n):
    # Choose which of the (m - 1) + (n - 1) moves go down.
    return comb(m + n - 2, m - 1)`,

  'longest-common-subsequence': String.raw`def solve(text1, text2):
    previous = [0] * (len(text2) + 1)
    for a in text1:
        current = [0]
        for j, b in enumerate(text2):
            current.append(previous[j] + 1 if a == b else max(previous[j + 1], current[j]))
        previous = current
    return previous[-1]`,

  'best-time-to-buy-and-sell-stock-with-cooldown': String.raw`def solve(prices):
    holding, sold, resting = float("-inf"), 0, 0
    for price in prices:
        holding, sold, resting = max(holding, resting - price), holding + price, max(resting, sold)
    return max(sold, resting)`,

  'coin-change-ii': String.raw`def solve(amount, coins):
    ways = [1] + [0] * amount
    for coin in coins:  # coins in the outer loop count combinations, not orders
        for total in range(coin, amount + 1):
            ways[total] += ways[total - coin]
    return ways[amount]`,

  'target-sum': String.raw`from collections import defaultdict

def solve(nums, target):
    ways = {0: 1}
    for value in nums:
        nxt = defaultdict(int)
        for total, count in ways.items():
            nxt[total + value] += count
            nxt[total - value] += count
        ways = nxt
    return ways.get(target, 0)`,

  'interleaving-string': String.raw`def solve(s1, s2, s3):
    if len(s1) + len(s2) != len(s3):
        return False
    ok = [False] * (len(s2) + 1)  # ok[j]: s1[:i] and s2[:j] form s3[:i+j]
    for i in range(len(s1) + 1):
        for j in range(len(s2) + 1):
            if i == 0 and j == 0:
                ok[j] = True
            else:
                from_s1 = i > 0 and ok[j] and s1[i - 1] == s3[i + j - 1]
                from_s2 = j > 0 and ok[j - 1] and s2[j - 1] == s3[i + j - 1]
                ok[j] = from_s1 or from_s2
    return ok[len(s2)]`,

  'longest-increasing-path-in-a-matrix': String.raw`from functools import lru_cache

def solve(matrix):
    rows, cols = len(matrix), len(matrix[0])

    @lru_cache(maxsize=None)
    def longest(r, c):
        best = 1
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and matrix[nr][nc] > matrix[r][c]:
                best = max(best, 1 + longest(nr, nc))
        return best

    return max(longest(r, c) for r in range(rows) for c in range(cols))`,

  'distinct-subsequences': String.raw`def solve(s, t):
    ways = [1] + [0] * len(t)  # ways[j]: ways to form t[:j] so far
    for ch in s:
        for j in range(len(t), 0, -1):  # backwards so each ch is used once
            if t[j - 1] == ch:
                ways[j] += ways[j - 1]
    return ways[len(t)]`,

  'edit-distance': String.raw`def solve(word1, word2):
    previous = list(range(len(word2) + 1))
    for i, a in enumerate(word1, 1):
        current = [i]
        for j, b in enumerate(word2, 1):
            if a == b:
                current.append(previous[j - 1])
            else:
                current.append(1 + min(previous[j], current[j - 1], previous[j - 1]))
        previous = current
    return previous[-1]`,

  'burst-balloons': String.raw`def solve(nums):
    values = [1] + nums + [1]
    n = len(values)
    best = [[0] * n for _ in range(n)]  # best[l][r]: burst everything strictly between l and r
    for width in range(2, n):
        for left in range(n - width):
            right = left + width
            for last in range(left + 1, right):  # the balloon burst last in this range
                best[left][right] = max(best[left][right],
                    best[left][last] + values[left] * values[last] * values[right] + best[last][right])
    return best[0][n - 1]`,

  'regular-expression-matching': String.raw`from functools import lru_cache

def solve(s, p):
    @lru_cache(maxsize=None)
    def match(i, j):
        if j == len(p):
            return i == len(s)
        first = i < len(s) and p[j] in (s[i], ".")
        if j + 1 < len(p) and p[j + 1] == "*":
            return match(i, j + 2) or (first and match(i + 1, j))
        return first and match(i + 1, j + 1)
    return match(0, 0)`,

  'maximum-subarray': String.raw`def solve(nums):
    best = current = nums[0]
    for value in nums[1:]:
        current = max(value, current + value)  # extend or start fresh (Kadane)
        best = max(best, current)
    return best`,

  'jump-game': String.raw`def solve(nums):
    reach = 0
    for i, jump in enumerate(nums):
        if i > reach:
            return False
        reach = max(reach, i + jump)
    return True`,

  'jump-game-ii': String.raw`def solve(nums):
    jumps, current_end, farthest = 0, 0, 0
    for i in range(len(nums) - 1):
        farthest = max(farthest, i + nums[i])
        if i == current_end:  # must jump to keep going
            jumps += 1
            current_end = farthest
    return jumps`,

  'gas-station': String.raw`def solve(gas, cost):
    if sum(gas) < sum(cost):
        return -1
    start = tank = 0
    for i in range(len(gas)):
        tank += gas[i] - cost[i]
        if tank < 0:  # cannot reach i + 1 from start, so start after i
            start, tank = i + 1, 0
    return start`,

  'hand-of-straights': String.raw`from collections import Counter

def solve(hand, groupSize):
    if len(hand) % groupSize:
        return False
    counts = Counter(hand)
    for card in sorted(counts):
        need = counts[card]
        if need:
            for value in range(card, card + groupSize):
                if counts[value] < need:
                    return False
                counts[value] -= need
    return True`,

  'merge-triplets-to-form-target-triplet': String.raw`def solve(triplets, target):
    matched = set()
    for t in triplets:
        if all(t[i] <= target[i] for i in range(3)):  # safe to merge
            matched.update(i for i in range(3) if t[i] == target[i])
    return len(matched) == 3`,

  'partition-labels': String.raw`def solve(s):
    last = {ch: i for i, ch in enumerate(s)}
    sizes, start, end = [], 0, 0
    for i, ch in enumerate(s):
        end = max(end, last[ch])
        if i == end:
            sizes.append(end - start + 1)
            start = i + 1
    return sizes`,

  'valid-parenthesis-string': String.raw`def solve(s):
    low = high = 0  # range of possible open-bracket counts
    for ch in s:
        if ch == "(":
            low, high = low + 1, high + 1
        elif ch == ")":
            low, high = low - 1, high - 1
        else:
            low, high = low - 1, high + 1
        if high < 0:
            return False
        low = max(low, 0)
    return low == 0`,

  'insert-interval': String.raw`def solve(intervals, newInterval):
    start, end = newInterval
    before = [iv for iv in intervals if iv[1] < start]
    after = [iv for iv in intervals if iv[0] > end]
    for a, b in intervals:
        if not (b < start or a > end):  # overlaps: absorb it
            start, end = min(start, a), max(end, b)
    return before + [[start, end]] + after`,

  'merge-intervals': String.raw`def solve(intervals):
    merged = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged`,

  'non-overlapping-intervals': String.raw`def solve(intervals):
    removed, end = 0, float("-inf")
    for a, b in sorted(intervals, key=lambda iv: iv[1]):  # keep earliest-ending first
        if a >= end:
            end = b
        else:
            removed += 1
    return removed`,

  'meeting-rooms': String.raw`def solve(intervals):
    intervals = sorted(intervals)
    return all(intervals[i][0] >= intervals[i - 1][1] for i in range(1, len(intervals)))`,

  'meeting-rooms-ii': String.raw`import heapq

def solve(intervals):
    ends = []  # end times of meetings currently using a room
    for start, end in sorted(intervals):
        if ends and ends[0] <= start:
            heapq.heapreplace(ends, end)  # reuse the room that frees up first
        else:
            heapq.heappush(ends, end)
    return len(ends)`,

  'minimum-interval-to-include-each-query': String.raw`import heapq

def solve(intervals, queries):
    intervals = sorted(intervals)
    answers, heap, i = {}, [], 0
    for q in sorted(set(queries)):
        while i < len(intervals) and intervals[i][0] <= q:
            a, b = intervals[i]
            heapq.heappush(heap, (b - a + 1, b))
            i += 1
        while heap and heap[0][1] < q:  # drop intervals that ended before q
            heapq.heappop(heap)
        answers[q] = heap[0][0] if heap else -1
    return [answers[q] for q in queries]`,

  'rotate-image': String.raw`def solve(matrix):
    n = len(matrix)
    for i in range(n):            # transpose
        for j in range(i + 1, n):
            matrix[i][j], matrix[j][i] = matrix[j][i], matrix[i][j]
    for row in matrix:            # then mirror each row
        row.reverse()
    return matrix`,

  'spiral-matrix': String.raw`def solve(matrix):
    result = []
    while matrix:
        result += matrix.pop(0)
        # Rotate the rest counter-clockwise so the next edge is on top.
        matrix = [list(row) for row in zip(*matrix)][::-1]
    return result`,

  'set-matrix-zeroes': String.raw`def solve(matrix):
    zero_rows = {r for r, row in enumerate(matrix) if 0 in row}
    zero_cols = {c for row in matrix for c, v in enumerate(row) if v == 0}
    for r, row in enumerate(matrix):
        for c in range(len(row)):
            if r in zero_rows or c in zero_cols:
                row[c] = 0
    return matrix`,

  'happy-number': String.raw`def solve(n):
    seen = set()
    while n != 1 and n not in seen:
        seen.add(n)
        n = sum(int(d) ** 2 for d in str(n))
    return n == 1`,

  'plus-one': String.raw`def solve(digits):
    digits = digits[:]
    for i in range(len(digits) - 1, -1, -1):
        if digits[i] < 9:
            digits[i] += 1
            return digits
        digits[i] = 0
    return [1] + digits`,

  'powx-n': String.raw`def solve(x, n):
    if n < 0:
        x, n = 1 / x, -n
    result = 1.0
    while n:  # fast exponentiation by squaring
        if n & 1:
            result *= x
        x *= x
        n >>= 1
    return result`,

  'multiply-strings': String.raw`def solve(num1, num2):
    if num1 == "0" or num2 == "0":
        return "0"
    digits = [0] * (len(num1) + len(num2))
    for i in range(len(num1) - 1, -1, -1):
        for j in range(len(num2) - 1, -1, -1):
            total = digits[i + j + 1] + int(num1[i]) * int(num2[j])
            digits[i + j + 1] = total % 10
            digits[i + j] += total // 10
    return "".join(map(str, digits)).lstrip("0")`,

  'detect-squares': String.raw`from collections import Counter

def solve(operations):
    points, out = Counter(), []
    for op, (x, y) in operations:
        if op == "add":
            points[(x, y)] += 1
            out.append(None)
            continue
        total = 0
        for (px, py), count in points.items():
            # (px, py) is the diagonal corner of a square with (x, y).
            if px != x and abs(px - x) == abs(py - y):
                total += count * points[(x, py)] * points[(px, y)]
        out.append(total)
    return out`,

  'reverse-integer': String.raw`def solve(x):
    sign = -1 if x < 0 else 1
    result = sign * int(str(abs(x))[::-1])
    return result if -2**31 <= result <= 2**31 - 1 else 0`,

  'single-number': String.raw`def solve(nums):
    result = 0
    for value in nums:
        result ^= value  # pairs cancel out
    return result`,

  'number-of-1-bits': String.raw`def solve(n):
    count = 0
    while n:
        n &= n - 1  # clears the lowest set bit
        count += 1
    return count`,

  'counting-bits': String.raw`def solve(n):
    bits = [0] * (n + 1)
    for i in range(1, n + 1):
        bits[i] = bits[i >> 1] + (i & 1)
    return bits`,

  'reverse-bits': String.raw`def solve(n):
    result = 0
    for _ in range(32):
        result = (result << 1) | (n & 1)
        n >>= 1
    return result`,

  'missing-number': String.raw`def solve(nums):
    n = len(nums)
    return n * (n + 1) // 2 - sum(nums)`,

  'sum-of-two-integers': String.raw`def solve(a, b):
    mask = 0xFFFFFFFF  # Python ints are unbounded, so emulate 32-bit registers
    while b:
        a, b = (a ^ b) & mask, ((a & b) << 1) & mask
    return a if a <= 0x7FFFFFFF else ~(a ^ mask)  # back to a signed 32-bit int`,
};
