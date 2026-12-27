// Original lessons, Newbie to Specialist. Code is compiled and tested by tools/check-snippets.mjs.
const code = String.raw;

export default [
  /* ---------- Newbie ---------- */
  {
    id: 'speed', tier: 0, title: 'How fast is fast enough?',
    hook: 'Before writing code, check whether your idea can finish in time.',
    text: [
      'A judge runs roughly a few hundred million simple operations per second. Plan for about 100 million and you will rarely be surprised.',
      'Read the largest n in the constraints. It tells you which loops you can afford: n up to 5000 allows two nested loops, n up to 200000 usually needs n log n or better, and n up to 1000000000 means you must find a formula or a logarithmic method.',
      'Values matter too. A 32-bit int stops near 2.1 billion. If an answer can be n squared with n = 100000, use long long.',
    ],
    code: code`// Sum of 1..n without a loop, safe for large n.
long long sum_to(long long n) {
    return n * (n + 1) / 2;
}`,
    cost: 'O(1) instead of O(n)', trap: 'Writing int * int and storing it in a long long is too late: cast one side first.',
    quiz: [
      ['n is 200000. Which is the safest choice?', ['Two nested loops over n', 'Sorting once, then one loop', 'Three nested loops'], 1, 'Sorting is about 3.5 million steps. Two nested loops would be 40 billion.'],
      ['Which value does NOT fit in a 32-bit int?', ['1000000000', '2000000000', '3000000000'], 2, 'The limit is 2147483647.'],
    ],
    practice: ['implementation', 800, 900],
  },
  {
    id: 'greedy', tier: 0, title: 'Sorting and greedy choices', viz: 'greedy',
    hook: 'Take the best option available now, once you can argue it never hurts.',
    text: [
      'A greedy algorithm builds the answer one decision at a time and never takes a decision back.',
      'Example: you have a budget and want as many items as possible. Sort prices and buy the cheapest first. If some better plan skipped the cheapest item, swapping one of its items for the cheapest one costs no more and keeps the same count.',
      'That swapping argument is the habit to learn. If you cannot make one, search for a small case where the greedy choice fails.',
    ],
    code: code`// Most items you can buy with the given budget.
int most_items(vector<int> price, long long budget) {
    sort(price.begin(), price.end());
    int count = 0;
    for (int p : price) {
        if (p > budget) break;
        budget -= p;
        count++;
    }
    return count;
}`,
    cost: 'O(n log n)', trap: 'A rule that works on the samples can still be wrong. Try to break it with 3 or 4 tiny numbers.',
    quiz: [
      ['Prices 5, 2, 8, 1 and budget 8. How many items?', ['2', '3', '4'], 1, '1 + 2 + 5 = 8.'],
      ['Coins 1, 3, 4. Make 6 with the fewest coins. Does "largest coin first" work?', ['Yes', 'No', 'Only for even sums'], 1, 'Greedy gives 4+1+1, but 3+3 is better.'],
    ],
    practice: ['greedy', 800, 1000],
  },
  {
    id: 'prefix', tier: 0, title: 'Prefix sums', viz: 'prefix',
    hook: 'Add once, then answer any range question instantly.',
    text: [
      'Build a second array where entry i holds the total of the first i numbers. Entry 0 is 0.',
      'The sum from position l to r is then total[r] minus total[l - 1]. Everything before l cancels out.',
      'The same idea counts things: replace each value with 1 if it has the property you care about and 0 otherwise.',
    ],
    code: code`vector<long long> build_prefix(const vector<int>& a) {
    vector<long long> p(a.size() + 1, 0);
    for (size_t i = 0; i < a.size(); i++) p[i + 1] = p[i] + a[i];
    return p;
}

// Sum of a[l..r], using 1-based positions.
long long range_sum(const vector<long long>& p, int l, int r) {
    return p[r] - p[l - 1];
}`,
    cost: 'O(n) to build, O(1) per question', trap: 'Keep the extra zero at the front. It removes the special case for l = 1.',
    quiz: [
      ['a = 3 1 4 1 5. What is the sum of positions 2..4?', ['6', '8', '9'], 0, '1 + 4 + 1 = 6.'],
      ['With q questions on n numbers, the total time is about', ['n * q', 'n + q', 'q * q'], 1, 'One pass to build, then constant time each.'],
    ],
    practice: ['data structures', 800, 1200],
  },
  {
    id: 'counting', tier: 0, title: 'Counting with maps', viz: 'count',
    hook: 'Remember what you have seen so you never search twice.',
    text: [
      'Many tasks ask how often something appears, or whether its partner exists. A map from value to count answers both while you walk the array once.',
      'To count pairs with a given sum, ask before you store: how many earlier numbers equal target minus this one? Then add this one. Each pair is counted exactly once.',
      'Use an array instead of a map when values are small. It is faster and simpler.',
    ],
    code: code`// Number of pairs i < j with a[i] + a[j] == target.
long long count_pairs(const vector<int>& a, int target) {
    map<int, long long> seen;
    long long pairs = 0;
    for (int x : a) {
        auto it = seen.find(target - x);
        if (it != seen.end()) pairs += it->second;
        seen[x]++;
    }
    return pairs;
}`,
    cost: 'O(n log n)', trap: 'The number of pairs can reach about n squared over 2, so count in long long.',
    quiz: [
      ['Why look up before inserting?', ['It is faster', 'So a number is not paired with itself', 'Maps require it'], 1, 'Only earlier positions are in the map at that moment.'],
      ['a = 2 2 2 and target 4. How many pairs?', ['2', '3', '6'], 1, 'Positions (1,2), (1,3), (2,3).'],
    ],
    practice: ['implementation', 900, 1200],
  },
  {
    id: 'gcd', tier: 0, title: 'Greatest common divisor', viz: 'gcd',
    hook: 'Two thousand years old and still one of the fastest tools you have.',
    text: [
      'The greatest common divisor of a and b is the largest number that divides both.',
      'Any number dividing a and b also divides the remainder of a divided by b. So gcd(a, b) equals gcd(b, a mod b). Repeat until the second number is 0.',
      'The least common multiple is a / gcd(a, b) * b. Divide first to avoid overflow.',
    ],
    code: code`long long my_gcd(long long a, long long b) {
    while (b != 0) {
        a %= b;
        swap(a, b);
    }
    return a;
}

long long my_lcm(long long a, long long b) {
    return a / my_gcd(a, b) * b;
}`,
    cost: 'O(log min(a, b))', trap: 'a * b / gcd can overflow even when the result fits.',
    quiz: [
      ['gcd(48, 18) is', ['3', '6', '9'], 1, '48 mod 18 = 12, 18 mod 12 = 6, 12 mod 6 = 0.'],
      ['lcm(4, 6) is', ['12', '24', '2'], 0, '4 / 2 * 6 = 12.'],
    ],
    practice: ['number theory', 800, 1200],
  },

  /* ---------- Pupil ---------- */
  {
    id: 'binary', tier: 1, title: 'Binary search', viz: 'binary',
    hook: 'Throw away half of the possibilities with every question.',
    text: [
      'On a sorted array, look at the middle. If it is smaller than what you want, everything to its left is useless too. Otherwise the answer is at the middle or to the left.',
      'Keep a half-open window [low, high). The loop ends when the window is empty, and low is the first position whose value is at least the target.',
      'The standard library does this for you with lower_bound and upper_bound.',
    ],
    code: code`// First index with a[i] >= x, or a.size() if there is none.
int first_at_least(const vector<int>& a, int x) {
    int lo = 0, hi = a.size();
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] < x) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}`,
    cost: 'O(log n)', trap: 'Mixing inclusive and half-open bounds causes infinite loops. Pick one style and keep it.',
    quiz: [
      ['About how many steps for a million sorted numbers?', ['20', '1000', '500000'], 0, '2 to the 20th is about a million.'],
      ['Binary search needs the data to be', ['positive', 'sorted or monotonic', 'distinct'], 1, 'You must be able to discard a whole side.'],
    ],
    practice: ['binary search', 1000, 1400],
  },
  {
    id: 'twopointers', tier: 1, title: 'Two pointers', viz: 'twopointers',
    hook: 'Two indexes that only move forward can replace a double loop.',
    text: [
      'When all numbers are positive, stretching a window to the right only increases its sum, and shrinking it from the left only decreases it.',
      'Add the next element on the right. While the window is too big, drop elements from the left. Each element enters once and leaves at most once, so the whole run is linear.',
      'The same pattern works for "at most k different values" and "longest stretch with a property".',
    ],
    code: code`// Longest window of positive numbers with sum <= limit.
int longest_window(const vector<int>& a, long long limit) {
    long long sum = 0;
    int left = 0, best = 0;
    for (int right = 0; right < (int)a.size(); right++) {
        sum += a[right];
        while (sum > limit) sum -= a[left++];
        best = max(best, right - left + 1);
    }
    return best;
}`,
    cost: 'O(n)', trap: 'With negative numbers the sum no longer grows with the window, and this method breaks.',
    quiz: [
      ['Why is the inner while loop not O(n) every time?', ['left never moves backwards', 'It runs once', 'The array is sorted'], 0, 'Across the whole run, left advances at most n times.'],
      ['a = 2 1 3 2 and limit 5. Longest window?', ['1', '2', '3'], 1, '2+1 = 3, 1+3 = 4, 3+2 = 5; no three fit.'],
    ],
    practice: ['two pointers', 1000, 1400],
  },
  {
    id: 'sieve', tier: 1, title: 'Sieve of Eratosthenes', viz: 'sieve',
    hook: 'Find every prime up to millions by crossing out multiples.',
    text: [
      'Start with every number marked as possible. Take the smallest unmarked number: it is prime. Cross out its multiples and continue.',
      'Begin crossing at i * i, because smaller multiples were already removed by smaller primes.',
      'If you record the first prime that crossed each number, you can factorise any number in a handful of divisions.',
    ],
    code: code`vector<bool> sieve(int n) {
    vector<bool> prime(n + 1, true);
    prime[0] = false;
    if (n >= 1) prime[1] = false;
    for (long long i = 2; i * i <= n; i++) {
        if (!prime[i]) continue;
        for (long long j = i * i; j <= n; j += i) prime[j] = false;
    }
    return prime;
}`,
    cost: 'O(n log log n)', trap: 'i * i overflows an int for large n. Loop with long long.',
    quiz: [
      ['How many primes are at most 20?', ['7', '8', '9'], 1, '2 3 5 7 11 13 17 19.'],
      ['When crossing multiples of 7, the first new one is', ['14', '21', '49'], 2, '14, 21, 28, 35, 42 were handled by 2, 3 and 5.'],
    ],
    practice: ['number theory', 1100, 1500],
  },
  {
    id: 'stack', tier: 1, title: 'Monotonic stack', viz: 'stack',
    hook: 'Find the next bigger element for everyone in one pass.',
    text: [
      'Keep a stack of positions still waiting for a larger value. Their values decrease from bottom to top.',
      'When a new value arrives, every waiting element smaller than it has found its answer: pop them. Then push the new one.',
      'Each position is pushed once and popped at most once.',
    ],
    code: code`// For each i, the index of the next strictly greater element, or -1.
vector<int> next_greater(const vector<int>& a) {
    vector<int> answer(a.size(), -1), waiting;
    for (int i = 0; i < (int)a.size(); i++) {
        while (!waiting.empty() && a[waiting.back()] < a[i]) {
            answer[waiting.back()] = i;
            waiting.pop_back();
        }
        waiting.push_back(i);
    }
    return answer;
}`,
    cost: 'O(n)', trap: 'Store positions, not values. You almost always need to know where the element was.',
    quiz: [
      ['a = 2 1 3. The next greater of the 1 is', ['2', '3', 'none'], 1, 'The 3 comes right after it.'],
      ['Elements left on the stack at the end', ['have no greater element to the right', 'are the largest overall', 'are errors'], 0, 'Nothing arrived that could pop them.'],
    ],
    practice: ['data structures', 1200, 1500],
  },

  /* ---------- Specialist ---------- */
  {
    id: 'answer', tier: 2, title: 'Binary search on the answer', viz: 'answer',
    hook: 'If you can check a guess, you can find the best one.',
    text: [
      'Some problems ask for the smallest time, size or speed that makes something possible. Solving it directly may be hard while checking one guess is easy.',
      'If a guess works, every larger guess works too. That monotonic property lets you binary search over guesses.',
      'Example: machines need t[i] seconds per item. How long to make k items? In T seconds machine i makes T / t[i] items.',
    ],
    code: code`// Fewest seconds to make k items; machine i needs t[i] seconds per item.
long long fastest(const vector<long long>& t, long long k) {
    long long lo = 0, hi = *min_element(t.begin(), t.end()) * k;
    while (lo < hi) {
        long long mid = lo + (hi - lo) / 2, made = 0;
        for (long long x : t) made += min(mid / x, k);
        if (made >= k) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}`,
    cost: 'O(n log(answer))', trap: 'Make sure hi is really big enough, and cap partial counts so they cannot overflow.',
    quiz: [
      ['What must be true to use this technique?', ['The check is monotonic', 'The input is sorted', 'The answer is small'], 0, 'Once a guess works, all bigger ones must work.'],
      ['Machines 2 and 3 seconds. Time for 5 items?', ['5', '6', '8'], 1, 'In 6 seconds they make 3 + 2.'],
    ],
    practice: ['binary search', 1300, 1700],
  },
  {
    id: 'power', tier: 2, title: 'Fast powers and modular inverse', viz: 'power',
    hook: 'Huge exponents in a few dozen multiplications.',
    text: [
      'Square the base repeatedly: b, b^2, b^4, b^8. Write the exponent in binary and multiply together the squares matching its 1 bits.',
      'Problems often ask for answers modulo a large prime p. Addition and multiplication work as usual if you reduce after each step.',
      'Division does not. For prime p, Fermat tells us a^(p-1) is 1 mod p, so dividing by a means multiplying by a^(p-2).',
    ],
    code: code`const long long MOD = 1000000007;

long long power(long long base, long long exp) {
    long long result = 1;
    base %= MOD;
    while (exp > 0) {
        if (exp & 1) result = result * base % MOD;
        base = base * base % MOD;
        exp >>= 1;
    }
    return result;
}

long long inverse(long long a) {
    return power(a, MOD - 2);
}`,
    cost: 'O(log exp)', trap: 'The inverse trick needs a prime modulus and a not divisible by it.',
    quiz: [
      ['How many squarings are needed for exponent 1000000000, roughly?', ['30', '1000', '31623'], 0, '2 to the 30th is about a billion.'],
      ['Under a prime p, 1/a equals', ['a^(p-1)', 'a^(p-2)', 'p - a'], 1, 'a * a^(p-2) = a^(p-1) = 1.'],
    ],
    practice: ['math', 1300, 1700],
  },
  {
    id: 'bfs', tier: 2, title: 'Breadth-first search', viz: 'bfs',
    hook: 'Explore a graph in rings to get shortest paths when every edge costs 1.',
    text: [
      'Put the start in a queue with distance 0. Take vertices out in order; every unvisited neighbour is one step further, so record that and add it to the queue.',
      'Because the queue serves closer vertices first, the first time you reach a vertex is by a shortest path.',
      'Grids are graphs too: each cell is a vertex with up to four neighbours.',
    ],
    code: code`// Distance from s to every vertex; -1 means unreachable.
vector<int> bfs(const vector<vector<int>>& g, int s) {
    vector<int> dist(g.size(), -1);
    queue<int> q;
    dist[s] = 0;
    q.push(s);
    while (!q.empty()) {
        int v = q.front();
        q.pop();
        for (int u : g[v]) {
            if (dist[u] != -1) continue;
            dist[u] = dist[v] + 1;
            q.push(u);
        }
    }
    return dist;
}`,
    cost: 'O(V + E)', trap: 'Mark a vertex when you push it, not when you pop it, or it enters the queue many times.',
    quiz: [
      ['BFS gives shortest paths when', ['all edges have equal weight', 'weights are positive', 'the graph is a tree only'], 0, 'Unequal weights need Dijkstra.'],
      ['Which structure drives BFS?', ['Stack', 'Queue', 'Heap'], 1, 'First in, first out keeps the rings in order.'],
    ],
    practice: ['graphs', 1300, 1700],
  },
  {
    id: 'dfs', tier: 2, title: 'Depth-first search and components', viz: 'dfs',
    hook: 'Walk as far as you can, then back up.',
    text: [
      'From a vertex, visit an unvisited neighbour and continue from there. When nothing new is left, return to where you came from.',
      'One run colours everything connected to its start. Start a new run from every still-uncoloured vertex and the number of runs is the number of connected components.',
      'The order in which DFS finishes vertices powers many later algorithms.',
    ],
    code: code`int count_components(const vector<vector<int>>& g) {
    vector<bool> seen(g.size(), false);
    int components = 0;
    for (int s = 0; s < (int)g.size(); s++) {
        if (seen[s]) continue;
        components++;
        vector<int> stack = {s};
        seen[s] = true;
        while (!stack.empty()) {
            int v = stack.back();
            stack.pop_back();
            for (int u : g[v]) {
                if (!seen[u]) {
                    seen[u] = true;
                    stack.push_back(u);
                }
            }
        }
    }
    return components;
}`,
    cost: 'O(V + E)', trap: 'Recursive DFS on a chain of 200000 vertices can overflow the call stack. An explicit stack is safe.',
    quiz: [
      ['5 vertices and edges 1-2, 3-4. Components?', ['2', '3', '5'], 1, '{1,2}, {3,4}, {5}.'],
      ['Vertices in an undirected graph are in one component when', ['a path joins them', 'they share an edge', 'they have equal degree'], 0, 'The path can be any length.'],
    ],
    practice: ['dfs and similar', 1200, 1600],
  },
  {
    id: 'coins', tier: 2, title: 'Dynamic programming: coins', viz: 'coins',
    hook: 'Solve small amounts first and reuse them for bigger ones.',
    text: [
      'Dynamic programming needs a state, a way to build it from smaller states, and a starting value.',
      'State: the fewest coins that make amount x. To make x, the last coin is some c, so the answer is 1 plus the best for x - c, over all coins.',
      'Start with best[0] = 0 and fill amounts in increasing order.',
    ],
    code: code`// Fewest coins to make amount, or -1 if impossible.
int fewest_coins(const vector<int>& coins, int amount) {
    const int NONE = INT_MAX;
    vector<int> best(amount + 1, NONE);
    best[0] = 0;
    for (int x = 1; x <= amount; x++)
        for (int c : coins)
            if (c <= x && best[x - c] != NONE)
                best[x] = min(best[x], best[x - c] + 1);
    return best[amount] == NONE ? -1 : best[amount];
}`,
    cost: 'O(amount * coins)', trap: 'Adding 1 to the "impossible" marker overflows. Check for it first.',
    quiz: [
      ['Coins 1, 3, 4. Fewest coins for 6?', ['2', '3', '6'], 0, '3 + 3.'],
      ['The base case here is', ['best[1] = 1', 'best[0] = 0', 'best[amount] = 0'], 1, 'Zero coins make zero.'],
    ],
    practice: ['dp', 1200, 1600],
  },
];
