import { VERDICTS, keyOf } from '../lib.js';
import { pollSubmissions, state, statusOf, toggleSaved } from '../state.js';
import { $, confetti, copyText, html, mount, nf, problemUrl, statusDot, submitUrl, toast } from '../ui.js';
import { load, remove, save } from '../store.js';
import { bridgeReady, fetchStatement, stageSubmission } from '../bridge.js';
import { renderStatement } from '../statement.js';
import { LANGUAGES, createEditor, templateFor } from '../editor.js';
import { cap, setKeys } from '../keys.js';
import { robot, say, setMood } from '../robot.js';
import { surge } from '../circuit.js';
import { onLadder } from './climb.js';

let session = null;

export function leave() {
  if (!session) return;
  clearTimeout(session.poller);
  session = null;
}

function history() {
  const { problem } = session;
  const mine = state.submissions.filter((s) => keyOf(s.contestId, s.index) === problem.key).slice(0, 6);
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

function speak(mood, line) {
  setMood($('#coach .bot'), mood);
  say($('#say'), line);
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
  panel.textContent = 'Listening for your verdict…';
  speak('think', 'Waiting for Codeforces to judge it…');
  const tick = async () => {
    if (session !== mine) return;
    try {
      const latest = await pollSubmissions();
      if (session !== mine) return;
      const sub = latest.find((s) => s.id > (since ?? 0) && s.t >= notBefore && keyOf(s.contestId, s.index) === mine.problem.key);
      if (sub && sub.v !== 'TESTING') {
        const ok = sub.v === 'OK';
        const where = sub.v === 'COMPILATION_ERROR' ? '' : ` on test ${sub.passed + 1}`;
        panel.className = `live ${ok ? 'ok' : 'no'}`;
        panel.textContent = ok ? `ACCEPTED · ${sub.ms} ms` : `${VERDICTS[sub.v] || sub.v}${where}`;
        speak(ok ? 'happy' : 'sad', ok
          ? onLadder(mine.problem.key) ? 'Accepted! Press Escape and watch me climb.' : 'Accepted! Clean work.'
          : `${VERDICTS[sub.v] || sub.v}${where}. Check the edge cases and go again.`);
        if (ok) {
          confetti();
          surge(30);
        }
        return;
      }
      if (sub) panel.textContent = `Testing, ${sub.passed} tests passed…`;
    } catch { /* transient API error: try again */ }
    if (++tries < 75) mine.poller = setTimeout(tick, 4000);
    else panel.textContent = 'Stopped listening. Press V to check again.';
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
    ${robot('sad')}
    <p>${message}</p>
    <button class="btn" data-side>${cap('o')} open it beside this window</button>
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
    setKeys([{ key: 'Escape', label: 'back', run: () => { location.hash = '#/problems'; } }]);
    return mount(el, state.problems.length
      ? html`<p class="lead">Problem ${key} isn't in the public problemset. <a href="#/problems">Browse problems</a></p>`
      : html`<p class="lead">Loading…</p>`);
  }
  const ladder = state.ladders.find((l) => l.id === query.get('ladder'));
  const back = ladder ? `#/ladder/${ladder.id}` : onLadder(key) ? '#/' : '#/problems';
  let lang = load('lang', 'cpp23');
  if (!LANGUAGES[lang]) lang = 'cpp23';
  const draftKey = () => `draft:${problem.key}:${lang}`;
  const template = () => load(`template:${lang}`, templateFor(lang));

  mount(el, html`
    <header class="page-head solve-head">
      <div>
        <div class="readout"><span id="status">${statusDot(statusOf(problem.key))}</span> ${problem.contestId}${problem.index} · rated ${problem.rating || '?'} · ${nf.format(problem.solvedCount)} solved
          <details class="spoiler"><summary>topics</summary>${problem.tags.join(', ') || 'none'}</details></div>
        <h1 class="display">${problem.name}</h1>
      </div>
      <div class="talk" id="coach">${robot('idle', 'mini')}<p class="say" id="say"></p></div>
    </header>
    <div class="workbench">
      <section class="pane"><div id="statement" class="statement" tabindex="0" aria-label="Problem statement"></div></section>
      <section class="pane">
        <div class="pane-head">
          <span class="readout">${cap('i')} write · ${cap('Escape')} stop writing</span>
          <button class="chip" id="lang">${cap('l')} <span>${LANGUAGES[lang]}</span></button>
        </div>
        <div id="editor" class="editor"></div>
        <div class="submit-bar">
          <span class="quiet">Ctrl + Enter submits from the editor</span>
          <button class="btn" id="submit">${cap('s')} Submit</button>
        </div>
        <div id="live" class="live" role="status" hidden></div>
      </section>
    </div>
    <div class="columns">
      <section><h2>Notes ${cap('m')}</h2><textarea id="notes" rows="4" placeholder="The idea, the mistake, what to remember">${load(`note:${problem.key}`, '')}</textarea></section>
      <section><h2>Attempts</h2><div id="history"></div></section>
    </div>`);

  session = { problem, poller: 0 };
  mount($('#history', el), history());
  say($('#say', el), 'Press I to start writing. Escape brings your shortcuts back.');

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
    // Both must start inside the key press so the browser allows them.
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

  const side = () => {
    const width = Math.round(screen.availWidth / 2);
    window.open(problemUrl(problem), 'll-statement', `popup,width=${width},height=${screen.availHeight},left=0,top=0`);
  };
  const nextLanguage = () => {
    const list = Object.keys(LANGUAGES);
    lang = list[(list.indexOf(lang) + 1) % list.length];
    save('lang', lang);
    $('#lang span', el).textContent = LANGUAGES[lang];
    editor.setLanguage(lang);
    editor.value = load(draftKey(), template());
  };

  setKeys([
    { key: 'i', label: 'write code', hidden: true, run: () => editor.focus() },
    { key: 'Enter', label: 'write code', hidden: true, run: () => editor.focus() },
    { key: 's', label: 'submit', run: submit },
    { key: 'l', label: 'language', hidden: true, run: nextLanguage },
    { key: 'v', label: 'verdict', run: () => (state.handle ? watch(null) : toast('Add your handle first')) },
    { key: 'o', label: 'statement window', run: side },
    { key: 'c', label: 'copy code', run: async () => toast((await copyText(editor.value)) ? 'Copied' : 'Could not copy') },
    { key: 'm', label: 'notes', hidden: true, run: () => $('#notes', el).focus() },
    { key: 'p', label: 'save', run: () => toast(toggleSaved(problem.key) ? 'Saved for later' : 'Removed from saved') },
    { key: 'w', label: 'save template', run: () => {
      save(`template:${lang}`, editor.value);
      toast(`Saved as your ${LANGUAGES[lang]} template`);
    } },
    { key: 'z', label: 'reset code', run: () => {
      if (confirm('Replace your code with the template?')) editor.value = template();
    } },
    { key: 'Escape', label: 'back', run: () => { location.hash = back; } },
  ]);

  $('#submit', el).addEventListener('click', submit);
  $('#lang', el).addEventListener('click', nextLanguage);
  $('#notes', el).addEventListener('input', (e) => save(`note:${problem.key}`, e.target.value));
  $('.workbench', el).addEventListener('click', (e) => { if (e.target.closest('[data-side]')) side(); });

  loadStatement(el);
}
