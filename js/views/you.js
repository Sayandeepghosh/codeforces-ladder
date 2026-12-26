// Your numbers and your settings.
import { VERDICTS, keyOf, rankOf, statsOf } from '../lib.js';
import { loadCatalog, loadUser, state } from '../state.js';
import { $, html, mount, nf, solveHref, toast } from '../ui.js';
import { bridgeReady } from '../bridge.js';
import { heatmap, radar, ratingBars, ratingChart, tagBars } from '../charts.js';
import { cap, setKeys } from '../keys.js';
import { robot } from '../robot.js';
import { analyse } from './climb.js';

let openMore = false;

const when = (seconds) => new Date(seconds * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const command = (text) => dispatchEvent(new CustomEvent('ll-command', { detail: text }));

function scan() {
  const { profile, focus, total } = analyse();
  const verdict = total < 15 ? `I need at least 15 solved problems to judge your topics. I have ${total}.`
    : focus.length ? `Weakest: ${focus.join(' and ')}. Your ladder now drills ${focus.length > 1 ? 'them' : 'it'}.`
      : 'No topic is far behind. Balanced build.';
  return html`<section><h2>Skill scan</h2>
    <div class="scan">${radar(profile)}
      <div><div class="talk">${robot('think', 'mini')}<p>${verdict}</p></div>
      <p class="quiet">Each arm compares your share of solved problems in a topic with that topic's share of the problemset near your level. The dashed ring is typical.</p></div>
    </div></section>`;
}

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
        <p class="readout">OPERATOR // ${rankOf(user.rating).name}</p>
        <h1 class="display"><a href="https://codeforces.com/profile/${encodeURIComponent(user.handle)}" target="_blank" rel="noopener">${user.handle}</a></h1>
      </div>
      <p class="figure">${user.rating ? nf.format(user.rating) : '—'}<small>${delta !== null && `${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta)} last contest, `}best ${user.maxRating ? nf.format(user.maxRating) : '—'}</small></p>
    </header>
    <p class="lead">${nf.format(stats.solvedCount)} problems solved. ${state.ratingHistory.length} rated contests. ${stats.streak ? `${stats.streak} ${stats.streak === 1 ? 'day' : 'days'} in a row.` : 'No streak yet, one solve starts it.'}</p>
    ${state.problems.length && state.synced ? scan() : ''}
    <section><h2>Rating</h2>${ratingChart(state.ratingHistory)}</section>
    <section><h2>The past year</h2>${heatmap(stats.activity)}</section>
    <div class="columns">
      <section><h2>Latest attempts</h2>
        ${recent.length ? html`<ul class="lines">${recent.map((s) => html`<li>
          <a data-item href="${solveHref(state.byKey.get(keyOf(s.contestId, s.index)) || s)}">${s.name}</a>
          <span class="verdict ${s.v === 'OK' ? 'ok' : s.v === 'TESTING' ? '' : 'no'}">${VERDICTS[s.v] || s.v}</span>
        </li>`)}</ul>` : html`<p class="quiet">Nothing yet.</p>`}
      </section>
      <section><h2>Next contests</h2>
        ${upcoming.length ? html`<ul class="lines">${upcoming.map((c) => html`<li>
          <a data-item href="https://codeforces.com/contests/${c.id}" target="_blank" rel="noopener">${c.name}</a><span class="quiet">${when(c.start)}</span>
        </li>`)}</ul>` : html`<p class="quiet">None announced.</p>`}
      </section>
    </div>
    <details class="fold" id="more" ${openMore ? 'open' : ''}><summary>More numbers ${cap('m')}</summary>
      <section><h2>Solved by rating</h2>${ratingBars(stats.ratings)}</section>
      <section><h2>Your topics</h2>${tagBars(stats.tags)}</section>
    </details>`;
}

export function render(el) {
  const ready = bridgeReady();
  mount(el, html`
    ${state.handle ? profile() : html`<header class="page-head"><h1 class="display">You</h1></header>`}
    <section class="settings">
      <h2>Settings</h2>
      <p>${cap('h')} ${state.handle ? html`change handle (now <b>${state.handle}</b>)` : 'set your handle'} · ${cap('s')} sync now</p>
      <h3>One-key submitting ${ready ? html`<span class="tag">connected</span>` : html`<span class="tag off">not set up</span>`}</h3>
      <p>Codeforces doesn't allow other sites to submit for you. A small helper script fills in your code on their submit page and shows problem statements here. You still press Submit yourself.</p>
      <ol class="steps">
        <li>Add the <a href="https://www.tampermonkey.net/" target="_blank" rel="noopener">Tampermonkey</a> extension and, in Chrome or Edge, switch on <b>Allow User Scripts</b> for it.</li>
        <li><a href="lazyladder.user.js">Install the helper</a>.</li>
        <li>Log in to <a href="https://codeforces.com/enter" target="_blank" rel="noopener">Codeforces</a> and reload this page.</li>
      </ol>
      <p class="quiet">Skip it if you like: your code is copied and the submit page opens.</p>
    </section>`);

  const more = $('#more', el);
  more?.addEventListener('toggle', () => { openMore = more.open; });
  setKeys([
    { key: 'h', label: 'handle', run: () => command('handle ') },
    { key: 's', label: 'sync', run: () => {
      toast('Syncing with Codeforces…');
      loadUser(true);
      loadCatalog(true);
    } },
    { key: 'm', label: 'more numbers', hidden: true, run: () => {
      if (!more) return;
      more.open = !more.open;
      if (more.open) more.scrollIntoView({ behavior: 'smooth' });
    } },
  ]);
}
