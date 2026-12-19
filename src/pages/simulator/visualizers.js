// Each visual lab loads only when it is opened.
import { lazy } from 'react';

export const VISUALIZERS = {
  array: lazy(() => import('../../modules/array/ArrayVisualizer')),
  linkedlist: lazy(() => import('../../modules/linkedlist/LinkedListVisualizer')),
  stack: lazy(() => import('../../modules/stack/StackVisualizer')),
  queue: lazy(() => import('../../modules/queue/QueueVisualizer')),
  bst: lazy(() => import('../../modules/bst/BSTVisualizer')),
  avl: lazy(() => import('../../modules/avl/AVLVisualizer')),
  graph: lazy(() => import('../../modules/graph/GraphVisualizer')),
  heap: lazy(() => import('../../modules/heap/HeapVisualizer')),
  hashtable: lazy(() => import('../../modules/hashtable/HashVisualizer')),
  trie: lazy(() => import('../../modules/trie/TrieVisualizer')),
  bsearch: lazy(() => import('../../modules/searching/BinarySearchVisualizer')),
  bubble: lazy(() => import('../../modules/sorting/BubbleSortVisualizer')),
  insertion: lazy(() => import('../../modules/sorting/InsertionSortVisualizer')),
  selection: lazy(() => import('../../modules/sorting/SelectionSortVisualizer')),
  mergesort: lazy(() => import('../../modules/mergesort/MergeSortVisualizer')),
  quicksort: lazy(() => import('../../modules/quicksort/QuickSortVisualizer')),
  dijkstra: lazy(() => import('../../modules/dijkstra/DijkstraVisualizer')),
  bellmanford: lazy(() => import('../../modules/bellmanford/BellmanFordVisualizer')),
};
