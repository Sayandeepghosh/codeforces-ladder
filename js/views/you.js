// Your numbers and your settings.
import { VERDICTS, keyOf, rankOf, statsOf } from '../lib.js';
import { loadCatalog, loadUser, setHandle, state } from '../state.js';
import { $, html, mount, nf, solveHref, toast } from '../ui.js';
import { bridgeReady } from '../bridge.js';
import { heatmap, ratingBars, ratingChart, tagBars } from '../charts.js';

let openMore = false;

const when = (seconds) => new Date(seconds * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function profile() {
  const { user } = state;
  if (!user) return html`<p class="lead">${state.error || 'Loading your profile…'}</p>`;
  const stats = statsOf(state.submissions);
  const last = state.ratingHistory.at(-1);
  const delta = last ? last.newRating - last.oldRating : null;
  const recent = state.submissions.slice(0, 6);
  const upcoming = state.upcoming.filter((c) => c.start * 1000 > Date.now()).sort((a, b) => a.start - b.start).slice(0, 3);

  return html`
    <header class="page-head">
      <div>
        <p class="kicker">${rankOf(user.rating).name}</p>
        <h1 class="display"><a href="https://codeforces.com/profile/${encodeURIComponent(user.handle)}" target="_blank" rel="noopener">${user.handle}</a></h1>
      </div>
      <p class="figure">${user.rating ? nf.format(user.rating) : '—'}<small>${delta !== null && `${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta)} last contest, `}best ${user.maxRating ? nf.format(user.maxRating) : '—'}</small></p>
    </header>
    <p class="lead">${nf.format(stats.solvedCount)} problems solved. ${state.ratingHistory.length} rated contests. ${stats.streak ? `${stats.streak} ${stats.streak === 1 ? 'day' : 'days'} in a row.` : 'No streak yet, one solve starts it.'}</p>
    <section><h2>Rating</h2>${ratingChart(state.ratingHistory)}</section>
    <section><h2>The past year</h2>${heatmap(stats.activity)}</section>
    <div class="columns">
      <section><h2>Latest attempts</h2>
        ${recent.length ? html`<ul class="lines">${recent.map((s) => html`<li>
          <a href="${solveHref(state.byKey.get(keyOf(s.contestId, s.index)) || s)}">${s.name}</a>
          <span class="verdict ${s.v === 'OK' ? 'ok' : s.v === 'TESTING' ? '' : 'no'}">${VERDICTS[s.v] || s.v}</span>
        </li>`)}</ul>` : html`<p class="quiet">Nothing yet.</p>`}
      </section>
      <section><h2>Next contests</h2>
        ${upcoming.length ? html`<ul class="lines">${upcoming.map((c) => html`<li>
          <a href="https://codeforces.com/contests/${c.id}" target="_blank" rel="noopener">${c.name}</a><span class="quiet">${when(c.start)}</span>
        </li>`)}</ul>` : html`<p class="quiet">None announced.</p>`}
      </section>
    </div>
    <details class="fold" id="more" ${openMore ? 'open' : ''}><summary>More numbers</summary>
      <section><h2>Solved by rating</h2>${ratingBars(stats.ratings)}</section>
      <section><h2>Your topics</h2>${tagBars(stats.tags)}</section>
    </details>`;
}

export function render(el) {
  // A background refresh must not wipe a handle being typed.
  if (el.contains(document.activeElement) && document.activeElement.matches('input')) return;
  const ready = bridgeReady();
  mount(el, html`
    ${state.handle ? profile() : html`<header class="page-head"><h1 class="display">You</h1></header>`}
    <section class="settings">
      <h2>Settings</h2>
      <form id="handle-form" class="inline-form">
        <input name="handle" value="${state.handle}" placeholder="Codeforces handle" maxlength="24" aria-label="Codeforces handle">
        <button class="btn">Save</button>
        ${state.handle && html`<button type="button" class="link" id="sync">Sync now</button>`}
      </form>
      <p class="quiet">Leave it empty to sign out. Code drafts and notes stay in this browser.</p>
      <h3>One-click submitting ${ready ? html`<span class="tag">connected</span>` : html`<span class="tag off">not set up</span>`}</h3>
      <p>Codeforces doesn't allow other sites to submit for you. A small helper script fills in your code on their submit page and shows problem statements here. You still press Submit yourself.</p>
      <ol class="steps">
        <li>Add the <a href="https://www.tampermonkey.net/" target="_blank" rel="noopener">Tampermonkey</a> extension and, in Chrome or Edge, switch on <b>Allow User Scripts</b> for it.</li>
        <li><a href="lazyladder.user.js">Install the helper</a>.</li>
        <li>Log in to <a href="https://codeforces.com/enter" target="_blank" rel="noopener">Codeforces</a> and reload this page.</li>
      </ol>
      <p class="quiet">Skip it if you like: your code is copied and the submit page opens.</p>
    </section>`);

  $('#more', el)?.addEventListener('toggle', (e) => { openMore = e.target.open; });
  $('#sync', el)?.addEventListener('click', () => {
    toast('Syncing with Codeforces…');
    loadUser(true);
    loadCatalog(true);
  });
  $('#handle-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const handle = new FormData(e.target).get('handle').trim();
    document.activeElement.blur();
    try {
      await setHandle(handle);
      location.hash = '#/';
    } catch (error) {
      toast(error.message, 'bad');
    }
  });
}
