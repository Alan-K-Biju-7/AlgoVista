import { djb2, DEFAULT_SIZE } from './hashUtils';

export function createTable(size = DEFAULT_SIZE) {
  return { buckets: Array.from({ length: size }, () => []), size, count: 0 };
}

export function htInsert(table, key, value) {
  const idx = djb2(key, table.size);
  const bucket = table.buckets[idx];
  const existing = bucket.findIndex((e) => e.key === key);
  const newBuckets = table.buckets.map((b, i) => {
    if (i !== idx) return b;
    if (existing !== -1) {
      const updated = [...b];
      updated[existing] = { key, value };
      return updated;
    }
    return [...b, { key, value }];
  });
  const newCount = existing === -1 ? table.count + 1 : table.count;
  return { ...table, buckets: newBuckets, count: newCount };
}

export const MAX_LOAD_FACTOR = 0.75;

function nextPrime(n) {
  const isPrime = (x) => { if (x < 2) return false; for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; };
  let candidate = n;
  while (!isPrime(candidate)) candidate += 1;
  return candidate;
}

export function needsResize(table) {
  return table.count / table.size > MAX_LOAD_FACTOR;
}

// Rehash every entry into a table roughly twice as large (next prime size).
export function htResize(table, newSize = nextPrime(table.size * 2 + 1)) {
  let resized = createTable(newSize);
  table.buckets.forEach((bucket) => bucket.forEach(({ key, value }) => { resized = htInsert(resized, key, value); }));
  return resized;
}

export function htSearch(table, key) {
  const idx = djb2(key, table.size);
  const bucket = table.buckets[idx];
  const found = bucket.find((e) => e.key === key);
  return { idx, found: !!found, value: found ? found.value : null, chain: bucket };
}

export function htDelete(table, key) {
  const idx = djb2(key, table.size);
  const bucket = table.buckets[idx];
  const exists = bucket.some((e) => e.key === key);
  if (!exists) return { table, deleted: false };
  const newBuckets = table.buckets.map((b, i) =>
    i !== idx ? b : b.filter((e) => e.key !== key)
  );
  return { table: { ...table, buckets: newBuckets, count: table.count - 1 }, deleted: true };
}

export function getDefaultTable() {
  let t = createTable(DEFAULT_SIZE);
  [['apple','fruit'],['banana','fruit'],['cat','animal'],['dog','animal'],
   ['moon','space'],['star','space'],['code','tech']].forEach(([k,v]) => {
    t = htInsert(t, k, v);
  });
  return t;
}
