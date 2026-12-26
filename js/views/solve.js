import { VERDICTS, keyOf } from '../lib.js';
import { pollSubmissions, state, statusOf } from '../state.js';
import { $, confetti, copyText, html, mount, nf, options, problemUrl, saveButton, statusDot, submitUrl, toast } from '../ui.js';
import { load, remove, save } from '../store.js';
import { bridgeReady, fetchStatement, stageSubmission } from '../bridge.js';
import { renderStatement } from '../statement.js';
import { LANGUAGES, createEditor, templateFor } from '../editor.js';
import { onLadder } from './climb.js';

let session = null; // the problem currently on screen

export function leave() {
  if (!session) return;
  clearTimeout(session.poller);
  session = null;
}

function history() {
  const { problem } = session;
  const mine = state.submissions.filter((s) => keyOf(s.contestId, s.index) === problem.key).slice(0, 8);
  if (!state.handle) return html`<p class="quiet">Add your handle to see verdicts here.</p>`;
  if (!mine.length) return html`<p class="quiet">No attempts yet.</p>`;
  return html`<ul class="lines">${mine.map((s) => html`<li>
    <span class="verdict ${s.v === 'OK' ? 'ok' : s.v === 'TESTING' ? '' : 'no'}">${VERDICTS[s.v] || s.v}${s.v !== 'OK' && s.v !== 'TESTING' && s.v !== 'COMPILATION_ERROR' ? ` on test ${s.passed + 1}` : ''}</span>
    <span class="quiet">${s.lang}, ${s.ms} ms, ${new Date(s.t * 1000).toLocaleDateString()}</span>
    <a href="https://codeforces.com/contest/${s.contestId}/submission/${s.id}" target="_blank" rel="noopener">View</a>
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
        mount(panel, ok
          ? html`Accepted in ${sub.ms} ms. ${onLadder(mine.problem.key) && html`<a href="#/">Climb to the next rung →</a>`}`
          : html`${VERDICTS[sub.v] || sub.v}${sub.v === 'COMPILATION_ERROR' ? '' : ` on test ${sub.passed + 1}`}. You've got this.`);
        if (ok) confetti();
        return;
      }
      if (sub) panel.textContent = `Testing, ${sub.passed} tests passed…`;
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
    <button class="btn" data-side>Open it beside this window</button>
    <a href="#/you">Show statements here instead</a>
  </div>`);

  // The helper announces itself a moment after the page loads.
  if (!bridgeReady()) await new Promise((r) => setTimeout(r, 400));
  if (session !== mine) return;
  if (!bridgeReady()) return fallback("Codeforces doesn't let other sites show its statements.");
  mount(box, html`<p class="quiet">Fetching the statement…</p>`);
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
      ? html`<p class="lead">Problem ${key} isn't in the public problemset. <a href="#/problems">Browse problems</a></p>`
      : html`<p class="lead">Loading…</p>`);
  }
  const ladder = state.ladders.find((l) => l.id === query.get('ladder'));
  const [backHref, backText] = ladder ? [`#/ladder/${ladder.id}`, `${ladder.title} ladder`]
    : onLadder(key) ? ['#/', 'Your ladder'] : ['#/problems', 'Problems'];
  let lang = load('lang', 'cpp23');
  if (!LANGUAGES[lang]) lang = 'cpp23';
  const draftKey = () => `draft:${problem.key}:${lang}`;
  const template = () => load(`template:${lang}`, templateFor(lang));

  mount(el, html`
    <header class="solve-head">
      <a class="back" href="${backHref}">← ${backText}</a>
      <h1 class="display">${problem.name}</h1>
      <div class="facts">
        <span id="status">${statusDot(statusOf(problem.key))}</span>
        <span>${problem.contestId}${problem.index}</span>
        <span>Rated ${problem.rating || '?'}</span>
        <span>${nf.format(problem.solvedCount)} solved</span>
        <details class="spoiler"><summary>Topics</summary>${problem.tags.join(', ') || 'none listed'}</details>
        ${saveButton(problem.key)}
        <a href="${problemUrl(problem)}" target="_blank" rel="noopener">Open on Codeforces</a>
      </div>
    </header>
    <div class="workbench">
      <section class="pane"><div id="statement" class="statement"></div></section>
      <section class="pane">
        <div class="pane-head">
          <select id="lang" aria-label="Language">${options(Object.entries(LANGUAGES), lang)}</select>
          <div class="tools">
            <button class="link" id="copy">Copy</button>
            <button class="link" id="reset" title="Replace the code with your template">Reset</button>
            <button class="link" id="set-template" title="Start every new problem from this code">Save as template</button>
          </div>
        </div>
        <div id="editor" class="editor"></div>
        <div class="submit-bar">
          <span class="quiet">Ctrl + Enter</span>
          <button class="link" id="check">Check verdict</button>
          <button class="btn" id="submit">Submit</button>
        </div>
        <div id="live" class="live" role="status" hidden></div>
      </section>
    </div>
    <details class="fold"><summary>Notes and past attempts</summary>
      <div class="columns">
        <section><h2>Notes</h2><textarea id="notes" rows="5" placeholder="The idea, the mistake, what to remember">${load(`note:${problem.key}`, '')}</textarea></section>
        <section><h2>Attempts</h2><div id="history"></div></section>
      </div>
    </details>`);

  session = { problem, poller: 0 };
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
      if (helper) toast('Your code is filled in on Codeforces. Press Submit there.');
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
  $('#check', el).addEventListener('click', () => (state.handle ? watch(null) : toast('Add your handle first')));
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
  el.querySelector('.workbench').addEventListener('click', (e) => {
    if (!e.target.closest('[data-side]')) return;
    const width = Math.round(screen.availWidth / 2);
    window.open(problemUrl(problem), 'll-statement', `popup,width=${width},height=${screen.availHeight},left=0,top=0`);
  });

  loadStatement(el);
}
