// Step-by-step traces of the algorithms. Pure: each generator returns frames; views/learn.js draws them.
// A frame is { note, rows: [{ label, cells: [{ v, s }] }] } or { note, graph: { nodes, edges, directed } }.
// Cell and node states: '' idle, 'on' current, 'hit' settled, 'off' discarded, 'look' being examined.

const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const list = (rng, n, lo, hi) => Array.from({ length: n }, () => int(rng, lo, hi));
const row = (label, values, state = () => '') => ({ label, cells: values.map((v, i) => ({ v, s: state(i, v) })) });
const range = (n) => Array.from({ length: n }, (_, i) => i);

/* Fixed layout for graph pictures: x in 0..100, y in 0..60. */
const SPOTS = [[8, 30], [30, 8], [30, 52], [52, 30], [72, 8], [72, 52], [92, 30]];
const LINKS = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 4], [3, 5], [4, 6], [5, 6], [2, 5]];
const pickLinks = (rng) => LINKS.filter((l, i) => [0, 1, 2, 4, 6, 7].includes(i) || rng() < 0.45);
const picture = (edges, nodeState, nodeLabel, edgeState = () => '', edgeLabel = () => '', directed = false) => ({
  directed,
  nodes: SPOTS.map(([x, y], i) => ({ x, y, label: nodeLabel(i), s: nodeState(i), name: 'ABCDEFG'[i] })),
  edges: edges.map(([a, b], i) => ({ a, b, s: edgeState(i), label: edgeLabel(i) })),
});
const name = (i) => 'ABCDEFG'[i];

