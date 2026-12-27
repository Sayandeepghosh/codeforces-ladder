// Compiles every lesson's C++ with g++ and runs checks against it. Run: npm run check:snippets
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LESSONS } from '../js/lessons/index.js';

const TESTS = {
  speed: 'CHECK(sum_to(100) == 5050); CHECK(sum_to(1000000000LL) == 500000000500000000LL);',
  greedy: 'CHECK(most_items({5,2,8,1}, 8) == 3); CHECK(most_items({9}, 3) == 0);',
  prefix: 'auto p = build_prefix({3,1,4,1,5}); CHECK(range_sum(p, 2, 4) == 6); CHECK(range_sum(p, 1, 5) == 14);',
  counting: 'CHECK(count_pairs({2,2,2}, 4) == 3); CHECK(count_pairs({1,5,3,3}, 6) == 2);',
  gcd: 'CHECK(my_gcd(48,18) == 6); CHECK(my_gcd(7,0) == 7); CHECK(my_lcm(4,6) == 12);',
  binary: 'vector<int> a={1,3,3,7}; CHECK(first_at_least(a,3)==1); CHECK(first_at_least(a,4)==3); CHECK(first_at_least(a,9)==4); CHECK(first_at_least(a,0)==0);',
  twopointers: 'CHECK(longest_window({2,1,3,2}, 5) == 2); CHECK(longest_window({9,9}, 3) == 0); CHECK(longest_window({1,1,1}, 3) == 3);',
  sieve: 'auto p = sieve(100); CHECK(count(p.begin(), p.end(), true) == 25); CHECK(!sieve(1)[1]); CHECK(!sieve(0)[0]);',
  stack: 'CHECK((next_greater({2,1,3}) == vector<int>{2,2,-1}));',
  answer: 'CHECK(fastest({2,3}, 5) == 6); CHECK(fastest({3,2,5}, 7) == 8); CHECK(fastest({1}, 1) == 1);',
  power: 'CHECK(power(2,10) == 1024); CHECK(power(5,0) == 1); CHECK(inverse(3) * 3 % MOD == 1);',
  bfs: 'vector<vector<int>> g={{1,2},{0,3},{0},{1},{}}; CHECK((bfs(g,0) == vector<int>{0,1,1,2,-1}));',
  dfs: 'vector<vector<int>> g={{1},{0},{3},{2},{}}; CHECK(count_components(g) == 3);',
  coins: 'CHECK(fewest_coins({1,3,4}, 6) == 2); CHECK(fewest_coins({5}, 3) == -1); CHECK(fewest_coins({2}, 0) == 0);',
  knapsack: 'CHECK(knapsack({2,3,4}, {3,4,5}, 5) == 7); CHECK(knapsack({1}, {10}, 3) == 10);',
  lis: 'CHECK(lis_length({3,1,4,2,5}) == 3); CHECK(lis_length({2,2,2}) == 1); CHECK(lis_length({}) == 0);',
  dsu: 'DSU d(5); CHECK(d.unite(0,1)); CHECK(d.unite(1,2)); CHECK(!d.unite(0,2)); CHECK(d.find(2)==d.find(0)); CHECK(d.find(3)!=d.find(0));',
  dijkstra: 'vector<vector<pair<int,int>>> g={{{1,4},{2,1}},{},{{1,2}},{}}; auto d=dijkstra(g,0); CHECK(d[1]==3); CHECK(d[2]==1); CHECK(d[3]==LLONG_MAX);',
  topo: 'vector<vector<int>> g={{1},{2},{}}; CHECK((topo_order(g)==vector<int>{0,1,2})); vector<vector<int>> c={{1},{0}}; CHECK(topo_order(c).size() < 2);',
  binom: 'Binomial b(100); CHECK(b.choose(5,2)==10); CHECK(b.choose(4,2)==6); CHECK(b.choose(3,5)==0); CHECK(b.choose(100,0)==1);',
  fenwick: 'Fenwick f(8); for(int i=1;i<=8;i++) f.add(i,i); CHECK(f.sum(8)==36); f.add(3,10); CHECK(f.sum(3)==16); CHECK(f.sum(2)==3);',
  segtree: 'vector<int> a={5,2,8,6,3,7,1}; MinTree t(a); for(int l=0;l<7;l++) for(int r=l+1;r<=7;r++) CHECK(t.query(l,r)==*min_element(a.begin()+l,a.begin()+r)); t.set(6,9); CHECK(t.query(4,7)==3);',
  kmp: 'CHECK((prefix_function("abab")==vector<int>{0,0,1,2})); CHECK((prefix_function("aaa")==vector<int>{0,1,2}));',
  bitmask: 'vector<vector<int>> d={{0,10,15,20},{10,0,35,25},{15,35,0,30},{20,25,30,0}}; CHECK(tour(d)==80);',
  lca: 'LCA t({0,0,0,1,1,2,3}); CHECK(t.query(6,4)==1); CHECK(t.query(6,5)==0); CHECK(t.query(3,1)==1); CHECK(t.query(2,2)==2);',
  lazy: 'mt19937 r(1); RangeAddSum t(13); vector<long long> a(13,0); for(int q=0;q<500;q++){int x=r()%13,y=r()%13; if(x>y) swap(x,y); if(r()%2){long long v=r()%9; t.add(x,y,v); for(int i=x;i<=y;i++) a[i]+=v;} else CHECK(t.sum(x,y)==accumulate(a.begin()+x,a.begin()+y+1,0LL));}',
  scc: 'vector<vector<int>> g={{1},{2},{0,3},{}}; SCC s(g); CHECK(s.count==2); CHECK(s.comp[0]==s.comp[2]); CHECK(s.comp[3]!=s.comp[0]);',
  reroot: 'CHECK((distance_sums({0,0,1})==vector<long long>{3,2,3})); CHECK((distance_sums({0,0,0,0})==vector<long long>{3,5,5,5}));',
  hashing: 'Hasher h("abracadabra", 131542391); CHECK(h.get(0,4)==h.get(7,11)); CHECK(h.get(0,4)!=h.get(1,5));',
  flow: 'Dinic d(4); d.add(0,1,3); d.add(0,2,2); d.add(1,2,5); d.add(1,3,2); d.add(2,3,3); CHECK(d.run(0,3)==5);',
  ntt: 'CHECK((multiply({1,1},{1,1})==vector<long long>{1,2,1})); CHECK((multiply({1,2,3},{4,5})==vector<long long>{4,13,22,15}));',
  lichao: 'mt19937 r(2); LiChao t(100); vector<pair<long long,long long>> ls; CHECK(t.query(5)==LLONG_MAX); for(int q=0;q<60;q++){long long m=(int)(r()%21)-10,b=(int)(r()%1001)-500; t.add(m,b); ls.push_back({m,b}); int x=r()%100; long long best=LLONG_MAX; for(auto& l:ls) best=min(best,l.first*x+l.second); CHECK(t.query(x)==best);}',
  suffix: 'CHECK((suffix_array("banana")==vector<int>{5,3,1,0,4,2})); CHECK((suffix_array("a")==vector<int>{0}));',
  hld: 'vector<int> p={0,0,0,1,1,2,3,6}; HLD h(p); for(int a=0;a<8;a++) for(int b=0;b<8;b++){ set<int> want; int x=a,y=b; while(x!=y){ if(h.depth[x]<h.depth[y]) swap(x,y); want.insert(h.pos[x]); x=p[x]; } want.insert(h.pos[x]); set<int> got; for(auto [l,rr]:h.path(a,b)) for(int i=l;i<=rr;i++) got.insert(i); CHECK(got==want); }',
};

