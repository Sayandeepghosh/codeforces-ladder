import { SORTS, filterProblems, pickRandom, sortProblems, targetRating } from '../lib.js';
import { ctx, state } from '../state.js';
import { $, $$, html, mount, nf, problemRows, solveHref, toast } from '../ui.js';
import { load, save } from '../store.js';
import { cap, setKeys } from '../keys.js';

const PAGE = 40;
const DEFAULTS = { q: '', min: 0, max: 0, tags: [], tagMode: 'all', status: 'all', sort: 'newest', page: 1 };
const STATUSES = { all: 'all', todo: 'unsolved', solved: 'solved', attempted: 'attempted', saved: 'saved' };

let filters = { ...DEFAULTS, ...load('filters', {}) };
let results = [];

function fromUrl(query) {
  const next = { ...DEFAULTS, ...load('filters', {}) };
  if (![...query.keys()].length) return next;
  const linked = { ...DEFAULTS, sort: next.sort };
  for (const key of ['q', 'status', 'sort']) if (query.has(key)) linked[key] = query.get(key);
  for (const key of ['min', 'max']) if (query.has(key)) linked[key] = Number(query.get(key)) || 0;
  if (query.has('tags')) linked.tags = query.get('tags').split(',');
  return linked;
}

function renderResults(el) {
  results = sortProblems(filterProblems(state.problems, filters, ctx), filters.sort);
  const pages = Math.max(1, Math.ceil(results.length / PAGE));
  filters.page = Math.min(Math.max(1, filters.page), pages);
  save('filters', filters);
  const band = filters.min || filters.max ? `${filters.min || 800}–${filters.max || 3500}` : 'any';
  mount($('#readout', el), html`${cap('ArrowLeft')} ${cap('ArrowRight')} rating <b>${band}</b> · ${cap('s')} sort <b>${SORTS[filters.sort] || filters.sort}</b> · ${cap('f')} show <b>${STATUSES[filters.status]}</b>`);
  mount($('#tags', el), filters.tags.map((t) => html`<button class="chip" data-tag="${t}" title="Remove topic">${t} ×</button>`));
  mount($('#results', el), html`
    ${problemRows(results.slice((filters.page - 1) * PAGE, filters.page * PAGE))}
    <p class="pager">${cap('[')} page <b>${filters.page} / ${pages}</b> ${cap(']')} · ${nf.format(results.length)} problems</p>`);
}

export function render(el, _args, query) {
  if (!state.problems.length) {
    setKeys([]);
    return mount(el, html`<p class="lead">${state.error || 'Loading problems…'}</p>`);
  }
  filters = fromUrl(query);
  draw(el);
}

export function update(el, args, query) {
  if ($('#results', el)) renderResults(el);
  else render(el, args, query);
}

function draw(el) {
  mount(el, html`
    <header class="page-head">
      <div><p class="readout">${cap('/')} search · ${cap('j')} ${cap('k')} move · ${cap('Enter')} open · ${cap('p')} save</p><h1 class="display">Problems</h1></div>
    </header>
    <div class="prompt"><label for="q">&gt; find</label><input id="q" type="search" value="${filters.q}" placeholder="name or ID, then Enter" autocomplete="off" spellcheck="false"></div>
    <p class="readout" id="readout"></p>
    <div class="chips" id="tags"></div>
    <div id="results"></div>`);
  renderResults(el);

  const change = (patch) => {
    Object.assign(filters, { page: 1 }, patch);
    renderResults(el);
  };
  const input = $('#q', el);
  input.addEventListener('input', () => change({ q: input.value }));
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    input.blur();
    $('[data-item]', el)?.focus();
  });
  $('#tags', el).addEventListener('click', (e) => {
    const chip = e.target.closest('[data-tag]');
    if (chip) change({ tags: filters.tags.filter((t) => t !== chip.dataset.tag) });
  });

  const shift = (delta) => {
    const from = filters.min ? filters.min + delta : targetRating(state.user?.rating);
    const min = Math.min(3500, Math.max(800, from));
    change({ min, max: min });
  };
  const cycle = (object, key) => {
    const list = Object.keys(object);
    change({ [key]: list[(list.indexOf(filters[key]) + 1) % list.length] });
  };
  setKeys([
    { key: '/', label: 'search', run: () => input.focus() },
    { key: 'ArrowLeft', label: 'easier', run: () => shift(-100) },
    { key: 'ArrowRight', label: 'harder', run: () => shift(100) },
    { key: 's', label: 'sort', run: () => cycle(SORTS, 'sort') },
    { key: 'f', label: 'status', run: () => cycle(STATUSES, 'status') },
    { key: 't', label: 'topic', run: () => dispatchEvent(new CustomEvent('ll-command', { detail: 'tag ' })) },
    { key: '[', label: 'previous page', hidden: true, run: () => change({ page: filters.page - 1 }) },
    { key: ']', label: 'next page', hidden: true, run: () => change({ page: filters.page + 1 }) },
    { key: 'p', label: 'save', run: () => $$('[data-save]', el).find((b) => b.dataset.save === document.activeElement?.dataset?.key)?.click() },
    { key: 'r', label: 'random', run: () => {
      const p = pickRandom(results);
      if (p) location.hash = solveHref(p);
      else toast('No problem matches these filters');
    } },
    { key: 'x', label: 'clear', run: () => {
      filters = { ...DEFAULTS };
      input.value = '';
      renderResults(el);
    } },
  ]);
}
