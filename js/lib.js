// Pure logic: no DOM, no network. Covered by tests/lib.test.mjs.

export const RANKS = [
  { min: -Infinity, name: 'Newbie' },
  { min: 1200, name: 'Pupil' },
  { min: 1400, name: 'Specialist' },
  { min: 1600, name: 'Expert' },
  { min: 1900, name: 'Candidate Master' },
  { min: 2100, name: 'Master' },
  { min: 2300, name: 'International Master' },
  { min: 2400, name: 'Grandmaster' },
  { min: 2600, name: 'International Grandmaster' },
  { min: 3000, name: 'Legendary Grandmaster' },
];

export function rankOf(rating) {
  if (!rating) return { name: 'Unrated' };
  return RANKS.findLast((r) => rating >= r.min);
}

export const keyOf = (contestId, index) => `${contestId}/${index}`;

/** API response -> compact rows that fit comfortably in localStorage. */
export function compactProblems({ problems, problemStatistics }) {
  const solved = new Map(problemStatistics.map((s) => [keyOf(s.contestId, s.index), s.solvedCount]));
  const tags = [];
  const tagId = (t) => {
    const i = tags.indexOf(t);
    return i >= 0 ? i : tags.push(t) - 1;
  };
  const rows = problems
    .filter((p) => p.contestId && p.index)
    .map((p) => [p.contestId, p.index, p.name, p.rating || 0, p.tags.map(tagId), solved.get(keyOf(p.contestId, p.index)) || 0]);
  return { tags, rows };
}

export function expandProblems({ tags, rows }) {
  return rows.map(([contestId, index, name, rating, tagIds, solvedCount]) => ({
    key: keyOf(contestId, index),
    contestId,
    index,
    name,
    rating,
    tags: tagIds.map((i) => tags[i]),
    solvedCount,
  }));
}

export const SORTS = {
  easiest: 'Easiest first',
  hardest: 'Hardest first',
  popular: 'Most solved',
  rare: 'Least solved',
  newest: 'Newest',
  oldest: 'Oldest',
};

const byId = (a, b) => a.contestId - b.contestId || a.index.localeCompare(b.index, 'en', { numeric: true });

export function sortProblems(list, sort) {
  const out = [...list];
  // Unrated problems always go last when sorting by difficulty.
  const unratedLast = (a, b) => (a.rating ? 0 : 1) - (b.rating ? 0 : 1);
  const compare = {
    easiest: (a, b) => unratedLast(a, b) || a.rating - b.rating || b.solvedCount - a.solvedCount,
    hardest: (a, b) => unratedLast(a, b) || b.rating - a.rating || a.solvedCount - b.solvedCount,
    popular: (a, b) => b.solvedCount - a.solvedCount || byId(a, b),
    rare: (a, b) => a.solvedCount - b.solvedCount || byId(a, b),
    newest: (a, b) => byId(b, a),
    oldest: byId,
  }[sort];
  return compare ? out.sort(compare) : out;
}

/**
 * @param filters {q, min, max, tags: string[], tagMode: 'all'|'any', status: 'all'|'todo'|'solved'|'attempted'|'saved'}
 * @param ctx {statusOf(key), isSaved(key)}
 */
export function filterProblems(list, filters, ctx) {
  const { q = '', min = 0, max = 0, tags = [], tagMode = 'all', status = 'all' } = filters;
  const needle = q.trim().toLowerCase();
  const idNeedle = needle.replace(/[\s/-]/g, '');
  return list.filter((p) => {
    if (needle && !p.name.toLowerCase().includes(needle) && !`${p.contestId}${p.index}`.toLowerCase().startsWith(idNeedle)) return false;
    if ((min || max) && !p.rating) return false;
    if (min && p.rating < min) return false;
    if (max && p.rating > max) return false;
    if (tags.length) {
      const has = (t) => p.tags.includes(t);
      if (tagMode === 'any' ? !tags.some(has) : !tags.every(has)) return false;
    }
    if (status === 'saved') return ctx.isSaved(p.key);
    if (status === 'todo') return ctx.statusOf(p.key) !== 'solved';
    if (status !== 'all') return ctx.statusOf(p.key) === status;
    return true;
  });
}

export function compactContests(all) {
  return {
    list: all.filter((c) => c.phase === 'FINISHED').map((c) => [c.id, c.name]),
    upcoming: all.filter((c) => c.phase === 'BEFORE').map((c) => ({ id: c.id, name: c.name, start: c.startTimeSeconds, duration: c.durationSeconds })),
  };
}

const LADDER_SIZE = 100;
const top = (list, n = LADDER_SIZE) => sortProblems(list, 'popular').slice(0, n);

