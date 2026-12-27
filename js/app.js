import { loadCatalog, loadUser, pollSubmissions, setHandle, state, subscribe, toggleSaved } from './state.js';
import { CORE_TOPICS, filterProblems, sortProblems } from './lib.js';
import { $, $$, html, mount, nf, solveHref, toast } from './ui.js';
import { initKeys, setKeys } from './keys.js';
import { surge } from './circuit.js';
import * as climb from './views/climb.js';
import * as ladders from './views/ladders.js';
import * as problems from './views/problems.js';
import * as solve from './views/solve.js';
import * as you from './views/you.js';
import * as learn from './views/learn.js';

const ROUTES = {
  '': { nav: 'climb', render: climb.render },
  ladders: { nav: 'ladders', render: ladders.renderList },
  ladder: { nav: 'ladders', render: ladders.renderDetail },
  problems: { nav: 'problems', render: problems.render, update: problems.update },
  solve: { nav: '', render: solve.render, update: solve.update },
  you: { nav: 'you', render: you.render },
  learn: {
    nav: 'learn',
    render: (el, args) => (args[0] ? learn.renderLesson(el, args) : learn.renderList(el)),
    update: (el, args) => (args[0] ? learn.update(el, args) : learn.renderList(el)),
  },
  setup: { nav: 'you', render: you.render },
};

const view = $('#view');
let entering = 0;

function parse() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, ...args] = path.split('/');
  return { route: ROUTES[name] || ROUTES[''], args, query: new URLSearchParams(query) };
}

function chrome() {
  $('#loading').hidden = !state.busy;
  mount($('#me'), state.user
    ? html`${state.user.handle}<b>${state.user.rating ? nf.format(state.user.rating) : ''}</b>`
    : html`${state.handle || 'no operator'}`);
}

function navigate() {
  const { route, args, query } = parse();
  solve.leave();
  learn.leave();
  climb.reset();
  setKeys([]);
  delete view.dataset.sig;
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === route.nav));
  view.classList.remove('enter');
  void view.offsetWidth; // restart the entry animation
  view.classList.add('enter');
  clearTimeout(entering);
  entering = setTimeout(() => view.classList.remove('enter'), 1600);
  window.scrollTo(0, 0);
  route.render(view, args, query);
  surge(8);
}

// Data arriving in the background refreshes the current screen in place, keeping the focused item.
let lastError = '';
function refresh(kind) {
  chrome();
  if (kind !== 'data') return;
  if (state.error && state.error !== lastError) toast(state.error, 'bad');
  lastError = state.error;
  const { route, args, query } = parse();
  const focused = view.contains(document.activeElement) ? document.activeElement.dataset?.key : null;
  (route.update || route.render)(view, args, query);
  if (focused) $$('[data-item]', view).find((item) => item.dataset.key === focused)?.focus({ preventScroll: true });
}

/* ---------- Command line ---------- */
const palette = $('#palette');
const input = $('#palette-input');
let hits = [];
let cursor = 0;

const go = (hash) => () => { location.hash = hash; };

async function changeHandle(name) {
  try {
    await setHandle(name);
    toast(name ? `Connected to ${state.handle}` : 'Signed out');
    location.hash = '#/';
  } catch (error) {
    toast(error.message, 'bad');
  }
}

/** Rows offered for what has been typed. `fill` completes the input instead of running. */
function suggestions(text) {
  const q = text.trim().toLowerCase();
  const [verb, ...rest] = q.split(/\s+/);
  const arg = rest.join(' ');
  const commands = [
    { name: 'climb', hint: 'your next target', run: go('#/') },
    { name: 'ladders', hint: 'fixed problem sets', run: go('#/ladders') },
    { name: 'problems', hint: 'search everything', run: go('#/problems') },
    { name: 'you', hint: 'stats and settings', run: go('#/you') },
    { name: 'learn', hint: 'tutorials', run: go('#/learn') },
    { name: 'goal', hint: 'goal 1600', fill: 'goal ' },
    { name: 'tag', hint: 'filter by topic', fill: 'tag ' },
    { name: 'rating', hint: 'rating 1200 1500', fill: 'rating ' },
    { name: 'handle', hint: 'handle your_name', fill: 'handle ' },
    { name: 'sync', hint: 'fetch from Codeforces', run: () => { loadUser(true); loadCatalog(true); toast('Syncing…'); } },
  ];
  const takesArgument = text.trimStart().includes(' ');
  if (takesArgument && verb === 'handle') {
    const name = text.trim().slice(7).trim();
    return [{ name: name ? `handle ${name}` : 'handle', hint: name ? 'connect' : 'leave empty to sign out', run: () => changeHandle(name) }];
  }
  if (takesArgument && verb === 'goal') return [{ name: `goal ${arg}`, hint: 'set your goal rating', run: () => climb.setGoal(Number(arg) || undefined) }];
  if (takesArgument && verb === 'rating') {
    const [min, max = min] = arg.split(/\D+/).filter(Boolean).map(Number);
    return min ? [{ name: `rating ${min}–${max}`, hint: 'show these problems', run: go(`#/problems?min=${min}&max=${max}`) }] : [];
  }
  if (takesArgument && verb === 'tag') {
    const tags = [...new Set([...CORE_TOPICS, ...state.tags])].filter((t) => t.includes(arg));
    return tags.slice(0, 8).map((t) => ({ name: `tag ${t}`, hint: 'filter problems', run: go(`#/problems?tags=${encodeURIComponent(t)}`) }));
  }
  if (!q) return commands;
  const found = sortProblems(filterProblems(state.problems, { q }, {}), 'popular').slice(0, 7)
    .map((p) => ({ name: `${p.contestId}${p.index} ${p.name}`, hint: String(p.rating || '?'), run: go(solveHref(p)) }));
  return [...commands.filter((c) => c.name.startsWith(q)), ...found];
}

