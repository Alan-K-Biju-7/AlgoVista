import { djb2 } from './hashUtils';
import { htInsert, htResize, needsResize, MAX_LOAD_FACTOR } from './hashTable';

export function generateInsertSteps(table, key, value) {
  const steps = [];
  const idx   = djb2(key, table.size);
  const bucket = table.buckets[idx];
  const isUpdate = bucket.some((e) => e.key === key);
  const chainLen = bucket.length;

  steps.push({
    table, activeIdx: idx, highlightKeys: [], phase: 'hash',
    message: `Insert "${key}". Hash("${key}") = djb2 % ${table.size} = ${idx}. Navigate to bucket ${idx}.`,
  });

  steps.push({
    table, activeIdx: idx, highlightKeys: bucket.map((e) => e.key), phase: 'inspect',
    message: chainLen === 0
      ? `Bucket ${idx} is empty — no collision. Insert "${key}" directly.`
      : `Bucket ${idx} has ${chainLen} item(s): [${bucket.map((e) => e.key).join(', ')}]. ${isUpdate ? `Key "${key}" exists — update value.` : `No match — append to chain (collision).`}`,
  });

  const newTable = htInsert(table, key, value);

  steps.push({
    table: newTable, activeIdx: idx, highlightKeys: [key], phase: 'done',
    message: isUpdate
      ? `Updated "${key}" → "${value}" in bucket ${idx}. Count unchanged: ${newTable.count}.`
      : `Inserted "${key}" → "${value}" in bucket ${idx}. ${chainLen > 0 ? `Chain length now ${chainLen + 1} — collision handled by chaining.` : ''} Total entries: ${newTable.count}.`,
  });

  if (needsResize(newTable)) {
    const resized = htResize(newTable);
    steps.push({
      table: newTable, activeIdx: null, highlightKeys: [], phase: 'inspect',
      message: `Load factor is now ${(newTable.count / newTable.size).toFixed(2)} > ${MAX_LOAD_FACTOR}. Chains will get long, so grow the table and rehash every key.`,
    });
    steps.push({
      table: resized, activeIdx: null, highlightKeys: [key], phase: 'done',
      message: `Resized ${newTable.size} → ${resized.size} buckets and rehashed all ${resized.count} keys. Each key's bucket is recomputed as hash % ${resized.size}. Load factor: ${(resized.count / resized.size).toFixed(2)}.`,
    });
  }

  return steps;
}