/** A2OJ-style ladders generated from the live problemset. */
export function buildLadders(problems, contests) {
  const pool = problems.filter((p) => !p.tags.includes('*special'));
  const ladders = [];
  const add = (id, group, title, subtitle, level, list) => {
    if (list.length >= 10) ladders.push({ id, group, title, subtitle, level, keys: list.map((p) => p.key) });
  };

  for (let r = 800; r <= 2600; r += 100) {
    add(`r${r}`, 'rating', `${r}`, rankOf(r).name, r, top(pool.filter((p) => p.rating === r)));
  }
  add('r2700', 'rating', '2700+', 'Legend tier', 2700, top(pool.filter((p) => p.rating >= 2700)));

  const divisionOf = new Map();
  for (const [id, name] of contests) {
    const d1 = /Div\.\s*1/i.test(name);
    const d2 = /Div\.\s*2/i.test(name);
    if (d1 !== d2) divisionOf.set(id, d1 ? 1 : 2);
  }
  const divLevels = { 2: { A: 800, B: 1100, C: 1400, D: 1800, E: 2200 }, 1: { A: 1700, B: 2100, C: 2500 } };
  for (const div of [2, 1]) {
    for (const [letter, level] of Object.entries(divLevels[div])) {
      const re = new RegExp(`^${letter}\\d?$`);
      add(`d${div}${letter}`, 'division', `Div. ${div} ${letter}`, `Problem ${letter} of Div. ${div} rounds`, level,
        top(pool.filter((p) => divisionOf.get(p.contestId) === div && re.test(p.index))));
    }
  }

  const topics = ['implementation', 'math', 'greedy', 'brute force', 'constructive algorithms', 'sortings', 'binary search', 'dp',
    'two pointers', 'strings', 'number theory', 'combinatorics', 'bitmasks', 'data structures', 'dfs and similar', 'graphs',
    'trees', 'dsu', 'shortest paths', 'geometry', 'games', 'interactive'];
  for (const tag of topics) {
    // A gentle climb: the six most solved problems at each rating step.
    const list = [];
    for (let r = 800; r <= 2400 && list.length < LADDER_SIZE; r += 100) {
      list.push(...top(pool.filter((p) => p.rating === r && p.tags.includes(tag)), 6));
    }
    add(`t-${tag.replaceAll(' ', '-')}`, 'topic', tag, 'Easy to hard', 800, list);
  }
  return ladders;
}

export function compactSubmissions(submissions) {
  return submissions
    .filter((s) => s.problem.contestId)
    .map((s) => ({
      id: s.id,
      t: s.creationTimeSeconds,
      v: s.verdict || 'TESTING',
      lang: s.programmingLanguage,
      contestId: s.problem.contestId,
      index: s.problem.index,
      name: s.problem.name,
      rating: s.problem.rating || 0,
      tags: s.problem.tags || [],
      passed: s.passedTestCount,
      ms: s.timeConsumedMillis,
    }));
}

export function progressOf(submissions, problems) {
  const byKey = new Set(problems.map((p) => p.key));
  const byName = new Map();
  for (const p of problems) {
    if (!byName.has(p.name)) byName.set(p.name, []);
    byName.get(p.name).push(p);
  }
  // Parallel Div. 1 / Div. 2 rounds share problems, but the problemset lists only one copy.
  const resolve = (s) => {
    const key = keyOf(s.contestId, s.index);
    if (byKey.has(key)) return key;
    const twin = byName.get(s.name)?.find((p) => Math.abs(p.contestId - s.contestId) <= 1);
    return twin ? twin.key : key;
  };
  const solved = new Set();
  const attempted = new Set();
  for (const s of submissions) (s.v === 'OK' ? solved : attempted).add(resolve(s));
  for (const key of solved) attempted.delete(key);
  return { solved, attempted };
}

/** Local calendar day, e.g. 2026-03-09. */
export function dayKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function statsOf(submissions, now = new Date()) {
  const first = new Map(); // problem -> its earliest accepted submission
  const activity = new Map(); // day -> accepted submissions
  for (const s of submissions) {
    if (s.v !== 'OK') continue;
    const day = dayKey(new Date(s.t * 1000));
    activity.set(day, (activity.get(day) || 0) + 1);
    const key = keyOf(s.contestId, s.index);
    if (!first.has(key) || s.t < first.get(key).t) first.set(key, s);
  }
  const ratings = new Map();
  const tags = new Map();
  for (const s of first.values()) {
    if (s.rating) ratings.set(s.rating, (ratings.get(s.rating) || 0) + 1);
    for (const t of s.tags) tags.set(t, (tags.get(t) || 0) + 1);
  }

  const step = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  // The streak stays alive if today has no solve yet but yesterday did.
  let cursor = activity.has(dayKey(now)) ? now : step(now, -1);
  let streak = 0;
  while (activity.has(dayKey(cursor))) {
    streak++;
    cursor = step(cursor, -1);
  }

  return {
    solvedCount: first.size,
    activity,
    streak,
    ratings: [...ratings].sort((a, b) => a[0] - b[0]),
    tags: [...tags].sort((a, b) => b[1] - a[1]),
  };
}

