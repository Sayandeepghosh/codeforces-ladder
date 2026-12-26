import { loadCatalog, loadUser, state, subscribe, toggleSaved } from './state.js';
import { filterProblems, rankOf, sortProblems } from './lib.js';
import { $, $$, html, mount, ratingBadge, solveHref, toast } from './ui.js';
import * as dashboard from './views/dashboard.js';
import * as ladders from './views/ladders.js';
import * as problems from './views/problems.js';
import * as solve from './views/solve.js';
import * as setup from './views/setup.js';

const ROUTES = {
  '': { nav: 'home', render: dashboard.render },
  ladders: { nav: 'ladders', render: ladders.renderList },
  ladder: { nav: 'ladders', render: ladders.renderDetail },
  problems: { nav: 'problems', render: problems.render, update: problems.update },
  solve: { nav: 'problems', render: solve.render, update: solve.update },
  setup: { nav: 'setup', render: setup.render, update: () => {} },
};

const view = $('#view');

function parse() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, ...args] = path.split('/');
  return { route: ROUTES[name] || ROUTES[''], args, query: new URLSearchParams(query) };
}

function chrome() {
  $('#loading').hidden = !state.busy;
  const rank = rankOf(state.user?.rating);
  mount($('#me'), state.user
    ? html`<span style="color:${rank.color}">${state.user.handle}</span> ${ratingBadge(state.user.rating)}`
    : html`<span>Set handle</span>`);
}

function navigate() {
  const { route, args, query } = parse();
  solve.leave();
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === route.nav));
  view.classList.remove('enter');
  void view.offsetWidth; // restart the entry animation
  view.classList.add('enter');
  route.render(view, args, query);
  window.scrollTo(0, 0);
}

// Data arriving in the background refreshes the current screen in place.
let lastError = '';
function refresh() {
  chrome();
  if (state.error && state.error !== lastError) toast(state.error, 'bad');
  lastError = state.error;
  const { route, args, query } = parse();
  // Do not rebuild a form while someone is typing into it.
  if (!route.update && view.contains(document.activeElement) && document.activeElement.matches('input, textarea')) return;
  (route.update || route.render)(view, args, query);
}

/* ---------- Command palette ---------- */
const palette = $('#palette');
const search = $('#palette-input');
let hits = [];
let cursor = 0;

function paintPalette() {
  const q = search.value.trim();
  hits = q ? sortProblems(filterProblems(state.problems, { q }, {}), 'popular').slice(0, 8) : [];
  cursor = Math.min(cursor, Math.max(0, hits.length - 1));
  mount($('#palette-results'), q && !hits.length
    ? html`<div class="empty">No match</div>`
    : hits.map((p, i) => html`<a href="${solveHref(p)}" class="${i === cursor ? 'active' : ''}"><span>${p.contestId}${p.index} · ${p.name}</span>${ratingBadge(p.rating)}</a>`));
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

/* ---------- Global actions ---------- */
document.addEventListener('click', (e) => {
  const star = e.target.closest('[data-save]');
  if (star) {
    const on = toggleSaved(star.dataset.save);
    star.textContent = on ? '★' : '☆';
    star.classList.toggle('on', on);
    star.setAttribute('aria-pressed', on);
  }
  const lucky = e.target.closest('[data-surprise]');
  if (lucky) dashboard.surprise(Number(lucky.dataset.surprise));
});

$('#refresh').addEventListener('click', () => {
  toast('Syncing with Codeforces…');
  loadUser(true);
  loadCatalog(true);
});

// Cards light up under the pointer.
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('.card');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - box.left}px`);
  card.style.setProperty('--my', `${e.clientY - box.top}px`);
}, { passive: true });

window.addEventListener('hashchange', navigate);
window.addEventListener('ll-bridge-ready', () => { if (location.hash.startsWith('#/setup')) setup.render(view); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && state.handle && !state.busy) loadUser(); });

subscribe(refresh);
chrome();
navigate();
loadUser();
loadCatalog();