const missing = LESSONS.filter((l) => !TESTS[l.id]).map((l) => l.id);
if (missing.length) throw new Error(`No test for: ${missing.join(', ')}`);

const source = [
  '#include <bits/stdc++.h>',
  'using namespace std;',
  'int failures = 0;',
  '#define CHECK(x) do { if (!(x)) { printf("FAIL %s: %s\\n", lesson, #x); failures++; } } while (0)',
  ...LESSONS.map((l) => `namespace L_${l.id} {\n${l.code}\nvoid test() { const char* lesson = "${l.id}"; ${TESTS[l.id]} }\n}`),
  `int main() {\n${LESSONS.map((l) => `  L_${l.id}::test();`).join('\n')}\n  printf("${LESSONS.length} snippets, %d failed checks\\n", failures);\n  return failures != 0;\n}`,
].join('\n');

const dir = mkdtempSync(path.join(tmpdir(), 'll-snippets-'));
try {
  writeFileSync(path.join(dir, 'snippets.cpp'), source);
  execFileSync('g++', ['-std=c++20', '-O1', '-Wall', '-o', path.join(dir, 'snippets.exe'), path.join(dir, 'snippets.cpp')], { stdio: 'inherit' });
  execFileSync(path.join(dir, 'snippets.exe'), { stdio: 'inherit' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
