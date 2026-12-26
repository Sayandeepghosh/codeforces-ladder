import { candidates, dailyProblem, dayKey, keyOf, pickRandom, rankOf, statsOf, targetRating } from '../lib.js';
import { setHandle, state, statusOf } from '../state.js';
import { $, html, mount, nf, ratingBadge, solveHref, statusDot, toast } from '../ui.js';
import { heatmap, ratingBars, ratingChart, tagBars } from '../charts.js';

export const VERDICTS = {
  OK: 'Accepted', WRONG_ANSWER: 'Wrong answer', TIME_LIMIT_EXCEEDED: 'Time limit', MEMORY_LIMIT_EXCEEDED: 'Memory limit',
  RUNTIME_ERROR: 'Runtime error', COMPILATION_ERROR: 'Compile error', TESTING: 'Testing…', CHALLENGED: 'Hacked',
  IDLENESS_LIMIT_EXCEEDED: 'Idleness limit', PARTIAL: 'Partial', SKIPPED: 'Skipped',
};

export function surprise(offset = 0) {
  const target = targetRating(state.user?.rating) + offset;
  const problem = pickRandom(candidates(state.problems, statusOf, target));
  if (!problem) return toast(state.problems.length ? `No unsolved problems left at ${target}` : 'Still loading problems…');
  location.hash = solveHref(problem);
}

const countdown = (start) => {
  const mins = Math.max(0, Math.round((start * 1000 - Date.now()) / 60000));
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60);
  return d ? `in ${d}d ${h}h` : h ? `in ${h}h ${mins % 60}m` : `in ${mins}m`;
};

function onboarding() {
  return html`<section class="hero welcome">
    <div class="climb" aria-hidden="true">${[0, 1, 2, 3, 4].map((n) => html`<i style="--n:${n}"></i>`)}<b></b></div>
    <h1>Stop hunting for problems.<br><em>Just solve the next one.</em></h1>
    <p>Enter your Codeforces handle to get ladders, progress and picks at your level. Only public data is read; no password needed.</p>
    <form id="handle-form" class="handle-form">
      <input name="handle" placeholder="Your Codeforces handle" autocomplete="username" required maxlength="24" pattern="[A-Za-z0-9_.\\-]+" aria-label="Codeforces handle">
      <button class="btn primary">Start climbing</button>
    </form>
    <p class="muted">Or <a href="#/ladders">browse ladders</a> without a handle.</p>
  </section>`;
}

