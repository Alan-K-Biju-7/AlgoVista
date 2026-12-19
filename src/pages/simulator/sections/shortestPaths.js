// Simulator sections: lesson copy and starter code shown beside each visual lab.
// The visual components themselves load on demand (see ../visualizers.js).

export const SHORTEST_PATH_SECTIONS = [
  {
    id: 'dijkstra',
    label: "Dijkstra's",
    phase: 'P4',
    color: '#f5a623',
    summary: 'Shortest paths with greedy relaxation and frontier updates.',
    difficulty: 'Advanced',
    outcome: 'Learn why the closest unsettled node drives the algorithm forward.',
    prerequisite: 'Graphs, weights, priority queue intuition.',
    pattern: 'Greedy shortest path, relax edges, update frontier.',
    examplePrompt: 'Find the shortest path from source to all nodes.',
    coachTip: 'Every pop from the priority queue should answer one clear question.',
    starterPlan: ['Initialize distances', 'Pop smallest frontier node', 'Relax outgoing edges', 'Skip stale queue entries'],
    editorTemplates: {
      javascript: `function dijkstra(graph, source) {
  const dist = new Map();
  const pq = [[0, source]];

  dist.set(source, 0);

  while (pq.length) {
    const [cost, node] = pq.shift();

    for (const [next, weight] of graph[node]) {
      const newCost = cost + weight;

      if (!dist.has(next) || newCost < dist.get(next)) {
        dist.set(next, newCost);
        pq.push([newCost, next]);
        pq.sort((a, b) => a[0] - b[0]);
      }
    }
  }

  return dist;
}`,
      python: `import heapq

def dijkstra(graph, source):
    dist = {source: 0}
    pq = [(0, source)]

    while pq:
        cost, node = heapq.heappop(pq)

        if cost > dist[node]:
            continue

        for nxt, weight in graph[node]:
            new_cost = cost + weight
            if nxt not in dist or new_cost < dist[nxt]:
                dist[nxt] = new_cost
                heapq.heappush(pq, (new_cost, nxt))

    return dist`,
      cpp: `vector<int> dijkstra(vector<vector<pair<int,int>>>& graph, int source) {
    vector<int> dist(graph.size(), INT_MAX);
    priority_queue<pair<int,int>, vector<pair<int,int>>, greater<pair<int,int>>> pq;

    dist[source] = 0;
    pq.push({0, source});

    while (!pq.empty()) {
        auto [cost, node] = pq.top();
        pq.pop();

        if (cost > dist[node]) continue;

        for (auto [next, weight] : graph[node]) {
            if (cost + weight < dist[next]) {
                dist[next] = cost + weight;
                pq.push({dist[next], next});
            }
        }
    }

    return dist;
}`,
    },
    problem: {
      title: "Shortest Paths with Dijkstra's Algorithm",
      statement:
        'Given a weighted graph with non-negative edge weights and a source node, compute the shortest distance from the source to every other node.',
      constraints: ['All edge weights are non-negative', 'Need efficient frontier selection', 'Relax edges correctly', 'Priority queue usage is recommended'],
      examples: [
        'Source distance starts at 0 and all others begin at infinity',
        'When a shorter path is found, update distance and push to the queue',
      ],
      hints: ['Why does non-negative weight matter here?', 'When can a popped node be considered settled?'],
    },
  },
  {
    id: 'bellmanford',
    label: 'Bellman-Ford',
    phase: 'P4',
    color: '#f5a623',
    summary: 'Edge relaxation across rounds with negative-cycle awareness.',
    difficulty: 'Advanced',
    outcome: 'Inspect repeated relaxation passes and detect impossible states.',
    prerequisite: 'Weighted graphs and edge relaxation basics.',
    pattern: 'Repeated relaxation, negative cycle detection, distance updates.',
    examplePrompt: 'Compute shortest paths even when negative edges exist.',
    coachTip: 'Think in rounds over edges, not in expanding frontiers like Dijkstra.',
    starterPlan: ['Initialize all distances', 'Relax every edge for V-1 rounds', 'Run one extra detection pass', 'Trace parent updates carefully'],
    editorTemplates: {
      javascript: `function bellmanFord(n, edges, source) {
  const dist = Array(n).fill(Infinity);
  dist[source] = 0;

  for (let i = 0; i < n - 1; i++) {
    for (const [u, v, w] of edges) {
      if (dist[u] !== Infinity && dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
      }
    }
  }

  return dist;
}`,
      python: `def bellman_ford(n, edges, source):
    dist = [float("inf")] * n
    dist[source] = 0

    for _ in range(n - 1):
        for u, v, w in edges:
            if dist[u] != float("inf") and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w

    return dist`,
      cpp: `vector<int> bellmanFord(int n, vector<tuple<int,int,int>>& edges, int source) {
    vector<int> dist(n, INT_MAX);
    dist[source] = 0;

    for (int i = 0; i < n - 1; i++) {
        for (auto [u, v, w] : edges) {
            if (dist[u] != INT_MAX && dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
            }
        }
    }

    return dist;
}`,
    },
    problem: {
      title: 'Shortest Paths with Bellman-Ford',
      statement:
        'Given a weighted directed graph that may contain negative edges, compute shortest paths from a source and detect whether a negative cycle is reachable.',
      constraints: ['Negative edges are allowed', 'Need V - 1 full relaxation rounds', 'One extra pass detects a negative cycle', 'Time complexity is O(VE)'],
      examples: [
        'If any distance still decreases after V - 1 rounds, a negative cycle is reachable',
        'Distances should be updated only when a shorter path is found',
      ],
      hints: ['Why are exactly V - 1 passes enough without negative cycles?', 'What does one more successful relaxation prove?'],
    },
  },
];
