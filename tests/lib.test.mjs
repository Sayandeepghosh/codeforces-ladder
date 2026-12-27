import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLadders, buildPlan, compactProblems, compactSubmissions, expandProblems, filterProblems,
  goalsFor, progressOf, rankOf, sortProblems, statsOf, swapRung, targetRating, topicProfile, weakSpots,
} from '../js/lib.js';
import { LESSONS } from '../js/lessons/index.js';
import { VIZ } from '../js/viz.js';

const problem = (contestId, index, rating, solvedCount, tags = [], name = `P${contestId}${index}`) =>
  ({ key: `${contestId}/${index}`, contestId, index, name, rating, solvedCount, tags });

const list = [problem(1, 'A', 800, 50, ['math']), problem(2, 'B', 1500, 10, ['dp', 'math']), problem(3, 'C', 0, 99), problem(4, 'A', 1200, 70, ['dp'])];
const ids = (l) => l.map((p) => p.contestId);
const ctx = { statusOf: (k) => (k === '1/A' ? 'solved' : k === '2/B' ? 'attempted' : 'todo'), isSaved: (k) => k === '4/A' };

// Ten problems at every rating from 800 to 3500.
const catalog = [];
for (let r = 800; r <= 3500; r += 100) for (let i = 0; i < 10; i++) catalog.push(problem(r * 10 + i, 'A', r, 100 - i));
const byKey = new Map(catalog.map((p) => [p.key, p]));
const ratings = (plan) => plan.keys.map((k) => byKey.get(k).rating);

test('compact and expand round-trip', () => {
  const packed = compactProblems({
    problems: [{ contestId: 5, index: 'A', name: 'x', rating: 900, tags: ['dp', 'math'] }, { index: 'Z', name: 'no contest', tags: [] }],
    problemStatistics: [{ contestId: 5, index: 'A', solvedCount: 7 }],
  });
  assert.deepEqual(expandProblems(packed), [problem(5, 'A', 900, 7, ['dp', 'math'], 'x')]);
});

test('difficulty sorts keep unrated problems last', () => {
  assert.deepEqual(ids(sortProblems(list, 'easiest')), [1, 4, 2, 3]);
  assert.deepEqual(ids(sortProblems(list, 'hardest')), [2, 4, 1, 3]);
  assert.deepEqual(ids(sortProblems(list, 'popular')), [3, 4, 1, 2]);
  assert.deepEqual(ids(sortProblems(list, 'newest')), [4, 3, 2, 1]);
  assert.deepEqual(ids(list), [1, 2, 3, 4], 'input is not mutated');
});

test('filters by rating, topic, status and search', () => {
  const run = (f) => ids(filterProblems(list, f, ctx));
  assert.deepEqual(run({ min: 1000, max: 1600 }), [2, 4]);
  assert.deepEqual(run({ tags: ['dp', 'math'] }), [2]);
  assert.deepEqual(run({ tags: ['dp', 'math'], tagMode: 'any' }), [1, 2, 4]);
  assert.deepEqual(run({ status: 'todo' }), [2, 3, 4]);
  assert.deepEqual(run({ status: 'attempted' }), [2]);
  assert.deepEqual(run({ status: 'saved' }), [4]);
  assert.deepEqual(run({ q: '2b' }), [2]);
  assert.deepEqual(run({ q: 'p3c' }), [3]);
});

test('ladders are built by rating and division', () => {
  const problems = Array.from({ length: 120 }, (_, i) => problem(1000 + i, 'A', 800, i));
  const contests = problems.map((p, i) => [p.contestId, i < 60 ? 'Round (Div. 2)' : 'Round (Div. 1 + Div. 2)']);
  const ladders = buildLadders(problems, contests);
  const rating = ladders.find((l) => l.id === 'r800');
  assert.equal(rating.keys.length, 100);
  assert.equal(rating.keys[0], '1119/A');
  assert.equal(ladders.find((l) => l.id === 'd2A').keys.length, 60);
  assert.equal(ladders.find((l) => l.id === 'r900'), undefined);
});

test('progress resolves shared Div. 1 / Div. 2 problems', () => {
  const problems = [problem(100, 'A', 1500, 1, [], 'Shared'), problem(200, 'B', 900, 1)];
  const sub = (contestId, index, name, v) => ({ contestId, index, name, v });
  const { solved, attempted } = progressOf([sub(101, 'C', 'Shared', 'OK'), sub(200, 'B', 'P200B', 'WRONG_ANSWER')], problems);
  assert.deepEqual([...solved], ['100/A']);
  assert.deepEqual([...attempted], ['200/B']);
});

test('stats count each problem once and compute the streak', () => {
  const at = (day, hour = 12) => new Date(2026, 2, day, hour).getTime() / 1000;
  const raw = (id, t, verdict, index = 'A') => ({ id, creationTimeSeconds: t, verdict, problem: { contestId: 1, index, name: 'n', rating: 800, tags: ['dp'] } });
  const subs = compactSubmissions([raw(4, at(10), 'OK', 'B'), raw(3, at(9), 'OK'), raw(2, at(8), 'OK'), raw(1, at(7), 'WRONG_ANSWER')]);
  const stats = statsOf(subs, new Date(2026, 2, 11, 9));
  assert.equal(stats.solvedCount, 2);
  assert.equal(stats.streak, 3);
  assert.deepEqual(stats.ratings, [[800, 2]]);
  assert.deepEqual(stats.tags, [['dp', 2]]);
  assert.equal(statsOf(subs, new Date(2026, 2, 13)).streak, 0);
});

