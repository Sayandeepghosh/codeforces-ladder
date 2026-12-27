// Original lessons, Expert to Grandmaster. Code is compiled and tested by tools/check-snippets.mjs.
const code = String.raw;

export default [
  /* ---------- Expert ---------- */
  {
    id: 'knapsack', tier: 3, title: '0/1 knapsack', viz: 'knapsack',
    hook: 'Choose items under a weight limit, each at most once.',
    text: [
      'State: the best value achievable with total weight at most w, using the items processed so far.',
      'For a new item you either skip it, keeping best[w], or take it, getting best[w - weight] + value.',
      'One array is enough if you walk w downwards. Then best[w - weight] still describes the world without this item.',
    ],
    code: code`long long knapsack(const vector<int>& weight, const vector<int>& value, int capacity) {
    vector<long long> best(capacity + 1, 0);
    for (size_t i = 0; i < weight.size(); i++)
        for (int w = capacity; w >= weight[i]; w--)
            best[w] = max(best[w], best[w - weight[i]] + value[i]);
    return best[capacity];
}`,
    cost: 'O(n * capacity)', trap: 'Looping w upwards lets the same item be taken again and again.',
    quiz: [
      ['Why loop weights downwards?', ['To use each item at most once', 'It is faster', 'To sort the items'], 0, 'Smaller weights are not yet updated with this item.'],
      ['Items (weight, value) (2,3) (3,4) (4,5), capacity 5. Best?', ['5', '7', '8'], 1, 'Take the first two.'],
    ],
    practice: ['dp', 1500, 1900],
  },
  {
    id: 'lis', tier: 3, title: 'Longest increasing subsequence', viz: 'lis',
    hook: 'Keep the smallest possible tail for every length.',
    text: [
      'Let tail[k] be the smallest value that can end an increasing subsequence of length k + 1. This array is always increasing.',
      'For each new value, find the first tail that is at least as large and replace it. If there is none, the value extends the longest subsequence.',
      'The length of tail is the answer. Its contents are not necessarily a real subsequence.',
    ],
    code: code`int lis_length(const vector<int>& a) {
    vector<int> tail;
    for (int x : a) {
        auto it = lower_bound(tail.begin(), tail.end(), x);
        if (it == tail.end()) tail.push_back(x);
        else *it = x;
    }
    return tail.size();
}`,
    cost: 'O(n log n)', trap: 'For non-decreasing subsequences use upper_bound instead.',
    quiz: [
      ['LIS length of 3 1 4 2 5?', ['2', '3', '4'], 1, 'For example 1 2 5 or 3 4 5.'],
      ['Replacing a tail with a smaller value', ['shortens the answer', 'makes future extensions easier', 'has no purpose'], 1, 'A smaller end accepts more successors.'],
    ],
    practice: ['dp', 1600, 2000],
  },
  {
    id: 'dsu', tier: 3, title: 'Disjoint set union', viz: 'dsu',
    hook: 'Merge groups and ask who belongs together, almost for free.',
    text: [
      'Each group is a tree and its root names the group. Two elements are together when they reach the same root.',
      'To merge, hang one root under the other. Always hang the smaller tree under the bigger one.',
      'While searching for a root, point the visited nodes closer to it. This is path compression.',
    ],
    code: code`struct DSU {
    vector<int> parent, sz;
    DSU(int n) : parent(n), sz(n, 1) { iota(parent.begin(), parent.end(), 0); }
    int find(int v) {
        while (parent[v] != v) v = parent[v] = parent[parent[v]];
        return v;
    }
    bool unite(int a, int b) {
        a = find(a);
        b = find(b);
        if (a == b) return false;
        if (sz[a] < sz[b]) swap(a, b);
        parent[b] = a;
        sz[a] += sz[b];
        return true;
    }
};`,
    cost: 'Nearly O(1) per operation', trap: 'Compare roots with find(a) == find(b), never parent[a] == parent[b].',
    quiz: [
      ['unite returns false when', ['the two are already together', 'sizes are equal', 'the set is empty'], 0, 'Useful for detecting cycles.'],
      ['DSU handles well', ['adding edges', 'removing edges', 'shortest paths'], 0, 'Deletions need offline tricks.'],
    ],
    practice: ['dsu', 1500, 2000],
  },
  {
    id: 'dijkstra', tier: 3, title: "Dijkstra's shortest paths", viz: 'dijkstra',
    hook: 'Always finish the closest unfinished vertex next.',
    text: [
      'Keep a tentative distance for every vertex and a priority queue ordered by it.',
      'Pop the smallest. With non-negative weights no later route can improve it, so relax its edges: if going through it is shorter, update the neighbour and push.',
      'Old queue entries stay behind. Skip any whose distance is larger than the current best.',
    ],
    code: code`// g[v] holds {neighbour, weight}; weights must not be negative.
vector<long long> dijkstra(const vector<vector<pair<int, int>>>& g, int s) {
    vector<long long> dist(g.size(), LLONG_MAX);
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> q;
    dist[s] = 0;
    q.push({0, s});
    while (!q.empty()) {
        auto [d, v] = q.top();
        q.pop();
        if (d > dist[v]) continue;
        for (auto [u, w] : g[v]) {
            if (d + w < dist[u]) {
                dist[u] = d + w;
                q.push({dist[u], u});
            }
        }
    }
    return dist;
}`,
    cost: 'O((V + E) log V)', trap: 'Without the "d > dist[v]" check it can become far too slow.',
    quiz: [
      ['Dijkstra can fail when', ['an edge weight is negative', 'the graph has cycles', 'weights are large'], 0, 'A finished vertex could later improve.'],
      ['The priority queue should give', ['the largest distance', 'the smallest distance', 'the oldest entry'], 1, 'Use greater<> in C++.'],
    ],
    practice: ['shortest paths', 1600, 2100],
  },
  {
    id: 'topo', tier: 3, title: 'Topological order', viz: 'topo',
    hook: 'Line up tasks so every prerequisite comes first.',
    text: [
      'Count the incoming edges of each vertex. Those with zero can be done now.',
      'Remove one, lower the counts of its successors, and collect any that reach zero.',
      'If some vertices are never collected, they sit on a cycle and no order exists.',
    ],
    code: code`// Returns fewer than n vertices if the graph has a cycle.
vector<int> topo_order(const vector<vector<int>>& g) {
    vector<int> indeg(g.size(), 0), order;
    for (auto& edges : g)
        for (int u : edges) indeg[u]++;
    for (int v = 0; v < (int)g.size(); v++)
        if (indeg[v] == 0) order.push_back(v);
    for (size_t i = 0; i < order.size(); i++)
        for (int u : g[order[i]])
            if (--indeg[u] == 0) order.push_back(u);
    return order;
}`,
    cost: 'O(V + E)', trap: 'Always compare the result size with n before trusting it.',
    quiz: [
      ['A topological order exists exactly when', ['the graph is a DAG', 'the graph is connected', 'there are no leaves'], 0, 'DAG means directed with no cycle.'],
      ['Longest path in a DAG is found by', ['DP in topological order', 'Dijkstra', 'DSU'], 0, 'Every predecessor is done before you need it.'],
    ],
    practice: ['graphs', 1600, 2000],
  },
  {
    id: 'binom', tier: 3, title: 'Counting with binomials', viz: 'pascal',
    hook: 'Choose k of n, millions of times, under a modulus.',
    text: [
      'C(n, k) counts the ways to choose k items from n. Pascal: C(n, k) = C(n-1, k-1) + C(n-1, k).',
      'For large n use factorials: C(n, k) = n! / (k! (n-k)!), where dividing means multiplying by modular inverses.',
      'Compute factorials once, invert only the largest, and walk the inverses downwards.',
    ],
    code: code`const long long MOD = 1000000007;

struct Binomial {
    vector<long long> f, inv;
    Binomial(int n) : f(n + 1, 1), inv(n + 1, 1) {
        for (int i = 1; i <= n; i++) f[i] = f[i - 1] * i % MOD;
        long long b = f[n], e = MOD - 2, r = 1;
        for (; e; e >>= 1, b = b * b % MOD)
            if (e & 1) r = r * b % MOD;
        inv[n] = r;
        for (int i = n; i > 0; i--) inv[i - 1] = inv[i] * i % MOD;
    }
    long long choose(int n, int k) const {
        if (k < 0 || k > n) return 0;
        return f[n] * inv[k] % MOD * inv[n - k] % MOD;
    }
};`,
    cost: 'O(n) setup, O(1) per query', trap: 'Return 0 for k < 0 or k > n, or indexes go out of range.',
    quiz: [
      ['C(5, 2) is', ['10', '20', '25'], 0, '5 * 4 / 2.'],
      ['Ways to walk a 2 by 2 grid going only right or down?', ['4', '6', '8'], 1, 'C(4, 2).'],
    ],
    practice: ['combinatorics', 1600, 2100],
  },

  /* ---------- Candidate Master ---------- */
  {
    id: 'fenwick', tier: 4, title: 'Fenwick tree', viz: 'fenwick',
    hook: 'Prefix sums that survive updates.',
    text: [
      'Each slot i stores the sum of a block ending at i whose length is the lowest set bit of i.',
      'A prefix sum jumps backwards block by block. An update jumps forwards through every block containing the position.',
      'Both take as many steps as there are bits.',
    ],
    code: code`struct Fenwick {
    vector<long long> t;
    Fenwick(int n) : t(n + 1, 0) {}
    void add(int i, long long delta) {       // 1-based
        for (; i < (int)t.size(); i += i & -i) t[i] += delta;
    }
    long long sum(int i) const {             // sum of 1..i
        long long s = 0;
        for (; i > 0; i -= i & -i) s += t[i];
        return s;
    }
};`,
    cost: 'O(log n) per operation', trap: 'Position 0 loops forever in add. Keep the structure 1-based.',
    quiz: [
      ['The lowest set bit of 12 is', ['2', '4', '8'], 1, '12 is 1100 in binary.'],
      ['Counting inversions with a Fenwick tree costs', ['O(n)', 'O(n log n)', 'O(n^2)'], 1, 'One query and one update per element.'],
    ],
    practice: ['data structures', 1700, 2200],
  },
  {
    id: 'segtree', tier: 4, title: 'Segment tree', viz: 'segtree',
    hook: 'Range questions for any operation you can combine.',
    text: [
      'Place the array in the leaves. Every internal node combines its two children, so it describes a whole segment.',
      'To answer a range, pick the few nodes that exactly cover it. To change a value, recompute only the path to the root.',
      'Sum, minimum, maximum and gcd all work: anything associative.',
    ],
    code: code`struct MinTree {
    int n;
    vector<int> t;
    MinTree(const vector<int>& a) : n(a.size()), t(2 * a.size(), INT_MAX) {
        for (int i = 0; i < n; i++) t[n + i] = a[i];
        for (int i = n - 1; i > 0; i--) t[i] = min(t[2 * i], t[2 * i + 1]);
    }
    void set(int i, int value) {
        for (t[i += n] = value; i > 1; i >>= 1) t[i >> 1] = min(t[i], t[i ^ 1]);
    }
    int query(int l, int r) const {          // minimum of [l, r)
        int best = INT_MAX;
        for (l += n, r += n; l < r; l >>= 1, r >>= 1) {
            if (l & 1) best = min(best, t[l++]);
            if (r & 1) best = min(best, t[--r]);
        }
        return best;
    }
};`,
    cost: 'O(log n) per operation', trap: 'This query is half-open. Passing r instead of r + 1 silently drops the last element.',
    quiz: [
      ['Which operation cannot be used directly?', ['maximum', 'median', 'gcd'], 1, 'Two medians do not combine into the median.'],
      ['A point update touches about', ['1 node', 'log n nodes', 'n nodes'], 1, 'Only the path to the root.'],
    ],
    practice: ['data structures', 1800, 2300],
  },
  {
    id: 'kmp', tier: 4, title: 'Prefix function (KMP)', viz: 'kmp',
    hook: 'Find a pattern without ever rereading the text.',
    text: [
      'For each position, pi[i] is the length of the longest proper prefix of the string that also ends at i.',
      'When the next character mismatches, fall back to pi[k - 1] instead of starting over: that much is already known to match.',
      'To search, run the function on pattern + separator + text. Wherever pi equals the pattern length, you have a match.',
    ],
    code: code`vector<int> prefix_function(const string& s) {
    vector<int> pi(s.size(), 0);
    for (size_t i = 1; i < s.size(); i++) {
        int k = pi[i - 1];
        while (k > 0 && s[i] != s[k]) k = pi[k - 1];
        if (s[i] == s[k]) k++;
        pi[i] = k;
    }
    return pi;
}`,
    cost: 'O(n)', trap: 'Use a separator that appears in neither string.',
    quiz: [
      ['pi for the last position of "abab" is', ['0', '2', '4'], 1, '"ab" is both prefix and suffix.'],
      ['The smallest period of a string of length n is', ['pi[n-1]', 'n - pi[n-1]', 'n / 2'], 1, 'The border shifts onto itself by that amount.'],
    ],
    practice: ['strings', 1700, 2200],
  },
  {
    id: 'bitmask', tier: 4, title: 'Bitmask DP',
    hook: 'When n is about 20, a set fits inside an integer.',
    text: [
      'Represent the set of used items as bits: item i is inside when mask & (1 << i) is non-zero.',
      'For the travelling salesman, the state is the set of visited cities and the city you stand on.',
      'Extend a state by moving to any city not yet in the mask.',
    ],
    code: code`// Cheapest route that starts at city 0, visits all, and returns.
long long tour(const vector<vector<int>>& d) {
    int n = d.size();
    const long long INF = LLONG_MAX / 4;
    vector<vector<long long>> best(1 << n, vector<long long>(n, INF));
    best[1][0] = 0;
    for (int mask = 1; mask < (1 << n); mask++)
        for (int v = 0; v < n; v++) {
            if (best[mask][v] == INF) continue;
            for (int u = 0; u < n; u++)
                if (!(mask >> u & 1))
                    best[mask | 1 << u][u] = min(best[mask | 1 << u][u], best[mask][v] + d[v][u]);
        }
    long long answer = INF;
    for (int v = 0; v < n; v++) answer = min(answer, best[(1 << n) - 1][v] + d[v][0]);
    return answer;
}`,
    cost: 'O(2^n * n^2)', trap: 'Past n = 22 or so, memory and time both run out.',
    quiz: [
      ['How many subsets do 20 items have?', ['400', 'about a million', 'about a billion'], 1, '2^20 = 1048576.'],
      ['Which adds item i to mask?', ['mask & (1 << i)', 'mask | (1 << i)', 'mask ^ i'], 1, 'OR sets the bit.'],
    ],
    practice: ['bitmasks', 1800, 2300],
  },
  {
    id: 'lca', tier: 4, title: 'Lowest common ancestor',
    hook: 'Jump up a tree in powers of two.',
    text: [
      'Store up[k][v], the ancestor 2^k steps above v. It is up[k-1] applied twice.',
      'First lift the deeper vertex to the same depth. Then, from the biggest jump down, move both while their ancestors differ.',
      'They end just below the answer. Distance between u and v is depth[u] + depth[v] - 2 depth[lca].',
    ],
    code: code`struct LCA {
    vector<vector<int>> up;
    vector<int> depth;
    // parent[0] = 0 is the root, and parent[v] < v for every other vertex.
    LCA(const vector<int>& parent) : up(20, parent), depth(parent.size(), 0) {
        for (size_t v = 1; v < parent.size(); v++) depth[v] = depth[parent[v]] + 1;
        for (int k = 1; k < 20; k++)
            for (size_t v = 0; v < parent.size(); v++) up[k][v] = up[k - 1][up[k - 1][v]];
    }
    int query(int a, int b) const {
        if (depth[a] < depth[b]) swap(a, b);
        for (int k = 19; k >= 0; k--)
            if ((depth[a] - depth[b]) >> k & 1) a = up[k][a];
        if (a == b) return a;
        for (int k = 19; k >= 0; k--)
            if (up[k][a] != up[k][b]) a = up[k][a], b = up[k][b];
        return up[0][a];
    }
};`,
    cost: 'O(n log n) setup, O(log n) per query', trap: 'Make the root its own parent so that over-jumping is harmless.',
    quiz: [
      ['Why jump from the largest power first?', ['So each power is used at most once', 'It looks nicer', 'Small jumps fail'], 0, 'It writes the distance in binary.'],
      ['Depths 5 and 3, lca depth 1. Distance?', ['4', '6', '8'], 1, '5 + 3 - 2.'],
    ],
    practice: ['trees', 1900, 2300],
  },

  /* ---------- Master ---------- */
  {
    id: 'lazy', tier: 5, title: 'Lazy propagation',
    hook: 'Update a whole range without touching every element.',
    text: [
      'When an update covers a node entirely, apply it to the node and remember it as pending for the children.',
      'Before going below a node, push its pending value down one level.',
      'Every operation then visits only O(log n) nodes.',
    ],
    code: code`struct RangeAddSum {
    int n;
    vector<long long> t, lazy;
    RangeAddSum(int n) : n(n), t(4 * n, 0), lazy(4 * n, 0) {}
    void apply(int v, int len, long long x) { t[v] += x * len; lazy[v] += x; }
    void push(int v, int l, int m, int r) {
        apply(2 * v, m - l + 1, lazy[v]);
        apply(2 * v + 1, r - m, lazy[v]);
        lazy[v] = 0;
    }
    void add(int a, int b, long long x, int v, int l, int r) {
        if (b < l || r < a) return;
        if (a <= l && r <= b) return apply(v, r - l + 1, x);
        int m = (l + r) / 2;
        push(v, l, m, r);
        add(a, b, x, 2 * v, l, m);
        add(a, b, x, 2 * v + 1, m + 1, r);
        t[v] = t[2 * v] + t[2 * v + 1];
    }
    long long sum(int a, int b, int v, int l, int r) {
        if (b < l || r < a) return 0;
        if (a <= l && r <= b) return t[v];
        int m = (l + r) / 2;
        push(v, l, m, r);
        return sum(a, b, 2 * v, l, m) + sum(a, b, 2 * v + 1, m + 1, r);
    }
    void add(int a, int b, long long x) { add(a, b, x, 1, 0, n - 1); }
    long long sum(int a, int b) { return sum(a, b, 1, 0, n - 1); }
};`,
    cost: 'O(log n) per operation', trap: 'Forgetting to multiply the added value by the segment length.',
    quiz: [
      ['A pending value is pushed down', ['after every update', 'only when you need the children', 'never'], 1, 'That is the laziness.'],
      ['Adding 3 to a node covering 4 elements raises its sum by', ['3', '7', '12'], 2, '3 * 4.'],
    ],
    practice: ['data structures', 2100, 2500],
  },
  {
    id: 'scc', tier: 5, title: 'Strongly connected components',
    hook: 'Shrink every cycle into one vertex and get a DAG.',
    text: [
      'Two vertices are strongly connected when each can reach the other.',
      "Tarjan's method records when DFS first saw each vertex and the earliest vertex still on the stack that its subtree can reach.",
      'When a vertex cannot reach anything earlier than itself, it closes a component: pop the stack down to it.',
    ],
    code: code`struct SCC {
    const vector<vector<int>>& g;
    vector<int> seen, low, comp, stack;
    int timer = 0, count = 0;
    SCC(const vector<vector<int>>& g) : g(g), seen(g.size(), 0), low(g.size(), 0), comp(g.size(), -1) {
        for (int v = 0; v < (int)g.size(); v++)
            if (!seen[v]) dfs(v);
    }
    void dfs(int v) {
        seen[v] = low[v] = ++timer;
        stack.push_back(v);
        for (int u : g[v]) {
            if (!seen[u]) dfs(u), low[v] = min(low[v], low[u]);
            else if (comp[u] == -1) low[v] = min(low[v], seen[u]);
        }
        if (low[v] != seen[v]) return;
        int u;
        do {
            u = stack.back();
            stack.pop_back();
            comp[u] = count;
        } while (u != v);
        count++;
    }
};`,
    cost: 'O(V + E)', trap: 'Ignore edges into vertices that already belong to a finished component.',
    quiz: [
      ['Edges 1>2, 2>3, 3>1, 3>4. Number of components?', ['1', '2', '4'], 1, '{1,2,3} and {4}.'],
      ['The condensed graph is', ['a tree', 'a DAG', 'undirected'], 1, 'A cycle there would merge components.'],
    ],
    practice: ['graphs', 2100, 2500],
  },
  {
    id: 'reroot', tier: 5, title: 'Rerooting DP',
    hook: 'Answer a question for every root in two passes.',
    text: [
      'First pass, from the leaves up: subtree sizes and the sum of distances from the root.',
      'Second pass, from the root down: moving the root across an edge to child c brings size[c] vertices one step closer and pushes the other n - size[c] one step away.',
      'So answer[c] = answer[parent] + n - 2 size[c].',
    ],
    code: code`// Sum of distances from every vertex. parent[v] < v, vertex 0 is the root.
vector<long long> distance_sums(const vector<int>& parent) {
    int n = parent.size();
    vector<long long> size(n, 1), answer(n, 0);
    for (int v = n - 1; v > 0; v--) {
        size[parent[v]] += size[v];
        answer[0] += size[v];
    }
    for (int v = 1; v < n; v++) answer[v] = answer[parent[v]] + n - 2 * size[v];
    return answer;
}`,
    cost: 'O(n)', trap: 'Get the direction right: the subtree of c gets closer, everything else gets further.',
    quiz: [
      ['On a path of 3 vertices, the middle one has distance sum', ['2', '3', '4'], 0, '1 + 1.'],
      ['Doing a fresh DFS from every root would cost', ['O(n)', 'O(n log n)', 'O(n^2)'], 2, 'n searches of n vertices.'],
    ],
    practice: ['trees', 2000, 2500],
  },
  {
    id: 'hashing', tier: 5, title: 'String hashing',
    hook: 'Compare substrings in constant time.',
    text: [
      'Treat a string as a number in some base, taken modulo a large prime.',
      'Store the hash of every prefix. The hash of a substring is a prefix minus a shifted earlier prefix.',
      'Different strings can collide. A random base and a large modulus make that very unlikely.',
    ],
    code: code`struct Hasher {
    static const unsigned long long M = (1ULL << 61) - 1;
    vector<unsigned long long> h, p;
    static unsigned long long mul(unsigned long long a, unsigned long long b) {
        __uint128_t r = (__uint128_t)a * b;
        unsigned long long x = (unsigned long long)(r & M) + (unsigned long long)(r >> 61);
        return x >= M ? x - M : x;
    }
    Hasher(const string& s, unsigned long long base) : h(s.size() + 1, 0), p(s.size() + 1, 1) {
        for (size_t i = 0; i < s.size(); i++) {
            p[i + 1] = mul(p[i], base);
            h[i + 1] = (mul(h[i], base) + (unsigned char)s[i]) % M;
        }
    }
    unsigned long long get(int l, int r) const {   // substring [l, r)
        return (h[r] + M - mul(h[l], p[r - l])) % M;
    }
};`,
    cost: 'O(n) setup, O(1) per comparison', trap: 'A fixed base and overflow-only modulus can be attacked by hacks. Randomise the base.',
    quiz: [
      ['Equal hashes mean the strings are', ['certainly equal', 'almost certainly equal', 'different'], 1, 'Collisions are rare but possible.'],
      ['To compare substrings of one string you need', ['the same base and modulus', 'two different bases', 'sorting'], 0, 'Otherwise the numbers are unrelated.'],
    ],
    practice: ['hashing', 2000, 2500],
  },

  /* ---------- Grandmaster ---------- */
  {
    id: 'flow', tier: 6, title: 'Maximum flow (Dinic)', viz: 'flow',
    hook: 'Push as much as possible from source to sink.',
    text: [
      'Every edge has a capacity. Each pushed unit also creates a reverse residual edge, so a later path can undo it.',
      'Dinic builds levels with BFS, then sends flow only along edges going one level deeper, until no such path is left.',
      'Matching, cuts, and many scheduling tasks turn into flow. The maximum flow equals the minimum cut.',
    ],
    code: code`struct Dinic {
    struct Edge { int to; long long cap; int rev; };
    vector<vector<Edge>> g;
    vector<int> level, next;
    Dinic(int n) : g(n), level(n), next(n) {}
    void add(int a, int b, long long c) {
        g[a].push_back({b, c, (int)g[b].size()});
        g[b].push_back({a, 0, (int)g[a].size() - 1});
    }
    long long push(int v, int t, long long f) {
        if (v == t) return f;
        for (int& i = next[v]; i < (int)g[v].size(); i++) {
            Edge& e = g[v][i];
            if (e.cap == 0 || level[e.to] != level[v] + 1) continue;
            long long d = push(e.to, t, min(f, e.cap));
            if (d > 0) {
                e.cap -= d;
                g[e.to][e.rev].cap += d;
                return d;
            }
        }
        return 0;
    }
    long long run(int s, int t) {
        long long total = 0;
        while (true) {
            fill(level.begin(), level.end(), -1);
            level[s] = 0;
            vector<int> q = {s};
            for (size_t i = 0; i < q.size(); i++)
                for (auto& e : g[q[i]])
                    if (e.cap > 0 && level[e.to] < 0) level[e.to] = level[q[i]] + 1, q.push_back(e.to);
            if (level[t] < 0) return total;
            fill(next.begin(), next.end(), 0);
            while (long long f = push(s, t, LLONG_MAX)) total += f;
        }
    }
};`,
    cost: 'O(V^2 E), far faster in practice', trap: 'Leaving out reverse edges gives a greedy answer that is often too small.',
    quiz: [
      ['A reverse edge lets the algorithm', ['cancel earlier flow', 'skip the BFS', 'use negative capacities'], 0, 'That is what makes it optimal.'],
      ['Max flow equals', ['the number of paths', 'the minimum cut capacity', 'the sum of all capacities'], 1, 'The max-flow min-cut theorem.'],
    ],
    practice: ['flows', 2300, 2900],
  },
  {
    id: 'ntt', tier: 6, title: 'Fast polynomial multiplication (NTT)',
    hook: 'Multiply two long polynomials in n log n.',
    text: [
      'Multiplying polynomials means every term meets every term. Evaluating both at special points, multiplying values, then interpolating is far cheaper.',
      'The special points are roots of unity. Modulo 998244353, the number 3 generates them for any power of two up to 2^23.',
      'Recursion splits even and odd terms; the iterative form first reorders by reversed bits.',
    ],
    code: code`const long long P = 998244353;

long long pw(long long b, long long e) {
    long long r = 1;
    for (; e; e >>= 1, b = b * b % P)
        if (e & 1) r = r * b % P;
    return r;
}

void ntt(vector<long long>& a, bool invert) {
    int n = a.size();
    for (int i = 1, j = 0; i < n; i++) {
        int bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j |= bit;
        if (i < j) swap(a[i], a[j]);
    }
    for (int len = 2; len <= n; len <<= 1) {
        long long w = pw(3, (P - 1) / len);
        if (invert) w = pw(w, P - 2);
        for (int i = 0; i < n; i += len) {
            long long x = 1;
            for (int j = 0; j < len / 2; j++, x = x * w % P) {
                long long u = a[i + j], v = a[i + j + len / 2] * x % P;
                a[i + j] = (u + v) % P;
                a[i + j + len / 2] = (u - v + P) % P;
            }
        }
    }
    if (invert) {
        long long inv = pw(n, P - 2);
        for (auto& x : a) x = x * inv % P;
    }
}

vector<long long> multiply(vector<long long> a, vector<long long> b) {
    size_t size = a.size() + b.size() - 1, n = 1;
    while (n < size) n <<= 1;
    a.resize(n);
    b.resize(n);
    ntt(a, false);
    ntt(b, false);
    for (size_t i = 0; i < n; i++) a[i] = a[i] * b[i] % P;
    ntt(a, true);
    a.resize(size);
    return a;
}`,
    cost: 'O(n log n)', trap: 'Results are modulo 998244353. Other moduli need several transforms combined.',
    quiz: [
      ['(1 + x) * (1 + x) has coefficients', ['1 1 1', '1 2 1', '2 2 2'], 1, 'The middle term appears twice.'],
      ['The transform length must be', ['prime', 'a power of two', 'odd'], 1, 'So it can be halved repeatedly.'],
    ],
    practice: ['fft', 2400, 3000],
  },
  {
    id: 'lichao', tier: 6, title: 'Li Chao tree',
    hook: 'Keep a set of lines and ask for the lowest at any x.',
    text: [
      'Many DP transitions look like: best over j of m[j] * x + b[j]. Each j is a line.',
      'A Li Chao tree covers the x range with a segment tree. Each node keeps the line that wins at its midpoint.',
      'The losing line can still win on only one side, so push it down that side. A query takes the minimum along one root-to-leaf path.',
    ],
    code: code`struct LiChao {
    struct Line {
        long long m = 0, b = LLONG_MAX;
        long long at(long long x) const { return b == LLONG_MAX ? b : m * x + b; }
    };
    int size;
    vector<Line> t;
    LiChao(int size) : size(size), t(4 * size) {}   // x in [0, size)
    void add(Line line, int v, int l, int r) {
        int mid = (l + r) / 2;
        if (line.at(mid) < t[v].at(mid)) swap(line, t[v]);
        if (l == r) return;
        if (line.at(l) < t[v].at(l)) add(line, 2 * v, l, mid);
        else add(line, 2 * v + 1, mid + 1, r);
    }
    void add(long long m, long long b) { add({m, b}, 1, 0, size - 1); }
    long long query(int x) const {
        int v = 1, l = 0, r = size - 1;
        long long best = t[v].at(x);
        while (l < r) {
            int mid = (l + r) / 2;
            if (x <= mid) v = 2 * v, r = mid;
            else v = 2 * v + 1, l = mid + 1;
            best = min(best, t[v].at(x));
        }
        return best;
    }
};`,
    cost: 'O(log range) per line and per query', trap: 'Check that m * x + b fits in a long long over the whole range.',
    quiz: [
      ['Two straight lines cross at most', ['once', 'twice', 'any number of times'], 0, 'That is why the loser survives on only one side.'],
      ['A query visits', ['all nodes', 'one path to a leaf', 'only the root'], 1, 'Every candidate for x lies on that path.'],
    ],
    practice: ['dp', 2400, 3000],
  },
  {
    id: 'suffix', tier: 6, title: 'Suffix arrays',
    hook: 'Sort all suffixes and substring questions become range questions.',
    text: [
      'A suffix array lists the starting positions of all suffixes in alphabetical order.',
      'Prefix doubling sorts by the first 1, 2, 4, 8 characters, using the ranks from the previous round as keys.',
      'Every substring is a prefix of some suffix, so it occupies one contiguous block of the array.',
    ],
    code: code`vector<int> suffix_array(const string& s) {
    int n = s.size();
    vector<int> sa(n), rank(n), tmp(n);
    for (int i = 0; i < n; i++) sa[i] = i, rank[i] = (unsigned char)s[i];
    for (int k = 1;; k *= 2) {
        auto key = [&](int i) { return make_pair(rank[i], i + k < n ? rank[i + k] : -1); };
        sort(sa.begin(), sa.end(), [&](int a, int b) { return key(a) < key(b); });
        tmp[sa[0]] = 0;
        for (int i = 1; i < n; i++) tmp[sa[i]] = tmp[sa[i - 1]] + (key(sa[i - 1]) < key(sa[i]));
        rank = tmp;
        if (rank[sa[n - 1]] == n - 1) return sa;
    }
}`,
    cost: 'O(n log^2 n) as written', trap: 'The string must be non-empty for this version.',
    quiz: [
      ['First suffix in order for "banana" is', ['a', 'ana', 'banana'], 0, 'The single letter a sorts before ana.'],
      ['How many rounds does prefix doubling need at most?', ['about n', 'about log n', '2'], 1, 'The compared length doubles each time.'],
    ],
    practice: ['string suffix structures', 2400, 3000],
  },
  {
    id: 'hld', tier: 6, title: 'Heavy-light decomposition',
    hook: 'Cut a tree into chains so paths become a few array ranges.',
    text: [
      'For each vertex, the child with the largest subtree is heavy. Following heavy children forms chains.',
      'Going from any vertex to the root crosses at most log n light edges, because each one at least halves the subtree size.',
      'Number the vertices chain by chain. A path then splits into O(log n) contiguous ranges, ready for a segment tree.',
    ],
    code: code`struct HLD {
    vector<int> parent, depth, head, pos;
    // parent[0] = 0 is the root, and parent[v] < v for every other vertex.
    HLD(const vector<int>& par) : parent(par), depth(par.size(), 0), head(par.size(), 0), pos(par.size(), 0) {
        int n = par.size();
        vector<int> size(n, 1), heavy(n, -1);
        for (int v = n - 1; v > 0; v--) size[par[v]] += size[v];
        for (int v = 1; v < n; v++) {
            depth[v] = depth[par[v]] + 1;
            int& h = heavy[par[v]];
            if (h < 0 || size[v] > size[h]) h = v;
        }
        int next = 0;
        for (int v = 0; v < n; v++) {
            if (v > 0 && heavy[par[v]] == v) continue;
            for (int u = v; u >= 0; u = heavy[u]) head[u] = v, pos[u] = next++;
        }
    }
    // Ranges [l, r] of positions covering the path a..b.
    vector<pair<int, int>> path(int a, int b) const {
        vector<pair<int, int>> ranges;
        for (; head[a] != head[b]; b = parent[head[b]]) {
            if (depth[head[a]] > depth[head[b]]) swap(a, b);
            ranges.push_back({pos[head[b]], pos[b]});
        }
        ranges.push_back({min(pos[a], pos[b]), max(pos[a], pos[b])});
        return ranges;
    }
};`,
    cost: 'O(log^2 n) per path query with a segment tree', trap: 'For values on edges, leave out the position of the lowest common ancestor.',
    quiz: [
      ['Light edges on a root path are at most', ['log n', 'sqrt n', 'n'], 0, 'Each halves the subtree size.'],
      ['A heavy chain occupies', ['scattered positions', 'consecutive positions', 'one position'], 1, 'That is the point of the numbering.'],
    ],
    practice: ['trees', 2400, 3000],
  },
];