function paint() {
  hits = suggestions(input.value);
  cursor = Math.min(cursor, Math.max(0, hits.length - 1));
  mount($('#palette-results'), hits.length
    ? hits.map((h, i) => html`<button type="button" data-hit="${i}" class="${i === cursor ? 'active' : ''}"><span>${h.name}</span><small>${h.hint}</small></button>`)
    : html`<p class="quiet">No match</p>`);
}

function openCommand(text = '') {
  input.value = text;
  cursor = 0;
  paint();
  if (!palette.open) palette.showModal();
  input.focus();
}

function choose(i) {
  const hit = hits[i];
  if (!hit) return;
  if (hit.fill) return openCommand(hit.fill);
  palette.close();
  hit.run();
}

input.addEventListener('input', () => { cursor = 0; paint(); });
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(1, hits.length);
    paint();
  } else if (e.key === 'Tab' && hits[cursor]) {
    e.preventDefault();
    input.value = hits[cursor].fill || hits[cursor].name;
    paint();
  } else if (e.key === 'Enter') {
    // Otherwise Enter can also activate whatever regains focus when the dialog closes.
    e.preventDefault();
    choose(cursor);
  }
});
$('#palette-results').addEventListener('click', (e) => {
  const row = e.target.closest('[data-hit]');
  if (row) choose(Number(row.dataset.hit));
});
for (const dialog of $$('dialog')) dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
addEventListener('ll-command', (e) => openCommand(e.detail));
$('#open-palette').addEventListener('click', () => openCommand());

/* ---------- Keys available everywhere ---------- */
const help = $('#help');
initKeys([
  { key: '1', label: 'climb', hidden: true, run: go('#/') },
  { key: '2', label: 'ladders', hidden: true, run: go('#/ladders') },
  { key: '3', label: 'problems', hidden: true, run: go('#/problems') },
  { key: '4', label: 'you', hidden: true, run: go('#/you') },
  { key: '5', label: 'learn', hidden: true, run: go('#/learn') },
  { key: ':', label: 'command', run: () => openCommand() },
  { key: '?', label: 'all keys', run: () => help.showModal() },
], () => openCommand());

help.addEventListener('keydown', (e) => {
  if (e.key === '?' || e.key === 'Enter') {
    e.preventDefault();
    help.close();
  }
});

document.addEventListener('click', (e) => {
  const star = e.target.closest('[data-save]');
  if (!star) return;
  const on = toggleSaved(star.dataset.save);
  star.textContent = on ? '★' : '☆';
  star.classList.toggle('on', on);
  star.setAttribute('aria-pressed', on);
});

/* ---------- Boot sequence, once per session; any key skips it ---------- */
function boot() {
  const screen = $('#boot');
  let seen = false;
  try {
    seen = sessionStorage.getItem('ll:booted');
    sessionStorage.setItem('ll:booted', '1');
  } catch { /* storage disabled */ }
  if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return screen.remove();
  screen.hidden = false;
  const done = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    removeEventListener('keydown', done, true);
    screen.classList.add('off');
    setTimeout(() => screen.remove(), 300);
  };
  addEventListener('keydown', done, true);
  screen.addEventListener('click', () => done());
  setTimeout(() => screen.isConnected && done(), 1500);
}

window.addEventListener('hashchange', navigate);
window.addEventListener('ll-bridge-ready', () => { if (parse().route.nav === 'you') you.render(view); });

// Coming back from Codeforces: look for a fresh accepted solution right away.
let polled = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !state.handle || state.busy) return;
  if (state.synced && Date.now() - polled > 15000) {
    polled = Date.now();
    pollSubmissions().catch(() => {});
  }
  loadUser();
});

subscribe(refresh);
boot();
chrome();
navigate();
// The profile goes first in the rate-limited queue; the catalog already has a local copy to show.
loadCatalog(false, loadUser());
