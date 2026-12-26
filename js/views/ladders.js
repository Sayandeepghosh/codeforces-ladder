import { SORTS, sortProblems, targetRating } from '../lib.js';
import { state, statusOf } from '../state.js';
import { $, $$, html, mount, options, problemRows, solveHref } from '../ui.js';
import { load, save } from '../store.js';

const GROUPS = [['rating', 'By rating'], ['division', 'By division'], ['topic', 'By topic']];

const progress = (ladder) => ladder.keys.filter((k) => statusOf(k) === 'solved').length;

export function renderList(el) {
  if (!state.ladders.length) return mount(el, html`<p class="lead">Loading ladders…</p>`);
  const group = load('ladderGroup', 'rating');
  const mine = state.user && Math.min(targetRating(state.user.rating), 2700);

  mount(el, html`
    <header class="page-head">
      <div><h1 class="display">Ladders</h1><p class="lead">Fixed sets, for when you'd rather choose. Most solved first.</p></div>
      <div class="tabs">${GROUPS.map(([id, label]) => html`<button data-group="${id}" class="${id === group ? 'active' : ''}">${label}</button>`)}</div>
    </header>
    <ol class="index">${state.ladders.filter((l) => l.group === group).map((l, i) => {
      const done = progress(l);
      return html`<li style="--i:${Math.min(i, 20)}"><a href="#/ladder/${l.id}">
        <span class="index-title">${l.title}</span>
        <span class="index-sub">${group !== 'topic' && l.subtitle}${group === 'rating' && l.level === mine ? html` <span class="tag">your level</span>` : ''}</span>
        <span class="meter"><i style="width:${(done / l.keys.length) * 100}%"></i></span>
        <span class="count">${done} / ${l.keys.length}</span>
      </a></li>`;
    })}</ol>`);

  $$('[data-group]', el).forEach((b) => b.addEventListener('click', () => {
    save('ladderGroup', b.dataset.group);
    renderList(el);
  }));
}

export function renderDetail(el, [id]) {
  const ladder = state.ladders.find((l) => l.id === id);
  if (!ladder) {
    return mount(el, state.ladders.length ? html`<p class="lead">That ladder doesn't exist. <a href="#/ladders">All ladders</a></p>` : html`<p class="lead">Loading…</p>`);
  }
  const all = ladder.keys.map((k) => state.byKey.get(k)).filter(Boolean);
  const done = progress(ladder);
  const next = all.find((p) => statusOf(p.key) !== 'solved');
  const view = { sort: 'ladder', hide: false, showTags: false, ...load('ladderView', {}) };
  const list = sortProblems(view.hide ? all.filter((p) => statusOf(p.key) !== 'solved') : all, view.sort);

  mount(el, html`
    <a class="back" href="#/ladders">← All ladders</a>
    <header class="page-head">
      <div><h1 class="display">${ladder.title}</h1><p class="lead">${done} of ${all.length} solved.</p></div>
      ${next ? html`<a class="btn" href="${solveHref(next, ladder.id)}">Solve the next one</a>` : html`<p class="lead">All done.</p>`}
    </header>
    <div class="toolbar">
      <select name="sort" aria-label="Sort">${options([['ladder', 'Ladder order'], ...Object.entries(SORTS)], view.sort)}</select>
      <label class="check"><input type="checkbox" name="hide" ${view.hide ? 'checked' : ''}> Hide solved</label>
      <label class="check"><input type="checkbox" name="showTags" ${view.showTags ? 'checked' : ''}> Show topics</label>
    </div>
    ${problemRows(list, { ladderId: ladder.id, showTags: view.showTags, numbered: view.sort === 'ladder' && !view.hide ? 1 : 0 })}`);

  $('.toolbar', el).addEventListener('change', (e) => {
    save('ladderView', { ...view, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    renderDetail(el, [id]);
  });
}
