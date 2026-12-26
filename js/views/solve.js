import { keyOf } from '../lib.js';
import { pollSubmissions, state, statusOf } from '../state.js';
import { $, confetti, copyText, html, mount, nf, options, problemUrl, ratingBadge, saveButton, solveHref, statusDot, submitUrl, toast } from '../ui.js';
import { load, remove, save } from '../store.js';
import { bridgeReady, fetchStatement, stageSubmission } from '../bridge.js';
import { renderStatement } from '../statement.js';
import { LANGUAGES, createEditor, templateFor } from '../editor.js';
import { VERDICTS } from './dashboard.js';

let session = null; // the problem currently on screen

export function leave() {
  if (!session) return;
  clearInterval(session.clock);
  clearTimeout(session.poller);
  session = null;
}

function neighbours(problem, ladderId) {
  const ladder = state.ladders.find((l) => l.id === ladderId);
  if (!ladder) return {};
  const i = ladder.keys.indexOf(problem.key);
  if (i < 0) return {};
  return { ladder, i, prev: state.byKey.get(ladder.keys[i - 1]), next: state.byKey.get(ladder.keys[i + 1]) };
}

function history() {
  const { problem } = session;
  const mine = state.submissions.filter((s) => keyOf(s.contestId, s.index) === problem.key).slice(0, 8);
  if (!state.handle) return html`<div class="empty">Set your handle on the Home page to see verdicts here.</div>`;
  if (!mine.length) return html`<div class="empty">No submissions for this problem yet.</div>`;
  return html`<ul class="list subs">${mine.map((s) => html`<li>
    ${statusDot(s.v === 'OK' ? 'solved' : 'attempted')}
    <span class="verdict ${s.v === 'OK' ? 'ok' : s.v === 'TESTING' ? '' : 'no'}">${VERDICTS[s.v] || s.v}${s.v !== 'OK' && s.v !== 'TESTING' && s.v !== 'COMPILATION_ERROR' ? ` on test ${s.passed + 1}` : ''}</span>
    <small>${s.lang} · ${s.ms} ms · ${new Date(s.t * 1000).toLocaleString()}</small>
    <a href="https://codeforces.com/contest/${s.contestId}/submission/${s.id}" target="_blank" rel="noopener">view ↗</a>
  </li>`)}</ul>`;
}

export function update(el, args, query) {
  if (!session) return render(el, args, query);
  mount($('#history', el), history());
  mount($('#status', el), statusDot(statusOf(session.problem.key)));
}

/** After a submit, watch the API until a new verdict lands (up to ~5 minutes). */
function watch(since) {
  const mine = session;
  clearTimeout(mine.poller);
  const panel = $('#live');
  if (!state.handle) return;
  let tries = 0;
  const notBefore = since === null ? 0 : Date.now() / 1000 - 180;
  panel.hidden = false;
  panel.className = 'live waiting';
  panel.textContent = 'Waiting for your submission to reach Codeforces…';
  const tick = async () => {
    if (session !== mine) return;
    try {
      const latest = await pollSubmissions();
      if (session !== mine) return;
      const sub = latest.find((s) => s.id > (since ?? 0) && s.t >= notBefore && keyOf(s.contestId, s.index) === mine.problem.key);
      if (sub && sub.v !== 'TESTING') {
        const ok = sub.v === 'OK';
        panel.className = `live ${ok ? 'ok' : 'no'}`;
        panel.textContent = ok ? `Accepted · ${sub.ms} ms` : `${VERDICTS[sub.v] || sub.v}${sub.v === 'COMPILATION_ERROR' ? '' : ` on test ${sub.passed + 1}`}`;
        if (ok) confetti();
        return;
      }
      if (sub) panel.textContent = `Testing… ${sub.passed} tests passed`;
    } catch { /* transient API error: try again */ }
    if (++tries < 75) mine.poller = setTimeout(tick, 4000);
    else panel.textContent = 'Stopped watching. Press "Check verdict" to look again.';
  };
  mine.poller = setTimeout(tick, 3000);
}