export const VIZ = {
  greedy(rng) {
    const price = list(rng, 8, 1, 12).sort((a, b) => a - b);
    let budget = int(rng, 15, 25);
    const frames = [{ note: `Sorted prices. Budget ${budget}.`, rows: [row('price', price)] }];
    let i = 0;
    for (; i < price.length && price[i] <= budget; i++) {
      budget -= price[i];
      frames.push({ note: `Buy ${price[i]}. Budget left: ${budget}.`, rows: [row('price', price, (j) => (j < i ? 'hit' : j === i ? 'on' : ''))] });
    }
    frames.push({ note: `Bought ${i} items. Nothing else fits.`, rows: [row('price', price, (j) => (j < i ? 'hit' : 'off'))] });
    return frames;
  },

  prefix(rng) {
    const a = list(rng, 7, 1, 9);
    const p = Array(8).fill('');
    p[0] = 0;
    const frames = [{ note: 'The prefix array starts with 0.', rows: [row('a', ['', ...a]), row('total', p, (j) => (j === 0 ? 'on' : ''))] }];
    for (let i = 1; i <= a.length; i++) {
      p[i] = p[i - 1] + a[i - 1];
      frames.push({ note: `total[${i}] = ${p[i - 1]} + ${a[i - 1]}`, rows: [row('a', ['', ...a], (j) => (j === i ? 'look' : '')), row('total', p, (j) => (j === i ? 'on' : j === i - 1 ? 'look' : ''))] });
    }
    const l = int(rng, 2, 3);
    const r = int(rng, 5, 7);
    frames.push({ note: `Sum of ${l}..${r} = total[${r}] - total[${l - 1}] = ${p[r]} - ${p[l - 1]} = ${p[r] - p[l - 1]}`, rows: [row('a', ['', ...a], (j) => (j >= l && j <= r ? 'hit' : '')), row('total', p, (j) => (j === r || j === l - 1 ? 'on' : ''))] });
    return frames;
  },

  count(rng) {
    const a = list(rng, 7, 1, 6);
    const target = 7;
    const seen = Array(6).fill(0);
    let pairs = 0;
    const frames = [{ note: `Count pairs with sum ${target}.`, rows: [row('a', a), row('value', [1, 2, 3, 4, 5, 6]), row('seen', seen)] }];
    a.forEach((x, i) => {
      const need = target - x;
      const found = seen[need - 1] || 0;
      pairs += found;
      seen[x - 1]++;
      frames.push({ note: `${x} needs ${need}, seen ${found} time(s). Pairs: ${pairs}.`, rows: [row('a', a, (j) => (j === i ? 'on' : j < i ? 'off' : '')), row('value', [1, 2, 3, 4, 5, 6], (j) => (j + 1 === need ? 'look' : '')), row('seen', seen, (j) => (j === x - 1 ? 'hit' : ''))] });
    });
    return frames;
  },

  gcd(rng) {
    const g = int(rng, 3, 12);
    let a = g * int(rng, 8, 20);
    let b = g * int(rng, 3, 7);
    const frames = [{ note: `Find gcd(${a}, ${b}).`, rows: [row('a b', [a, b])] }];
    while (b) {
      const rem = a % b;
      const note = `${a} mod ${b} = ${rem}`;
      [a, b] = [b, rem];
      frames.push({ note, rows: [row('a b', [a, b], (j) => (j === 1 ? 'look' : 'on'))] });
    }
    frames.push({ note: `b is 0, so the gcd is ${a}.`, rows: [row('a b', [a, 0], (j) => (j === 0 ? 'hit' : 'off'))] });
    return frames;
  },

  binary(rng) {
    let v = 0;
    const a = range(11).map(() => (v += int(rng, 1, 5)));
    const target = a[int(rng, 0, 10)];
    let lo = 0;
    let hi = a.length;
    const state = (mid) => (j) => (j === mid ? 'on' : j < lo || j >= hi ? 'off' : '');
    const frames = [{ note: `Find the first value that is at least ${target}.`, rows: [row('a', a)] }];
    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      const right = a[mid] < target;
      frames.push({ note: `Middle is ${a[mid]}: ${right ? 'too small, go right' : 'big enough, keep left'}.`, rows: [row('a', a, state(mid))] });
      if (right) lo = mid + 1;
      else hi = mid;
    }
    frames.push({ note: `Found: position ${lo} holds ${a[lo]}.`, rows: [row('a', a, (j) => (j === lo ? 'hit' : 'off'))] });
    return frames;
  },

  twopointers(rng) {
    const a = list(rng, 10, 1, 6);
    const limit = int(rng, 9, 13);
    let sum = 0;
    let left = 0;
    let best = 0;
    const frames = [{ note: `Longest window with sum at most ${limit}.`, rows: [row('a', a)] }];
    const snap = (right, note) => frames.push({ note, rows: [row('a', a, (j) => (j >= left && j <= right ? 'on' : j < left ? 'off' : ''))] });
    for (let right = 0; right < a.length; right++) {
      sum += a[right];
      snap(right, `Add ${a[right]}. Sum ${sum}.`);
      while (sum > limit) {
        sum -= a[left++];
        snap(right, `Too big. Drop from the left. Sum ${sum}.`);
      }
      best = Math.max(best, right - left + 1);
    }
    frames.push({ note: `Longest window: ${best}.`, rows: [row('a', a)] });
    return frames;
  },

  sieve() {
    const n = 40;
    const gone = new Set();
    const primes = new Set();
    const numbers = range(n - 1).map((i) => i + 2);
    const draw = (now) => [0, 13, 26].map((from) => row('', numbers.slice(from, from + 13), (_, v) => (v === now ? 'on' : primes.has(v) ? 'hit' : gone.has(v) ? 'off' : '')));
    const frames = [{ note: 'Every number from 2 to 40 might be prime.', rows: draw() }];
    for (let i = 2; i * i <= n; i++) {
      if (gone.has(i)) continue;
      primes.add(i);
      for (let j = i * i; j <= n; j += i) gone.add(j);
      frames.push({ note: `${i} is prime. Cross out its multiples from ${i * i}.`, rows: draw(i) });
    }
    numbers.filter((v) => !gone.has(v)).forEach((v) => primes.add(v));
    frames.push({ note: `Everything left is prime: ${primes.size} of them.`, rows: draw() });
    return frames;
  },

  stack(rng) {
    const a = list(rng, 8, 1, 9);
    const answer = Array(a.length).fill('?');
    const waiting = [];
    const frames = [];
    const snap = (i, note) => frames.push({ note, rows: [row('a', a, (j) => (j === i ? 'on' : waiting.includes(j) ? 'look' : '')), row('next', answer, (j) => (answer[j] === '?' ? '' : 'hit')), row('stack', waiting.length ? waiting.map((j) => a[j]) : ['-'])] });
    snap(-1, 'Find the next greater value for each position.');
    a.forEach((x, i) => {
      while (waiting.length && a[waiting.at(-1)] < x) {
        const j = waiting.pop();
        answer[j] = x;
        snap(i, `${x} is greater than ${a[j]}: pop it.`);
      }
      waiting.push(i);
      snap(i, `Push ${x}.`);
    });
    waiting.forEach((j) => { answer[j] = -1; });
    snap(-1, 'Whatever is still waiting has no greater element.');
    return frames;
  },

  answer(rng) {
    const t = [int(rng, 2, 3), int(rng, 3, 5), int(rng, 4, 7)];
    const k = int(rng, 6, 10);
    let lo = 0;
    let hi = Math.min(...t) * k;
    const made = (s) => t.reduce((sum, x) => sum + Math.floor(s / x), 0);
    const frames = [{ note: `Machines need ${t.join(', ')} seconds. Make ${k} items.`, rows: [row('window', [lo, hi])] }];
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const n = made(mid);
      frames.push({ note: `In ${mid}s they make ${n}: ${n >= k ? 'enough, try less' : 'not enough, try more'}.`, rows: [row('window', [lo, hi]), row('guess', [mid], () => (n >= k ? 'hit' : 'on')), row('each', t.map((x) => Math.floor(mid / x)), () => 'look')] });
      if (n >= k) hi = mid;
      else lo = mid + 1;
    }
    frames.push({ note: `Fastest possible: ${lo} seconds.`, rows: [row('answer', [lo], () => 'hit')] });
    return frames;
  },

  power(rng) {
    let base = int(rng, 2, 5);
    let exp = int(rng, 9, 27);
    let result = 1;
    const bits = exp.toString(2).split('').map(Number);
    let used = 0;
    const draw = () => [row('bits', bits, (j) => (j === bits.length - 1 - used ? 'on' : j > bits.length - 1 - used ? 'off' : '')), row('b r', [base, result], (j) => (j ? 'hit' : 'look'))];
    const frames = [{ note: `${base} to the power ${exp}, modulo 1000.`, rows: draw() }];
    while (exp > 0) {
      const take = exp & 1;
      if (take) result = (result * base) % 1000;
      frames.push({ note: take ? `Bit is 1: multiply the result by ${base}. Result ${result}.` : 'Bit is 0: skip.', rows: draw() });
      base = (base * base) % 1000;
      exp >>= 1;
      used++;
    }
    frames.push({ note: `Answer: ${result}.`, rows: [row('result', [result], () => 'hit')] });
    return frames;
  },

  bfs(rng) {
    const edges = pickLinks(rng);
    const dist = Array(7).fill(null);
    dist[0] = 0;
    const queue = [0];
    const frames = [];
    const snap = (now, note) => frames.push({ note, graph: picture(edges, (i) => (i === now ? 'on' : queue.includes(i) ? 'look' : dist[i] !== null ? 'hit' : ''), (i) => dist[i] ?? '') });
    snap(-1, 'Start at A with distance 0.');
    while (queue.length) {
      const v = queue.shift();
      const found = [];
      for (const [a, b] of edges) {
        const u = a === v ? b : b === v ? a : -1;
        if (u < 0 || dist[u] !== null) continue;
        dist[u] = dist[v] + 1;
        queue.push(u);
        found.push(name(u));
      }
      snap(v, `Take ${name(v)}. ${found.length ? `New in the queue: ${found.join(', ')}.` : 'No new neighbours.'}`);
    }
    snap(-1, 'Every number is a shortest distance from A.');
    return frames;
  },

  dfs(rng) {
    const edges = pickLinks(rng);
    const order = [];
    const frames = [{ note: 'Go as deep as possible from A.', graph: picture(edges, () => '', () => '') }];
    const visit = (v, path) => {
      order.push(v);
      frames.push({ note: `Visit ${name(v)}. Path: ${[...path, v].map(name).join(' ')}`, graph: picture(edges, (i) => (i === v ? 'on' : path.includes(i) ? 'look' : order.includes(i) ? 'hit' : ''), (i) => (order.indexOf(i) + 1 || '')) });
      for (const [a, b] of edges) {
        const u = a === v ? b : b === v ? a : -1;
        if (u >= 0 && !order.includes(u)) visit(u, [...path, v]);
      }
    };
    visit(0, []);
    frames.push({ note: 'All vertices reached: one component. Numbers show visit order.', graph: picture(edges, () => 'hit', (i) => order.indexOf(i) + 1) });
    return frames;
  },

  coins(rng) {
    const coins = rng() < 0.5 ? [1, 3, 4] : [2, 5, 7];
    const best = Array(13).fill('');
    best[0] = 0;
    const frames = [{ note: `Coins ${coins.join(', ')}. Zero coins make 0.`, rows: [row('amount', range(13)), row('best', best, (j) => (j === 0 ? 'hit' : ''))] }];
    for (let x = 1; x <= 12; x++) {
      const from = coins.filter((c) => c <= x && typeof best[x - c] === 'number');
      best[x] = from.length ? 1 + Math.min(...from.map((c) => best[x - c])) : 'x';
      frames.push({ note: from.length ? `${x}: 1 + best of amounts ${from.map((c) => x - c).join(', ')} = ${best[x]}` : `${x} cannot be made.`, rows: [row('amount', range(13), (j) => (j === x ? 'on' : '')), row('best', best, (j) => (j === x ? 'on' : from.some((c) => x - c === j) ? 'look' : ''))] });
    }
    return frames;
  },

  knapsack(rng) {
    const items = range(3).map(() => ({ w: int(rng, 1, 4), v: int(rng, 2, 9) }));
    const best = Array(9).fill(0);
    const frames = [{ note: `Capacity 8. Items as weight/value: ${items.map((i) => `${i.w}/${i.v}`).join('  ')}`, rows: [row('weight', range(9)), row('best', best)] }];
    items.forEach(({ w, v }, k) => {
      for (let c = 8; c >= w; c--) {
        const take = best[c - w] + v;
        const better = take > best[c];
        const old = best[c];
        best[c] = Math.max(old, take);
        frames.push({ note: `Item ${k + 1} (${w}/${v}) at ${c}: keep ${old} or take ${take}${better ? ', taking it' : ''}.`, rows: [row('weight', range(9), (j) => (j === c ? 'on' : '')), row('best', best, (j) => (j === c ? (better ? 'hit' : 'on') : j === c - w ? 'look' : ''))] });
      }
    });
    frames.push({ note: `Best value: ${best[8]}.`, rows: [row('best', best, (j) => (j === 8 ? 'hit' : ''))] });
    return frames;
  },

  lis(rng) {
    const a = list(rng, 9, 1, 20);
    const tail = [];
    const frames = [{ note: 'tail[k]: smallest end of an increasing run of length k+1.', rows: [row('a', a), row('tail', ['-'])] }];
    a.forEach((x, i) => {
      let at = tail.findIndex((t) => t >= x);
      const grows = at < 0;
      if (grows) at = tail.length;
      tail[at] = x;
      frames.push({ note: grows ? `${x} extends the longest run to ${tail.length}.` : `${x} becomes a smaller end for length ${at + 1}.`, rows: [row('a', a, (j) => (j === i ? 'on' : j < i ? 'off' : '')), row('tail', tail, (j) => (j === at ? 'hit' : ''))] });
    });
    frames.push({ note: `Longest increasing subsequence: ${tail.length}.`, rows: [row('a', a), row('tail', tail, () => 'hit')] });
    return frames;
  },

  dsu(rng) {
    const parent = range(8);
    const find = (v) => (parent[v] === v ? v : find(parent[v]));
    const draw = (on) => [row('element', range(8), (j) => (on.includes(j) ? 'on' : '')), row('parent', parent, (j) => (parent[j] === j ? 'hit' : '')), row('root', range(8).map(find))];
    const frames = [{ note: 'Everyone starts alone.', rows: draw([]) }];
    for (let k = 0; k < 8; k++) {
      const a = int(rng, 0, 7);
      const b = (a + int(rng, 1, 7)) % 8;
      let x = find(a);
      let y = find(b);
      if (x === y) {
        frames.push({ note: `unite(${a}, ${b}): already together.`, rows: draw([a, b]) });
        continue;
      }
      const size = (r) => range(8).filter((v) => find(v) === r).length;
      if (size(x) < size(y)) [x, y] = [y, x];
      parent[y] = x;
      frames.push({ note: `unite(${a}, ${b}): hang root ${y} under root ${x}.`, rows: draw([a, b]) });
    }
    return frames;
  },

  dijkstra(rng) {
    const edges = pickLinks(rng);
    const weight = edges.map(() => int(rng, 1, 9));
    const dist = Array(7).fill(Infinity);
    const done = new Set();
    dist[0] = 0;
    const frames = [];
    const snap = (now, look, note) => frames.push({ note, graph: picture(edges, (i) => (i === now ? 'on' : done.has(i) ? 'hit' : dist[i] < Infinity ? 'look' : ''), (i) => (dist[i] < Infinity ? dist[i] : '∞'), (i) => (look.includes(i) ? 'on' : ''), (i) => weight[i]) });
    snap(-1, [], 'A starts at 0, everyone else at infinity.');
    while (done.size < 7) {
      const v = range(7).filter((i) => !done.has(i)).sort((a, b) => dist[a] - dist[b])[0];
      if (dist[v] === Infinity) break;
      done.add(v);
      const improved = [];
      edges.forEach(([a, b], i) => {
        const u = a === v ? b : b === v ? a : -1;
        if (u >= 0 && dist[v] + weight[i] < dist[u]) {
          dist[u] = dist[v] + weight[i];
          improved.push(i);
        }
      });
      snap(v, improved, `${name(v)} is closest (${dist[v]}). ${improved.length ? `Improved ${improved.length} neighbour(s).` : 'Nothing improves.'}`);
    }
    snap(-1, [], 'All distances are final.');
    return frames;
  },

  topo(rng) {
    const edges = pickLinks(rng);
    const indeg = range(7).map((v) => edges.filter(([, b]) => b === v).length);
    const order = [];
    const frames = [];
    const snap = (now, note) => frames.push({ note, graph: picture(edges, (i) => (i === now ? 'on' : order.includes(i) ? 'off' : indeg[i] === 0 ? 'look' : ''), (i) => indeg[i], (i) => (order.includes(edges[i][0]) ? 'off' : ''), () => '', true) });
    snap(-1, 'Numbers are incoming edges still unmet.');
    while (order.length < 7) {
      const v = range(7).find((i) => !order.includes(i) && indeg[i] === 0);
      order.push(v);
      edges.forEach(([a, b]) => { if (a === v) indeg[b]--; });
      snap(v, `Take ${name(v)}. Order: ${order.map(name).join(' ')}`);
    }
    return frames;
  },

  pascal() {
    const rows = [];
    const frames = [];
    for (let n = 0; n <= 7; n++) {
      rows.push(range(n + 1).map((k) => (k === 0 || k === n ? 1 : rows[n - 1][k - 1] + rows[n - 1][k])));
      frames.push({ note: n < 2 ? `Row ${n}.` : `Row ${n}: each inner entry adds the two above it.`, rows: rows.map((r, i) => row(`n=${i}`, r, () => (i === n ? 'on' : i === n - 1 ? 'look' : ''))) });
    }
    return frames;
  },

  fenwick(rng) {
    const a = list(rng, 8, 1, 9);
    const t = Array(8).fill(0);
    const frames = [{ note: 'Add the values one by one.', rows: [row('pos', range(8).map((i) => i + 1)), row('a', a), row('tree', t)] }];
    a.forEach((x, k) => {
      const touched = [];
      for (let i = k + 1; i <= 8; i += i & -i) {
        t[i - 1] += x;
        touched.push(i);
      }
      frames.push({ note: `add(${k + 1}, ${x}) updates positions ${touched.join(', ')}.`, rows: [row('pos', range(8).map((i) => i + 1)), row('a', a, (j) => (j === k ? 'on' : '')), row('tree', t, (j) => (touched.includes(j + 1) ? 'hit' : ''))] });
    });
    const q = int(rng, 5, 7);
    const read = [];
    let sum = 0;
    for (let i = q; i > 0; i -= i & -i) {
      read.push(i);
      sum += t[i - 1];
      frames.push({ note: `sum(${q}): read position ${i}. So far ${sum}.`, rows: [row('pos', range(8).map((j) => j + 1)), row('a', a, (j) => (j < q ? 'look' : '')), row('tree', t, (j) => (j + 1 === i ? 'on' : read.includes(j + 1) ? 'hit' : ''))] });
    }
    return frames;
  },

  segtree(rng) {
    const a = list(rng, 8, 1, 20);
    const t = Array(16).fill('');
    a.forEach((x, i) => { t[8 + i] = x; });
    // span: how many leaves a node covers, so it is drawn exactly above them.
    const draw = (mark) => [[1, 2], [2, 4], [4, 8], [8, 16]].map(([from, to]) => ({ ...row(from === 8 ? 'leaves' : `min ${8 / from}`, t.slice(from, to), (j) => mark(from + j)), span: 8 / from }));
    const frames = [{ note: 'The values sit in the leaves.', rows: draw(() => '') }];
    for (let i = 7; i > 0; i--) {
      t[i] = Math.min(t[2 * i], t[2 * i + 1]);
      frames.push({ note: `Node = min(${t[2 * i]}, ${t[2 * i + 1]}) = ${t[i]}`, rows: draw((n) => (n === i ? 'on' : n === 2 * i || n === 2 * i + 1 ? 'look' : '')) });
    }
    const L = int(rng, 1, 2);
    const R = int(rng, 6, 7);
    const used = [];
    let best = Infinity;
    for (let l = L + 8, r = R + 8; l < r; l >>= 1, r >>= 1) {
      if (l & 1) used.push(l++);
      if (r & 1) used.push(--r);
    }
    used.forEach((n, k) => {
      best = Math.min(best, t[n]);
      frames.push({ note: `Minimum of positions ${L}..${R - 1}: take this node. So far ${best}.`, rows: draw((x) => (x === n ? 'on' : used.slice(0, k).includes(x) ? 'hit' : '')) });
    });
    return frames;
  },

  kmp(rng) {
    const s = range(10).map(() => (rng() < 0.6 ? 'a' : 'b'));
    const pi = Array(10).fill('');
    pi[0] = 0;
    const frames = [{ note: 'pi[0] is always 0.', rows: [row('s', s), row('pi', pi, (j) => (j === 0 ? 'on' : ''))] }];
    for (let i = 1; i < s.length; i++) {
      let k = pi[i - 1];
      while (k > 0 && s[i] !== s[k]) k = pi[k - 1];
      if (s[i] === s[k]) k++;
      pi[i] = k;
      frames.push({ note: k ? `The first ${k} character(s) also end here.` : 'No prefix ends here.', rows: [row('s', s, (j) => (j === i ? 'on' : j < k ? 'hit' : j > i - k && j < i ? 'look' : '')), row('pi', pi, (j) => (j === i ? 'on' : ''))] });
    }
    return frames;
  },

  flow(rng) {
    // Directed, acyclic: A is the source and G the sink.
    const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 4], [3, 5], [4, 6], [5, 6], [2, 5]];
    const cap = edges.map(() => int(rng, 2, 9));
    const used = edges.map(() => 0);
    let total = 0;
    const frames = [];
    const snap = (path, note) => frames.push({ note, graph: picture(edges, (i) => (i === 0 || i === 6 ? 'hit' : ''), () => '', (i) => (path.includes(i) ? 'on' : used[i] === cap[i] ? 'off' : ''), (i) => `${used[i]}/${cap[i]}`, true) });
    snap([], 'Labels show flow / capacity. Push from A to G.');
    for (;;) {
      const via = Array(7).fill(null);
      const queue = [0];
      while (queue.length && via[6] === null) {
        const v = queue.shift();
        edges.forEach(([a, b], i) => {
          if (a === v && used[i] < cap[i] && b !== 0 && via[b] === null) { via[b] = [i, 1]; queue.push(b); }
          else if (b === v && used[i] > 0 && a !== 0 && via[a] === null) { via[a] = [i, -1]; queue.push(a); }
        });
      }
      if (via[6] === null) break;
      const path = [];
      for (let v = 6; v !== 0;) {
        const [i, dir] = via[v];
        path.push([i, dir]);
        v = dir > 0 ? edges[i][0] : edges[i][1];
      }
      const push = Math.min(...path.map(([i, dir]) => (dir > 0 ? cap[i] - used[i] : used[i])));
      path.forEach(([i, dir]) => { used[i] += dir * push; });
      total += push;
      snap(path.map(([i]) => i), `Augmenting path carries ${push}. Total flow ${total}.`);
    }
    snap([], `No path left. Maximum flow: ${total}.`);
    return frames;
  },
};
