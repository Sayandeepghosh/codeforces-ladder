import { setHandle, state } from '../state.js';
import { $, html, mount, toast } from '../ui.js';
import { bridgeReady } from '../bridge.js';

export function render(el) {
  const ready = bridgeReady();
  mount(el, html`
    <header class="page-head"><div><h1>Setup</h1><p class="muted">A one-time, two-minute step for the smoothest experience.</p></div></header>
    <section class="card">
      <h2>Browser helper <span class="pill ${ready ? 'ok' : ''}">${ready ? 'Connected' : 'Not detected'}</span></h2>
      <p>Codeforces has no API for submitting and blocks other sites from embedding its pages. This small userscript runs in your own browser and:</p>
      <ul><li>shows problem statements inside LazyLadder,</li>
        <li>fills your code and language into the Codeforces submit form. You review it and press Submit.</li></ul>
      <p>It never sees your password and never submits by itself.</p>
      <ol class="steps">
        <li>Install the <a href="https://www.tampermonkey.net/" target="_blank" rel="noopener">Tampermonkey</a> extension. In Chrome or Edge, also enable <b>Allow User Scripts</b> (or Developer mode) for it on the extensions page.</li>
        <li><a class="btn primary" href="lazyladder.user.js">Install the LazyLadder helper</a></li>
        <li>Log in to <a href="https://codeforces.com/enter" target="_blank" rel="noopener">Codeforces</a>, then reload this page.</li>
      </ol>
      <p class="muted">Without it everything else works: your code is copied to the clipboard and the submit page opens for you.</p>
    </section>
    <section class="card">
      <h2>Your handle</h2>
      <form id="handle-form" class="handle-form">
        <input name="handle" value="${state.handle}" placeholder="Codeforces handle" maxlength="24" aria-label="Codeforces handle">
        <button class="btn primary">Save</button>
      </form>
      <p class="muted">Leave it empty to sign out of this browser. Drafts, notes and saved problems are stored only here.</p>
    </section>`);

  $('#handle-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await setHandle(new FormData(e.target).get('handle').trim());
      toast('Saved');
      location.hash = '#/';
    } catch (error) {
      toast(error.message, 'bad');
    }
  });
}
