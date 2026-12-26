import { api } from './api.js';
import { load, save } from './store.js';
import { buildLadders, compactContests, compactProblems, compactSubmissions, expandProblems, progressOf } from './lib.js';

const HOUR = 3600e3;

export const state = {
  handle: load('handle', ''),
  problems: [],
  byKey: new Map(),
  tags: [],
  contests: [], // [id, name]
  upcoming: [],
  ladders: [],
  user: null,
  ratingHistory: [],
  submissions: [],
  synced: false, // true once this handle's full submission history is in
  progress: { solved: new Set(), attempted: new Set() },
  saved: new Set(load('saved', [])),
  busy: 0,
  error: '',
};

const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);
// 'data' re-renders the screen; 'busy' only updates the loading bar.
const emit = (kind = 'data') => listeners.forEach((fn) => fn(kind));

export const statusOf = (key) => (state.progress.solved.has(key) ? 'solved' : state.progress.attempted.has(key) ? 'attempted' : 'todo');
export const isSaved = (key) => state.saved.has(key);
export const ctx = { statusOf, isSaved };

export function toggleSaved(key) {
  state.saved.has(key) ? state.saved.delete(key) : state.saved.add(key);
  save('saved', [...state.saved]);
  return state.saved.has(key);
}

const recompute = () => { state.progress = progressOf(state.submissions, state.problems); };

function setProblems(data) {
  state.problems = expandProblems(data);
  state.byKey = new Map(state.problems.map((p) => [p.key, p]));
  state.tags = [...data.tags].sort();
  state.ladders = buildLadders(state.problems, state.contests);
  recompute();
}

function setContests(data) {
  state.contests = data.list;
  state.upcoming = data.upcoming;
  if (state.problems.length) state.ladders = buildLadders(state.problems, state.contests);
}

async function track(job) {
  state.busy++;
  emit('busy');
  const before = state.error;
  try {
    await job();
    state.error = '';
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busy--;
    emit(state.error === before ? 'busy' : 'data');
  }
}

/** Show cached data immediately, then refresh whatever is stale. */
async function cached(name, maxAge, fetcher, apply, force, shown = false) {
  const hit = load(name);
  if (hit) {
    if (!shown) {
      apply(hit.data);
      emit();
    }
    if (!force && Date.now() - hit.at < maxAge) return;
  }
  const data = await fetcher();
  save(name, { at: Date.now(), data });
  apply(data);
  emit();
}

/** A copy of the catalog shipped with the site, so a first visit does not wait on the API. */
async function snapshot() {
  try {
    return await (await fetch('data/catalog.json')).json();
  } catch {
    return null; // the live API is the fallback
  }
}

/** Shows what is available at once, then refreshes from the API after `first` has had the queue. */
export function loadCatalog(force = false, first) {
  return track(async () => {
    const contests = load('contests');
    const problems = load('problems');
    const shipped = contests && problems ? null : await snapshot();
    const haveContests = contests?.data ?? shipped?.contests;
    const haveProblems = problems?.data ?? shipped?.problems;
    if (haveContests) setContests(haveContests);
    if (haveProblems) setProblems(haveProblems);
    if (haveContests || haveProblems) emit();
    await first;
    await cached('problems', 6 * HOUR, async () => compactProblems(await api('problemset.problems')), setProblems, force, Boolean(problems));
    await cached('contests', HOUR, async () => compactContests(await api('contest.list')), setContests, force, Boolean(contests));
  });
}

function clearUser() {
  state.user = null;
  state.ratingHistory = [];
  state.submissions = [];
  state.synced = false;
  recompute();
}

export function loadUser(force = false) {
  const handle = state.handle;
  if (!handle) return Promise.resolve();
  const slot = handle.toLowerCase();
  // Ignore responses that arrive after the handle has changed.
  const current = (fn) => (data) => { if (state.handle === handle) fn(data); };
  return track(async () => {
    await cached(`user:${slot}`, 5 * 60e3, async () => (await api('user.info', { handles: handle }))[0],
      current((u) => { state.user = u; }), force);
    await cached(`rating:${slot}`, HOUR, () => api('user.rating', { handle }),
      current((r) => { state.ratingHistory = r; }), force);
    await cached(`subs:${slot}`, 2 * 60e3, async () => compactSubmissions(await api('user.status', { handle })),
      current((s) => { state.submissions = s; state.synced = true; recompute(); }), force);
  });
}

/** Validates the handle against Codeforces before switching to it. Throws if unknown. */
export async function setHandle(handle) {
  if (handle) {
    const [user] = await api('user.info', { handles: handle });
    handle = user.handle;
    save(`user:${handle.toLowerCase()}`, { at: Date.now(), data: user });
  }
  state.handle = handle;
  save('handle', handle);
  clearUser();
  emit();
  loadUser();
}

/** Fetches the latest submissions and merges them in; used while waiting for a verdict. */
export async function pollSubmissions() {
  const handle = state.handle;
  const latest = compactSubmissions(await api('user.status', { handle, from: 1, count: 15 }));
  if (state.handle !== handle) return [];
  const ids = new Set(latest.map((s) => s.id));
  state.submissions = [...latest, ...state.submissions.filter((s) => !ids.has(s.id))];
  // Never cache a partial history as if it were the whole one.
  if (state.synced) save(`subs:${handle.toLowerCase()}`, { at: Date.now(), data: state.submissions });
  recompute();
  emit();
  return latest;
}
