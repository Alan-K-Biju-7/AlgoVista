// Python reference solutions: Arrays & Hashing, Two Pointers and Sliding Window.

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
    return result`,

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

};