/** The rating to practise at: a step above the current one, clamped to what exists. */
export function targetRating(userRating) {
  if (!userRating) return 800;
  return Math.min(3400, Math.max(800, Math.round(userRating / 100) * 100 + 100));
}

/** Unsolved, well-tested problem at this level, or the closest level that has one. */
function pickAt(problems, level, exclude, rng, tag) {
  for (const rating of [level, level + 100, level - 100, level + 200, level - 200]) {
    const open = problems.filter((p) => p.rating === rating && !p.tags.includes('*special') && !exclude.has(p.key));
    const tagged = tag ? open.filter((p) => p.tags.includes(tag)) : [];
    const pool = top(tagged.length ? tagged : open, 60);
    if (pool.length) return pickRandom(pool, rng);
  }
  return null;
}

export const CORE_TOPICS = ['implementation', 'math', 'greedy', 'dp', 'graphs', 'data structures', 'strings', 'binary search'];

/** How your topic mix compares with the problemset: ratio 1 is typical, below 1 means under-practised. */
export function topicProfile(solved, pool) {
  const count = (list, tag) => list.reduce((n, p) => n + (p.tags.includes(tag) ? 1 : 0), 0);
  return CORE_TOPICS.map((tag) => {
    const mine = count(solved, tag);
    const expected = pool.length ? (count(pool, tag) / pool.length) * solved.length : 0;
    const ratio = expected ? mine / expected : 1;
    return { tag, solved: mine, expected: Math.round(expected), ratio, strength: solved.length ? Math.min(1, ratio / 2) : 0 };
  });
}

/** The two most neglected topics. Needs enough history to mean anything. */
export function weakSpots(profile, solvedTotal) {
  if (solvedTotal < 15) return [];
  return profile.filter((t) => t.ratio < 0.8).sort((a, b) => a.ratio - b.ratio).slice(0, 2).map((t) => t.tag);
}

export function pickRandom(list, rng = Math.random) {
  return list.length ? list[Math.floor(rng() * list.length)] : null;
}

export const GOALS = [
  [1200, 'Pupil'], [1400, 'Specialist'], [1600, 'Expert'], [1900, 'Candidate Master'], [2100, 'Master'],
  [2300, 'International Master'], [2400, 'Grandmaster'], [2600, 'International Grandmaster'], [3000, 'Legendary Grandmaster'],
];

/** Ranks still ahead. Past the last rank the goal is simply the top of the problemset. */
export function goalsFor(rating = 0) {
  const ahead = GOALS.filter(([r]) => r > rating);
  return ahead.length ? ahead : [[4000, 'the top']];
}

const clampLevel = (r) => Math.min(3500, Math.max(800, r));
const PER_LEVEL = 5;

/** A personal ladder: a few problems per rating step, from where you are to just past the goal. */
export function buildPlan(problems, solved, rating, goal, rng = Math.random, skipped = [], focus = []) {
  const from = clampLevel(Math.floor((rating || 0) / 100) * 100);
  const to = Math.max(from, clampLevel(goal + 200));
  const exclude = new Set([...solved, ...skipped]);
  const keys = [];
  for (let level = from; level <= to; level += 100) {
    for (let i = 0; i < PER_LEVEL; i++) {
      // Two rungs in every five drill a weak topic.
      const drill = i === 1 ? focus[0] : i === 3 ? focus.at(-1) : undefined;
      const p = pickAt(problems, level, exclude, rng, drill);
      if (!p) break;
      exclude.add(p.key);
      keys.push(p.key);
    }
  }
  return { goal, keys, skipped, focus };
}

/** Replaces one rung with another problem, `delta` rating points easier or harder. */
export function swapRung(plan, index, current, problems, solved, delta, rng = Math.random) {
  const exclude = new Set([...solved, ...plan.keys, ...plan.skipped]);
  const next = pickAt(problems, clampLevel(current.rating + delta), exclude, rng);
  if (!next) return plan;
  const keys = [...plan.keys];
  keys[index] = next.key;
  return { ...plan, keys, skipped: [...plan.skipped, current.key].slice(-200) };
}

export const VERDICTS = {
  OK: 'Accepted', WRONG_ANSWER: 'Wrong answer', TIME_LIMIT_EXCEEDED: 'Time limit', MEMORY_LIMIT_EXCEEDED: 'Memory limit',
  RUNTIME_ERROR: 'Runtime error', COMPILATION_ERROR: 'Compile error', TESTING: 'Testing', CHALLENGED: 'Hacked',
  IDLENESS_LIMIT_EXCEEDED: 'Idleness limit', PARTIAL: 'Partial', SKIPPED: 'Skipped',
};