async function loadStatement(el) {
  const mine = session;
  const { problem } = mine;
  const box = $('#statement', el);
  const show = (markup) => renderStatement(box, markup);
  const cacheKey = `st:${problem.key}`;
  const cached = load(cacheKey);
  if (cached) return show(cached);

  const fallback = (message) => mount(box, html`<div class="no-statement">
    <p>${message}</p>
    <button class="btn primary" data-side>Open statement side by side</button>
    <a class="btn" href="#/setup">Get inline statements</a>
  </div>`);

  // The helper announces itself a moment after the page loads.
  if (!bridgeReady()) await new Promise((r) => setTimeout(r, 400));
  if (session !== mine) return;
  if (!bridgeReady()) return fallback('Codeforces does not let other sites embed statements. Install the helper once and they appear right here.');
  mount(box, html`<div class="skeleton tall"></div>`);
  try {
    const markup = await fetchStatement(problem.contestId, problem.index);
    if (session !== mine) return;
    // Keep the newest 40 statements cached.
    const recent = [cacheKey, ...load('stRecent', []).filter((k) => k !== cacheKey)];
    recent.splice(40).forEach(remove);
    save('stRecent', recent);
    save(cacheKey, markup);
    show(markup);
  } catch (error) {
    if (session === mine) fallback(`Could not load the statement: ${error.message}. Open it once on Codeforces, then reload.`);
  }
}