function profile(user, stats) {
  const rank = rankOf(user.rating);
  const last = state.ratingHistory.at(-1);
  const delta = last ? last.newRating - last.oldRating : null;
  const avatar = String(user.titlePhoto || user.avatar || '').replace(/^\/\//, 'https://');
  const tile = (label, value, extra) => html`<div class="card stat"><span>${label}</span><strong data-count="${value}">${nf.format(value)}</strong><small>${extra}</small></div>`;
  return html`<section class="hero card" style="--rank:${rank.color}">
    <span class="avatar-ring"><img class="avatar" src="${avatar}" alt=""></span>
    <div class="who">
      <span class="rank">${rank.name}</span>
      <h1><a href="https://codeforces.com/profile/${encodeURIComponent(user.handle)}" target="_blank" rel="noopener">${user.handle}</a></h1>
      <p class="muted">${[user.organization, user.country].filter(Boolean).join(' · ')}</p>
    </div>
    <div class="lazy">
      <button class="btn primary big" data-surprise="0">⚡ Give me a problem</button>
      <div><button class="btn" data-surprise="-200">Warm up</button><button class="btn" data-surprise="200">Challenge me</button></div>
      <small class="muted">Picks an unsolved problem around ${targetRating(user.rating)}</small>
    </div>
  </section>
  <section class="stats">
    ${tile('Rating', user.rating || 0, delta === null ? 'no contests yet' : `${delta >= 0 ? '▲ +' : '▼ '}${delta} last contest`)}
    ${tile('Max rating', user.maxRating || 0, user.maxRank || '—')}
    ${tile('Problems solved', stats.solvedCount, `${state.progress.attempted.size} still open`)}
    ${tile('Day streak', stats.streak, stats.streak ? 'keep it alive' : 'solve one today')}
    ${tile('Contests', state.ratingHistory.length, 'rated')}
  </section>`;
}

/** Catalog data arriving must not rebuild the welcome screen mid-animation or mid-typing. */
export function update(el) {
  if (!state.handle && $('#handle-form', el)) return;
  render(el);
}

export function render(el) {
  if (!state.handle) {
    mount(el, onboarding());
    $('#handle-form', el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('button');
      button.disabled = true;
      button.textContent = 'Checking…';
      const handle = new FormData(e.target).get('handle').trim();
      // A focused input would block the re-render that follows.
      document.activeElement.blur();
      try {
        await setHandle(handle);
      } catch (error) {
        toast(error.message, 'bad');
        button.disabled = false;
        button.textContent = 'Start climbing';
      }
    });
    return;
  }
  if (!state.user) {
    mount(el, state.error
      ? html`<div class="card empty">${state.error}</div>`
      : html`<div class="skeleton tall"></div><div class="skeleton"></div><div class="skeleton tall"></div>`);
    return;
  }

  const stats = statsOf(state.submissions);
  const daily = dailyProblem(state.problems, state.handle, dayKey(new Date()), targetRating(state.user.rating));
  const recent = state.submissions.slice(0, 8);
  const upcoming = [...state.upcoming].filter((c) => c.start * 1000 > Date.now()).sort((a, b) => a.start - b.start).slice(0, 4);

  mount(el, html`
    ${profile(state.user, stats)}
    <div class="grid two">
      <section class="card"><h2>Rating history</h2>${ratingChart(state.ratingHistory)}</section>
      <div class="stack">
        ${daily && html`<a class="card daily ${statusOf(daily.key)}" href="${solveHref(daily)}">
          <h2>Problem of the day ${statusOf(daily.key) === 'solved' ? '· done ✓' : ''}</h2>
          <strong>${daily.name}</strong><div>${ratingBadge(daily.rating)} <span class="muted">${daily.contestId}${daily.index}</span></div>
        </a>`}
        <section class="card"><h2>Upcoming contests</h2>
          ${upcoming.length ? html`<ul class="list">${upcoming.map((c) => html`<li>
            <a href="https://codeforces.com/contests/${c.id}" target="_blank" rel="noopener">${c.name}</a>
            <small>${new Date(c.start * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${countdown(c.start)}</small>
          </li>`)}</ul>` : html`<div class="empty">None announced.</div>`}
        </section>
      </div>
    </div>
    <section class="card"><h2>Activity, past year</h2>${heatmap(stats.activity)}</section>
    <div class="grid two">
      <section class="card"><h2>Solved by rating</h2>${ratingBars(stats.ratings)}</section>
      <section class="card"><h2>Top topics</h2>${tagBars(stats.tags)}</section>
    </div>
    <section class="card"><h2>Recent submissions</h2>
      ${recent.length ? html`<ul class="list subs">${recent.map((s) => html`<li>
        ${statusDot(s.v === 'OK' ? 'solved' : 'attempted')}
        <a href="${solveHref(state.byKey.get(keyOf(s.contestId, s.index)) || s)}">${s.contestId}${s.index} · ${s.name}</a>
        <span class="verdict ${s.v === 'OK' ? 'ok' : s.v === 'TESTING' ? '' : 'no'}">${VERDICTS[s.v] || s.v}</span>
        <small>${s.lang} · ${new Date(s.t * 1000).toLocaleDateString()}</small>
      </li>`)}</ul>` : html`<div class="empty">No submissions yet.</div>`}
    </section>`);
}
