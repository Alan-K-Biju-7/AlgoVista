import { createTrie, trieInsert, trieDelete, trieAutocomplete, getAllWords } from './trie/trieLogic';
import { generateInsertSteps as trieInsertSteps } from './trie/trieInsertSteps';
import { generateDeleteSteps as trieDeleteSteps } from './trie/trieDeleteSteps';
import { createTable, htInsert, htSearch } from './hashtable/hashTable';
import { generateInsertSteps as hashInsertSteps } from './hashtable/hashInsertSteps';
import { generateQuickSortSteps } from './quicksort/quickSortSteps';
import { generateBellmanFordSteps } from './bellmanford/bellmanFordSteps';
import { PRESET_GRAPHS, addDirectedEdge } from './bellmanford/bellmanFordData';
import { addWeightedEdge } from './dijkstra/dijkstraData';

describe('trie', () => {
  it('caps autocomplete at 8 suggestions', () => {
    const root = createTrie();
    'abcdefghijkl'.split('').forEach((c) => trieInsert(root, `a${c}`));
    trieInsert(root, 'a');
    expect(trieAutocomplete(root, 'a')).toHaveLength(8);
  });

  it('inserts and deletes words containing emoji', () => {
    const root = createTrie();
    trieInsert(root, 'a😀b');
    trieDelete(root, 'a😀b');
    expect(getAllWords(root)).toEqual([]);
  });

  it('keeps earlier steps unchanged when stepping through insert and delete', () => {
    const root = createTrie();
    trieInsert(root, 'cat');
    const insert = trieInsertSteps(root, 'car');
    expect(getAllWords(insert[0].root)).toEqual(['cat']);
    expect(getAllWords(insert.at(-1).root)).toEqual(['car', 'cat']);
    expect(getAllWords(root)).toEqual(['cat']);

    const del = trieDeleteSteps(insert.at(-1).root, 'car');
    expect(getAllWords(del[0].root)).toEqual(['car', 'cat']);
    expect(getAllWords(del.at(-1).root)).toEqual(['cat']);
  });
});

describe('hash table resizing', () => {
  it('grows past a 0.75 load factor and keeps every key', () => {
    let table = createTable(5);
    for (let i = 0; i < 4; i += 1) table = htInsert(table, `k${i}`, i);
    const steps = hashInsertSteps(table, 'k4', 4);
    const finalTable = steps.at(-1).table;
    expect(finalTable.size).toBeGreaterThan(5);
    expect(finalTable.count).toBe(5);
    for (let i = 0; i < 5; i += 1) expect(htSearch(finalTable, `k${i}`).value).toBe(i);
  });
});

describe('quick sort pivot strategies', () => {
  const sortedInput = Array.from({ length: 32 }, (_, i) => i);
  it('sorts correctly with both strategies', () => {
    const input = [5, 3, 9, 1, 1, 8, -2, 7];
    for (const pivotStrategy of ['last', 'median3']) {
      expect(generateQuickSortSteps(input, { pivotStrategy }).at(-1).arr).toEqual([...input].sort((a, b) => a - b));
    }
  });
  it('median of three avoids the sorted-input worst case', () => {
    const last = generateQuickSortSteps(sortedInput, { pivotStrategy: 'last' }).length;
    const median = generateQuickSortSteps(sortedInput, { pivotStrategy: 'median3' }).length;
    expect(median).toBeLessThan(last / 2);
  });
  it('caps the input length', () => {
    const steps = generateQuickSortSteps(Array.from({ length: 200 }, (_, i) => 200 - i));
    expect(steps.at(-1).arr).toHaveLength(64);
  });
});

describe('graph edge editors', () => {
  it('Bellman-Ford detects the negative cycle preset', () => {
    const { nodes, edges } = PRESET_GRAPHS.negCycle;
    const steps = generateBellmanFordSteps(nodes, edges, 'S');
    expect(steps.at(-1).negCycleEdges.length).toBeGreaterThan(0);
  });
  it('rejects non-finite weights', () => {
    const { nodes, edges } = PRESET_GRAPHS.simple;
    expect(addDirectedEdge(edges, nodes, 'A', 'C', 'Infinity')).toBe(edges);
  });
  it('Dijkstra allows zero but not negative weights', () => {
    const nodes = [{ id: 'A' }, { id: 'B' }];
    expect(addWeightedEdge([], nodes, 'A', 'B', '0')).toHaveLength(1);
    expect(addWeightedEdge([], nodes, 'A', 'B', '-1')).toHaveLength(0);
  });
});