export function render(el, [contestId, index], query) {
  leave();
  const key = keyOf(contestId, decodeURIComponent(index));
  const problem = state.byKey.get(key);
  if (!problem) {
    return mount(el, state.problems.length
      ? html`<div class="card empty">Problem ${key} is not in the public problemset. <a href="#/problems">Browse problems</a></div>`
      : html`<div class="skeleton tall"></div>`);
  }
  const ladderId = query.get('ladder');
  const { ladder, i, prev, next } = neighbours(problem, ladderId);
  let lang = load('lang', 'cpp23');
  if (!LANGUAGES[lang]) lang = 'cpp23';
  const draftKey = () => `draft:${problem.key}:${lang}`;
  const template = () => load(`template:${lang}`, templateFor(lang));

  mount(el, html`
    <header class="solve-head">
      <div>
        <a class="back" href="${ladder ? `#/ladder/${ladder.id}` : '#/problems'}">← ${ladder ? `${ladder.title} ladder · ${i + 1}/${ladder.keys.length}` : 'Problemset'}</a>
        <h1><span id="status">${statusDot(statusOf(problem.key))}</span> ${problem.contestId}${problem.index}. ${problem.name}</h1>
        <div class="meta">${ratingBadge(problem.rating)} <span class="muted">${nf.format(problem.solvedCount)} solved</span>
          <details class="spoiler"><summary>Show topics</summary>${problem.tags.map((t) => html`<span class="chip">${t}</span>`)}</details></div>
      </div>
      <div class="head-actions">
        <button class="btn" id="timer" title="Start or pause the timer">⏱ 00:00</button>
        ${saveButton(problem.key)}
        ${prev && html`<a class="btn" href="${solveHref(prev, ladderId)}">‹ Prev</a>`}
        ${next && html`<a class="btn" href="${solveHref(next, ladderId)}">Next ›</a>`}
        <button class="btn primary" data-surprise="0">Skip ⚡</button>
      </div>
    </header>
    <div class="workbench">
      <section class="card pane">
        <div class="pane-head"><h2>Statement</h2>
          <div><button class="chip" data-side>Side by side</button> <a class="chip" href="${problemUrl(problem)}" target="_blank" rel="noopener">Codeforces ↗</a></div></div>
        <div id="statement" class="statement"></div>
      </section>
      <section class="card pane">
        <div class="pane-head">
          <select id="lang" aria-label="Language">${options(Object.entries(LANGUAGES), lang)}</select>
          <div>
            <button class="chip" id="reset" title="Replace the code with your template">Reset</button>
            <button class="chip" id="set-template" title="Use the current code as the template for this language">Save as template</button>
            <button class="chip" id="copy">Copy</button>
          </div>
        </div>
        <div id="editor" class="editor"></div>
        <div class="submit-bar">
          <span class="muted">Ctrl + Enter</span>
          <button class="btn" id="check">Check verdict</button>
          <button class="btn primary" id="submit">Submit to Codeforces →</button>
        </div>
        <div id="live" class="live" role="status" hidden></div>
      </section>
    </div>
    <div class="grid two">
      <section class="card"><h2>Your submissions</h2><div id="history"></div></section>
      <section class="card"><h2>Notes</h2><textarea id="notes" rows="5" placeholder="Key idea, mistakes, things to revisit…">${load(`note:${problem.key}`, '')}</textarea></section>
    </div>`);

  session = { problem, seconds: load(`time:${problem.key}`, 0), clock: 0, poller: 0 };
  mount($('#history', el), history());

  const editor = createEditor($('#editor', el), {
    value: load(draftKey(), template()),
    lang,
    onChange: (code) => save(draftKey(), code),
    onSubmit: () => submit(),
  });

  const latestId = () => state.submissions.reduce((max, s) => Math.max(max, s.id), 0);

  async function submit() {
    const code = editor.value;
    if (!code.trim()) return toast('Write some code first', 'bad');
    const since = latestId();
    const helper = bridgeReady();
    // Both must start inside the click so the browser allows them.
    const copied = copyText(code);
    const staged = helper ? stageSubmission({ contestId: problem.contestId, index: problem.index, lang, code }) : null;
    const tab = window.open('about:blank', '_blank');
    try {
      await staged;
      if (helper) toast('Code is filled in on Codeforces. Press Submit there.');
      else toast((await copied) ? 'Code copied. Paste it on Codeforces and press Submit.' : 'Copy your code, then paste it on Codeforces.');
    } catch (error) {
      toast(`${error.message}. Paste your code manually.`, 'bad');
    }
    if (tab) {
      tab.opener = null;
      tab.location.replace(submitUrl(problem));
    } else toast('Allow pop-ups for this site to open Codeforces', 'bad');
    watch(since);
  }

  $('#submit', el).addEventListener('click', submit);
  $('#check', el).addEventListener('click', () => (state.handle ? watch(null) : toast('Set your handle on the Home page first')));
  $('#copy', el).addEventListener('click', async () => toast((await copyText(editor.value)) ? 'Copied' : 'Could not copy'));
  $('#reset', el).addEventListener('click', () => {
    if (confirm('Replace your code with the template?')) editor.value = template();
  });
  $('#set-template', el).addEventListener('click', () => {
    save(`template:${lang}`, editor.value);
    toast(`Saved as your ${LANGUAGES[lang]} template`);
  });
  $('#lang', el).addEventListener('change', (e) => {
    lang = e.target.value;
    save('lang', lang);
    editor.setLanguage(lang);
    editor.value = load(draftKey(), template());
  });
  $('#notes', el).addEventListener('input', (e) => save(`note:${problem.key}`, e.target.value));

  const timer = $('#timer', el);
  const paintTimer = () => {
    const s = session.seconds;
    const two = (n) => String(n).padStart(2, '0');
    timer.textContent = `${session.clock ? '⏸' : '⏱'} ${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  };
  timer.addEventListener('click', () => {
    if (session.clock) {
      clearInterval(session.clock);
      session.clock = 0;
    } else {
      session.clock = setInterval(() => {
        save(`time:${problem.key}`, ++session.seconds);
        paintTimer();
      }, 1000);
    }
    paintTimer();
  });
  paintTimer();

  el.querySelector('.workbench').addEventListener('click', (e) => {
    if (!e.target.closest('[data-side]')) return;
    const width = Math.round(screen.availWidth / 2);
    window.open(problemUrl(problem), 'll-statement', `popup,width=${width},height=${screen.availHeight},left=0,top=0`);
  });

  loadStatement(el);
}
