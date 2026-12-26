import { loadCatalog, loadUser, pollSubmissions, state, subscribe, toggleSaved } from './state.js';
import { filterProblems, sortProblems } from './lib.js';
import { $, $$, html, mount, nf, solveHref, toast } from './ui.js';
import * as climb from './views/climb.js';
import * as ladders from './views/ladders.js';
import * as problems from './views/problems.js';
import * as solve from './views/solve.js';
import * as you from './views/you.js';

const ROUTES = {
  '': { nav: 'climb', render: climb.render },
  ladders: { nav: 'ladders', render: ladders.renderList },
  ladder: { nav: 'ladders', render: ladders.renderDetail },
  problems: { nav: 'problems', render: problems.render, update: problems.update },
  solve: { nav: '', render: solve.render, update: solve.update },
  you: { nav: 'you', render: you.render },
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
    : html`${state.handle || 'Add handle'}`);
}

function navigate() {
  const { route, args, query } = parse();
  solve.leave();
  climb.reset();
  delete view.dataset.sig;
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === route.nav));
  view.classList.remove('enter');
  void view.offsetWidth; // restart the entry animation
  view.classList.add('enter');
  // Drop it afterwards so a background refresh does not replay the entrance.
  clearTimeout(entering);
  entering = setTimeout(() => view.classList.remove('enter'), 1600);
  route.render(view, args, query);
  window.scrollTo(0, 0);
}

// Data arriving in the background refreshes the current screen in place.
let lastError = '';
function refresh(kind) {
  chrome();
  if (kind !== 'data') return;
  if (state.error && state.error !== lastError) toast(state.error, 'bad');
  lastError = state.error;
  const { route, args, query } = parse();
  (route.update || route.render)(view, args, query);
}

/* ---------- Search ---------- */
const palette = $('#palette');
const search = $('#palette-input');
let hits = [];
let cursor = 0;

function paintPalette() {
  const q = search.value.trim();
  hits = q ? sortProblems(filterProblems(state.problems, { q }, {}), 'popular').slice(0, 8) : [];
  cursor = Math.min(cursor, Math.max(0, hits.length - 1));
  mount($('#palette-results'), q && !hits.length
    ? html`<p class="quiet">No match</p>`
    : hits.map((p, i) => html`<a href="${solveHref(p)}" class="${i === cursor ? 'active' : ''}"><span>${p.contestId}${p.index} ${p.name}</span><b>${p.rating || '?'}</b></a>`));
}

function openPalette() {
  search.value = '';
  cursor = 0;
  paintPalette();
  palette.showModal();
}

search.addEventListener('input', () => { cursor = 0; paintPalette(); });
search.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(1, hits.length);
    paintPalette();
  } else if (e.key === 'Enter' && hits[cursor]) {
    // Otherwise Enter can also activate whatever regains focus when the dialog closes.
    e.preventDefault();
    palette.close();
    location.hash = solveHref(hits[cursor]);
  }
});
palette.addEventListener('click', (e) => { if (e.target === palette || e.target.closest('a')) palette.close(); });
$('#open-palette').addEventListener('click', openPalette);

document.addEventListener('keydown', (e) => {
  const typing = e.target.matches('input, textarea, select');
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
    e.preventDefault();
    if (!palette.open) openPalette();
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
chrome();
navigate();
// The profile goes first in the rate-limited queue; the catalog already has a local copy to show.
loadCatalog(false, loadUser());
