import { SORTS, filterProblems, pickRandom, sortProblems } from '../lib.js';
import { ctx, state } from '../state.js';
import { $, html, mount, nf, options, problemRows, solveHref, toast } from '../ui.js';
import { load, save } from '../store.js';

const PAGE = 50;
const DEFAULTS = { q: '', min: 0, max: 0, tags: [], tagMode: 'all', status: 'all', sort: 'newest', showTags: false, page: 1 };
const RATINGS = Array.from({ length: 28 }, (_, i) => 800 + i * 100);

let filters;
let results = [];

function fromUrl(query) {
  const next = { ...DEFAULTS, ...load('filters', {}) };
  if (![...query.keys()].length) return next;
  const linked = { ...DEFAULTS, sort: next.sort, showTags: next.showTags };
  for (const key of ['q', 'status', 'sort']) if (query.has(key)) linked[key] = query.get(key);
  for (const key of ['min', 'max']) if (query.has(key)) linked[key] = Number(query.get(key)) || 0;
  if (query.has('tags')) linked.tags = query.get('tags').split(',');
  return linked;
}

const topicsLabel = () => `Topics${filters.tags.length ? ` (${filters.tags.length})` : ''}`;

function renderResults(el) {
  results = sortProblems(filterProblems(state.problems, filters, ctx), filters.sort);
  const pages = Math.max(1, Math.ceil(results.length / PAGE));
  filters.page = Math.min(Math.max(1, filters.page), pages);
  save('filters', filters);
  $('#count', el).textContent = `${nf.format(results.length)} problems`;
  mount($('#results', el), html`
    ${problemRows(results.slice((filters.page - 1) * PAGE, filters.page * PAGE), { showTags: filters.showTags })}
    ${pages > 1 && html`<nav class="pager">
      <button class="link" data-page="${filters.page - 1}" ${filters.page === 1 ? 'disabled' : ''}>← Previous</button>
      <span>${filters.page} of ${pages}</span>
      <button class="link" data-page="${filters.page + 1}" ${filters.page === pages ? 'disabled' : ''}>Next →</button>
    </nav>`}`);
}

export function render(el, _args, query) {
  if (!state.problems.length) return mount(el, html`<p class="lead">${state.error || 'Loading problems…'}</p>`);
  filters = fromUrl(query);
  draw(el);
}

/** Re-run the filters after new data arrives, without losing focus in the search box. */
export function update(el, args, query) {
  if ($('#results', el)) renderResults(el);
  else render(el, args, query);
}

function draw(el) {
  const ratingOptions = [[0, 'any'], ...RATINGS.map((r) => [r, r])];
  mount(el, html`
    <header class="page-head">
      <div><h1 class="display">Problems</h1><p class="lead" id="count"></p></div>
      <button class="btn" id="random">Pick one for me</button>
    </header>
    <div class="filters">
      <div class="toolbar">
        <input type="search" name="q" value="${filters.q}" placeholder="Search by name or ID" aria-label="Search">
        <label class="check">Rating <select name="min">${options(ratingOptions, filters.min)}</select></label>
        <label class="check">to <select name="max">${options(ratingOptions, filters.max)}</select></label>
        <select name="status" aria-label="Status">${options([['all', 'All'], ['todo', 'Unsolved'], ['solved', 'Solved'], ['attempted', 'Attempted'], ['saved', 'Saved']], filters.status)}</select>
        <select name="sort" aria-label="Sort">${options(Object.entries(SORTS), filters.sort)}</select>
      </div>
      <details class="fold" ${filters.tags.length ? 'open' : ''}>
        <summary>${topicsLabel()}</summary>
        <div class="chips">${state.tags.map((t) => html`<button class="chip ${filters.tags.includes(t) ? 'on' : ''}" data-tag="${t}" aria-pressed="${filters.tags.includes(t)}">${t}</button>`)}</div>
        <label class="check"><input type="checkbox" name="tagMode" ${filters.tagMode === 'any' ? 'checked' : ''}> Match any of them</label>
        <label class="check"><input type="checkbox" name="showTags" ${filters.showTags ? 'checked' : ''}> Show topics in the list</label>
      </details>
      <button class="link" id="clear">Clear filters</button>
    </div>
    <div id="results"></div>`);
  renderResults(el);

  const change = (patch) => {
    Object.assign(filters, patch, { page: patch.page ?? 1 });
    renderResults(el);
  };
  const box = $('.filters', el);
  box.addEventListener('input', (e) => { if (e.target.name === 'q') change({ q: e.target.value }); });
  box.addEventListener('change', (e) => {
    const { name, value, checked } = e.target;
    if (name === 'showTags') change({ showTags: checked });
    else if (name === 'tagMode') change({ tagMode: checked ? 'any' : 'all' });
    else if (name === 'min' || name === 'max') change({ [name]: Number(value) });
    else if (name === 'status' || name === 'sort') change({ [name]: value });
  });
  box.addEventListener('click', (e) => {
    const tag = e.target.closest('[data-tag]');
    if (!tag) return;
    const t = tag.dataset.tag;
    change({ tags: filters.tags.includes(t) ? filters.tags.filter((x) => x !== t) : [...filters.tags, t] });
    tag.classList.toggle('on');
    tag.setAttribute('aria-pressed', filters.tags.includes(t));
    $('summary', box).textContent = topicsLabel();
  });
  $('#clear', el).addEventListener('click', () => {
    filters = { ...DEFAULTS };
    draw(el);
  });
  $('#random', el).addEventListener('click', () => {
    const p = pickRandom(results);
    if (p) location.hash = solveHref(p);
    else toast('No problem matches these filters');
  });
  $('#results', el).addEventListener('click', (e) => {
    const page = e.target.closest('[data-page]');
    if (!page) return;
    change({ page: Number(page.dataset.page) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
