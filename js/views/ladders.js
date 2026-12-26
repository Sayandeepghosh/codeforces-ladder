import { SORTS, sortProblems, targetRating } from '../lib.js';
import { state, statusOf } from '../state.js';
import { $, $$, html, mount, problemRows, solveHref } from '../ui.js';
import { load, save } from '../store.js';
import { cap, setKeys } from '../keys.js';

const GROUPS = [['rating', 'By rating'], ['division', 'By division'], ['topic', 'By topic']];
const BLOCKS = 20;

const progress = (ladder) => ladder.keys.filter((k) => statusOf(k) === 'solved').length;
const bar = (fraction) => html`<span class="blocks">${Array.from({ length: BLOCKS }, (_, i) =>
  html`<i class="${i < Math.ceil(fraction * BLOCKS) ? 'on' : ''}" style="--b:${i}"></i>`)}</span>`;

export function renderList(el) {
  if (!state.ladders.length) {
    setKeys([]);
    return mount(el, html`<p class="lead">Loading ladders…</p>`);
  }
  const group = load('ladderGroup', 'rating');
  const mine = state.user && Math.min(targetRating(state.user.rating), 2700);

  mount(el, html`
    <header class="page-head">
      <div><p class="readout">${cap('ArrowLeft')} ${cap('ArrowRight')} group · ${cap('j')} ${cap('k')} move · ${cap('Enter')} open</p><h1 class="display">Ladders</h1></div>
      <div class="tabs">${GROUPS.map(([id, label]) => html`<button data-group="${id}" class="${id === group ? 'active' : ''}">${label}</button>`)}</div>
    </header>
    <ol class="modules">${state.ladders.filter((l) => l.group === group).map((l, i) => {
      const done = progress(l);
      return html`<li style="--i:${Math.min(i, 24)}"><a data-item data-key="${l.id}" href="#/ladder/${l.id}">
        <span class="module-title">${l.title}</span>
        <span class="quiet">${group === 'rating' && l.level === mine ? 'your level' : group === 'topic' ? 'easy to hard' : l.subtitle}</span>
        ${bar(done / l.keys.length)}
        <span class="count">${done}/${l.keys.length}</span>
      </a></li>`;
    })}</ol>`);

  const show = (id) => {
    save('ladderGroup', id);
    renderList(el);
    $('[data-item]', el)?.focus();
  };
  const step = (delta) => show(GROUPS[(GROUPS.findIndex(([id]) => id === load('ladderGroup', 'rating')) + delta + GROUPS.length) % GROUPS.length][0]);
  $$('[data-group]', el).forEach((b) => b.addEventListener('click', () => show(b.dataset.group)));
  setKeys([
    { key: 'ArrowLeft', label: 'previous group', run: () => step(-1) },
    { key: 'ArrowRight', label: 'next group', run: () => step(1) },
  ]);
}

export function renderDetail(el, [id]) {
  const ladder = state.ladders.find((l) => l.id === id);
  if (!ladder) {
    setKeys([{ key: 'Escape', label: 'back', run: () => { location.hash = '#/ladders'; } }]);
    return mount(el, state.ladders.length ? html`<p class="lead">That ladder doesn't exist. <a href="#/ladders">All ladders</a></p>` : html`<p class="lead">Loading…</p>`);
  }
  const all = ladder.keys.map((k) => state.byKey.get(k)).filter(Boolean);
  const done = progress(ladder);
  const next = all.find((p) => statusOf(p.key) !== 'solved');
  const view = { sort: 'ladder', hide: false, ...load('ladderView', {}) };
  const list = sortProblems(view.hide ? all.filter((p) => statusOf(p.key) !== 'solved') : all, view.sort);
  const sorts = { ladder: 'Ladder order', ...SORTS };

  mount(el, html`
    <header class="page-head">
      <div><p class="readout">LADDER // ${done} of ${all.length} solved</p><h1 class="display">${ladder.title}</h1></div>
      ${next && html`<a class="btn" href="${solveHref(next, ladder.id)}">${cap('Enter')} next unsolved</a>`}
    </header>
    ${bar(done / all.length)}
    <p class="readout">order: <b>${sorts[view.sort]}</b> · showing: <b>${view.hide ? 'unsolved only' : 'all'}</b></p>
    ${problemRows(list, { ladderId: ladder.id, numbered: view.sort === 'ladder' && !view.hide ? 1 : 0 })}`);

  const change = (patch) => {
    save('ladderView', { ...view, ...patch });
    renderDetail(el, [id]);
  };
  const order = Object.keys(sorts);
  setKeys([
    { key: 'Enter', label: 'next unsolved', run: () => { if (next) location.hash = solveHref(next, ladder.id); } },
    { key: 's', label: 'sort', run: () => change({ sort: order[(order.indexOf(view.sort) + 1) % order.length] }) },
    { key: 'x', label: view.hide ? 'show solved' : 'hide solved', run: () => change({ hide: !view.hide }) },
    { key: 'Escape', label: 'back', run: () => { location.hash = '#/ladders'; } },
  ]);
}