test('ranks, targets and goals', () => {
  assert.equal(rankOf(1199).name, 'Newbie');
  assert.equal(rankOf(1900).name, 'Candidate Master');
  assert.equal(rankOf(0).name, 'Unrated');
  assert.equal(targetRating(1437), 1500);
  assert.equal(goalsFor(0)[0][0], 1200);
  assert.equal(goalsFor(1400)[0][0], 1600);
  assert.deepEqual(goalsFor(3400), [[4000, 'the top']]);
});

test('a personal ladder climbs from your rating to past the goal, skipping solved problems', () => {
  const solved = new Set(catalog.filter((p) => p.rating === 1200).slice(0, 3).map((p) => p.key));
  const plan = buildPlan(catalog, solved, 1234, 1400);
  assert.equal(plan.keys.length, 25);
  assert.deepEqual([...new Set(ratings(plan))], [1200, 1300, 1400, 1500, 1600]);
  assert.equal(new Set(plan.keys).size, 25);
  assert.ok(plan.keys.every((k) => !solved.has(k)));
  assert.equal(ratings(buildPlan(catalog, new Set(), 0, 1200))[0], 800);
  assert.equal(ratings(buildPlan(catalog, new Set(), 3600, 4000)).at(-1), 3500);
});

test('a sparse ladder uses nearby ratings without recycling excluded problems', () => {
  const pool = [
    problem(1, 'A', 800, 80), problem(2, 'A', 800, 70),
    problem(3, 'A', 800, 60, ['*special']), problem(4, 'A', 900, 50),
  ];
  const plan = buildPlan(pool, new Set(['1/A']), 800, 1000, () => 0, ['2/A'], ['dp']);
  assert.deepEqual(plan.keys, ['4/A']);
});

test('a swap with no eligible replacement preserves the current rung and history', () => {
  const pool = [problem(1, 'A', 800, 50), problem(2, 'A', 900, 40), problem(3, 'A', 900, 30)];
  const plan = { goal: 1000, keys: ['1/A'], skipped: ['2/A'], focus: [] };
  const before = structuredClone(plan);
  const result = swapRung(plan, 0, pool[0], pool, new Set(['3/A']), 100, () => 0);
  assert.deepEqual(result, before);
  assert.deepEqual(plan, before);
});

test('swapping a rung goes easier or harder and never repeats', () => {
  const plan = buildPlan(catalog, new Set(), 1200, 1400);
  const current = byKey.get(plan.keys[0]);
  const easier = swapRung(plan, 0, current, catalog, new Set(), -100);
  assert.equal(byKey.get(easier.keys[0]).rating, 1100);
  assert.deepEqual(easier.skipped, [current.key]);
  const same = swapRung(plan, 0, current, catalog, new Set(), 0);
  assert.ok(!plan.keys.includes(same.keys[0]));
  assert.deepEqual(same.keys.slice(1), plan.keys.slice(1));
});

test('weak topics are found from history and drilled on the ladder', () => {
  const tagged = catalog.map((p, i) => ({ ...p, tags: [i % 2 ? 'dp' : 'math'] }));
  const solved = tagged.filter((p) => p.tags[0] === 'math').slice(0, 20);
  const profile = topicProfile(solved, tagged);
  assert.equal(profile.find((t) => t.tag === 'dp').ratio, 0);
  assert.deepEqual(weakSpots(profile, solved.length), ['dp']);
  assert.deepEqual(weakSpots(profile, 5), []);
  const plan = buildPlan(tagged, new Set(), 1200, 1400, Math.random, [], ['dp']);
  const tags = plan.keys.slice(0, 5).map((k) => tagged.find((p) => p.key === k).tags[0]);
  assert.equal(tags[1], 'dp');
  assert.equal(tags[3], 'dp');
});

test('every lesson is complete and every animation runs', () => {
  const ids = new Set();
  for (const l of LESSONS) {
    assert.ok(!ids.has(l.id), `duplicate ${l.id}`);
    ids.add(l.id);
    assert.ok(l.title && l.hook && l.text.length && l.code && l.cost && l.trap, l.id);
    assert.equal(l.practice.length, 3, l.id);
    for (const [q, choices, correct, why] of l.quiz) assert.ok(q && why && choices.length === 3 && correct >= 0 && correct < 3, l.id);
    if (l.viz) assert.ok(VIZ[l.viz], `missing animation ${l.viz}`);
  }
  for (const [name, make] of Object.entries(VIZ)) {
    for (let seed = 1; seed <= 200; seed++) {
      let s = seed;
      const frames = make(() => ((s = (s * 48271) % 2147483647) / 2147483647));
      assert.ok(frames.length > 1 && frames.length < 120, `${name} seed ${seed}: ${frames.length} frames`);
      for (const f of frames) {
        assert.ok(f.note && !/undefined|NaN/.test(JSON.stringify(f)), `${name} seed ${seed}: ${JSON.stringify(f).slice(0, 200)}`);
        assert.ok(f.rows || f.graph, name);
      }
    }
  }
});
