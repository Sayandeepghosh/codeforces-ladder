import { SORTS, filterProblems, pickRandom, sortProblems, targetRating } from '../lib.js';
import { ctx, state } from '../state.js';
import { $, $$, html, mount, nf, options, problemRows, solveHref, toast } from '../ui.js';
import { load, save } from '../store.js';

const PAGE = 50;
const DEFAULTS = { q: '', min: 0, max: 0, tags: [], tagMode: 'all', status: 'all', sort: 'newest', showTags: false, page: 1 };
const RATINGS = Array.from({ length: 28 }, (_, i) => 800 + i * 100);

let filters;

function fromUrl(query) {
  const next = { ...DEFAULTS, ...load('filters', {}) };
  if (![...query.keys()].length) return next;
  const linked = { ...DEFAULTS, sort: next.sort, showTags: next.showTags };
  for (const key of ['q', 'status', 'sort']) if (query.has(key)) linked[key] = query.get(key);
  for (const key of ['min', 'max']) if (query.has(key)) linked[key] = Number(query.get(key)) || 0;
  if (query.has('tags')) linked.tags = query.get('tags').split(',');
  return linked;
}

let results = [];

function renderResults(el) {
  results = sortProblems(filterProblems(state.problems, filters, ctx), filters.sort);
  const pages = Math.max(1, Math.ceil(results.length / PAGE));
  filters.page = Math.min(Math.max(1, filters.page), pages);
  save('filters', filters);
  $('#count', el).textContent = `${nf.format(results.length)} problems`;
  mount($('#results', el), html`
    <section class="card flush">${problemRows(results.slice((filters.page - 1) * PAGE, filters.page * PAGE), { showTags: filters.showTags })}</section>
    ${pages > 1 && html`<nav class="pager">
      <button class="btn" data-page="1" ${filters.page === 1 ? 'disabled' : ''}>«</button>
      <button class="btn" data-page="${filters.page - 1}" ${filters.page === 1 ? 'disabled' : ''}>‹ Prev</button>
      <span>Page ${filters.page} of ${pages}</span>
      <button class="btn" data-page="${filters.page + 1}" ${filters.page === pages ? 'disabled' : ''}>Next ›</button>
      <button class="btn" data-page="${pages}" ${filters.page === pages ? 'disabled' : ''}>»</button>
    </nav>`}`);
}

export function render(el, _args, query) {
  if (!state.problems.length) return mount(el, state.error ? html`<div class="card empty">${state.error}</div>` : html`<div class="skeleton tall"></div><div class="skeleton tall"></div>`);
  filters = fromUrl(query);
  draw(el);
}

/** Re-run the filters after new data arrives, without losing focus in the search box. */
export function update(el, args, query) {
  if ($('#results', el)) renderResults(el);
  else render(el, args, query);
}

function draw(el) {
  const target = targetRating(state.user?.rating);
  const ratingOptions = [[0, 'Any'], ...RATINGS.map((r) => [r, r])];
  mount(el, html`
    <header class="page-head"><div><h1>Problemset</h1><p class="muted" id="count"></p></div>
      <button class="btn primary" id="random">🎲 Random from these</button></header>
    <section class="card filters">
      <div class="toolbar">
        <input type="search" name="q" value="${filters.q}" placeholder="Search name or ID (e.g. 4A)" aria-label="Search">
        <label>From <select name="min">${options(ratingOptions, filters.min)}</select></label>
        <label>to <select name="max">${options(ratingOptions, filters.max)}</select></label>
        <select name="status" aria-label="Status">${options([['all', 'All'], ['todo', 'Unsolved'], ['solved', 'Solved'], ['attempted', 'Attempted'], ['saved', '★ Saved']], filters.status)}</select>
        <select name="sort" aria-label="Sort">${options(Object.entries(SORTS), filters.sort)}</select>
      </div>
      <div class="toolbar presets">
        <span class="muted">Quick picks</span>
        <button class="chip" data-preset="${target - 300},${target - 100}">Warm up</button>
        <button class="chip" data-preset="${target},${target + 100}">My level</button>
        <button class="chip" data-preset="${target + 200},${target + 400}">Stretch</button>
        <button class="chip" data-preset="reset">Reset all</button>
        <label class="check"><input type="checkbox" name="showTags" ${filters.showTags ? 'checked' : ''}> Show tags</label>
      </div>
      <details ${filters.tags.length ? 'open' : ''}>
        <summary>Topics${filters.tags.length ? ` (${filters.tags.length} selected)` : ''}</summary>
        <label class="check"><input type="checkbox" name="tagMode" ${filters.tagMode === 'any' ? 'checked' : ''}> Match any selected topic (default: all)</label>
        <div class="chips">${state.tags.map((t) => html`<button class="chip ${filters.tags.includes(t) ? 'on' : ''}" data-tag="${t}" aria-pressed="${filters.tags.includes(t)}">${t}</button>`)}</div>
      </details>
    </section>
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
    if (tag) {
      const t = tag.dataset.tag;
      change({ tags: filters.tags.includes(t) ? filters.tags.filter((x) => x !== t) : [...filters.tags, t] });
      tag.classList.toggle('on');
      tag.setAttribute('aria-pressed', filters.tags.includes(t));
      $('summary', box).textContent = `Topics${filters.tags.length ? ` (${filters.tags.length} selected)` : ''}`;
    }
    const preset = e.target.closest('[data-preset]');
    if (preset) {
      if (preset.dataset.preset === 'reset') filters = { ...DEFAULTS };
      else {
        const [min, max] = preset.dataset.preset.split(',').map(Number);
        Object.assign(filters, { min: Math.max(800, min), max: Math.max(800, max), status: 'todo', sort: 'popular', page: 1 });
      }
      draw(el);
    }
  });
  $('#random', el).addEventListener('click', () => {
    const p = pickRandom(results);
    if (p) location.hash = solveHref(p);
    else toast('No problem matches these filters');
  });
  $$('#results', el).forEach((r) => r.addEventListener('click', (e) => {
    const page = e.target.closest('[data-page]');
    if (page) {
      change({ page: Number(page.dataset.page) });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }));
}
