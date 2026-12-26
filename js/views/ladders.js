import { SORTS, rankOf, sortProblems, targetRating } from '../lib.js';
import { ctx, state, statusOf } from '../state.js';
import { $, $$, html, mount, options, problemRows, solveHref } from '../ui.js';
import { ring } from '../charts.js';
import { load, save } from '../store.js';

const GROUPS = [['rating', 'By rating'], ['division', 'By division'], ['topic', 'By topic']];

const progress = (ladder) => ladder.keys.filter((k) => statusOf(k) === 'solved').length;

export function renderList(el) {
  if (!state.ladders.length) return mount(el, html`<div class="skeleton tall"></div><div class="skeleton tall"></div>`);
  const group = load('ladderGroup', 'rating');
  const target = targetRating(state.user?.rating);
  const list = state.ladders.filter((l) => l.group === group);

  mount(el, html`
    <header class="page-head">
      <div><h1>Ladders</h1><p class="muted">Climb one rung at a time. Each ladder is built from the live problemset, most solved first.</p></div>
      <div class="segmented" role="tablist">${GROUPS.map(([id, label]) => html`<button data-group="${id}" class="${id === group ? 'active' : ''}">${label}</button>`)}</div>
    </header>
    <div class="ladder-grid">${list.map((l, i) => {
      const done = progress(l);
      const recommended = state.user && l.group === 'rating' && l.level === Math.min(target, 2700);
      return html`<a class="card ladder ${recommended ? 'recommended' : ''}" href="#/ladder/${l.id}" style="--c:${rankOf(l.level).color};--i:${Math.min(i, 20)}">
        ${ring(done / l.keys.length)}
        <h3>${l.title}</h3>
        <p>${l.subtitle}</p>
        <small>${done} / ${l.keys.length} solved</small>
        ${recommended && html`<span class="flag">Recommended for you</span>`}
      </a>`;
    })}</div>`);

  $$('[data-group]', el).forEach((b) => b.addEventListener('click', () => {
    save('ladderGroup', b.dataset.group);
    renderList(el);
  }));
}

export function renderDetail(el, [id]) {
  const ladder = state.ladders.find((l) => l.id === id);
  if (!ladder) {
    return mount(el, state.ladders.length ? html`<div class="card empty">Unknown ladder. <a href="#/ladders">Back to ladders</a></div>` : html`<div class="skeleton tall"></div>`);
  }
  const all = ladder.keys.map((k) => state.byKey.get(k)).filter(Boolean);
  const done = progress(ladder);
  const next = all.find((p) => statusOf(p.key) !== 'solved');
  const view = load('ladderView', { sort: 'ladder', status: 'all', showTags: false });

  const filtered = view.status === 'todo' ? all.filter((p) => ctx.statusOf(p.key) !== 'solved')
    : view.status === 'solved' ? all.filter((p) => ctx.statusOf(p.key) === 'solved') : all;
  const list = sortProblems(filtered, view.sort);

  mount(el, html`
    <a class="back" href="#/ladders">← All ladders</a>
    <header class="card ladder-head" style="--c:${rankOf(ladder.level).color}">
      ${ring(done / all.length)}
      <div><h1>${ladder.group === 'rating' ? `Rating ${ladder.title} ladder` : `${ladder.title} ladder`}</h1>
        <p class="muted">${done} of ${all.length} solved</p></div>
      ${next ? html`<a class="btn primary" href="${solveHref(next, ladder.id)}">▶ Next: ${next.name}</a>` : html`<strong>Ladder complete 🎉</strong>`}
    </header>
    <div class="toolbar">
      <select name="sort" aria-label="Sort">${options([['ladder', 'Ladder order'], ...Object.entries(SORTS)], view.sort)}</select>
      <select name="status" aria-label="Status">${options([['all', 'All problems'], ['todo', 'Unsolved only'], ['solved', 'Solved only']], view.status)}</select>
      <label class="check"><input type="checkbox" name="showTags" ${view.showTags ? 'checked' : ''}> Show tags</label>
    </div>
    <section class="card flush">${problemRows(list, { ladderId: ladder.id, showTags: view.showTags, numbered: view.sort === 'ladder' && view.status === 'all' ? 1 : 0 })}</section>`);

  $('.toolbar', el).addEventListener('change', (e) => {
    save('ladderView', { ...view, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    renderDetail(el, [id]);
  });
}
