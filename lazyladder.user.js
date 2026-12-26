// ==UserScript==
// @name         LazyLadder helper
// @namespace    https://sayandeepghosh.github.io/codeforces-ladder/
// @version      1.1.0
// @description  Shows Codeforces statements inside LazyLadder and fills your code into the submit form. Never submits for you.
// @match        https://sayandeepghosh.github.io/codeforces-ladder/*
// @match        https://codeforces.com/contest/*/submit*
// @updateURL    https://sayandeepghosh.github.io/codeforces-ladder/lazyladder.user.js
// @downloadURL  https://sayandeepghosh.github.io/codeforces-ladder/lazyladder.user.js
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      codeforces.com
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  const MAX_AGE_MS = 10 * 60 * 1000;
  // Matched against the option labels because Codeforces changes the numeric ids.
  const LANGUAGES = {
    cpp23: /G\+\+23/i, cpp20: /G\+\+20/i, cpp17: /G\+\+17/i,
    python: /^Python 3/i, pypy: /PyPy 3/i, java: /^Java 21/i,
    kotlin: /^Kotlin/i, rust: /^Rust/i, go: /^Go\b/i, js: /JavaScript|Node\.js/i,
  };

  const validProblem = (p) => p && Number.isInteger(p.contestId) && p.contestId > 0 && /^[A-Za-z0-9]{1,4}$/.test(p.index);

  if (location.hostname === 'codeforces.com') fillSubmitForm();
  else serveSite();

  /* ---------- On the LazyLadder site ---------- */
  function serveSite() {
    const reply = (id, body) => window.postMessage({ source: 'll-bridge', id, ...body }, location.origin);

    window.addEventListener('message', (e) => {
      if (e.origin !== location.origin || (e.source !== window && e.source !== unsafeWindow)) return;
      const { source, type, id, payload } = e.data || {};
      if (source !== 'll-site') return;
      if (!validProblem(payload)) return reply(id, { ok: false, error: 'Invalid problem' });

      if (type === 'submit') {
        if (typeof payload.code !== 'string' || !LANGUAGES[payload.lang]) return reply(id, { ok: false, error: 'Invalid submission' });
        GM_setValue('pending', { ...payload, at: Date.now() });
        reply(id, { ok: true });
      } else if (type === 'statement') {
        GM_xmlhttpRequest({
          method: 'GET',
          url: `https://codeforces.com/problemset/problem/${payload.contestId}/${payload.index}?locale=en`,
          timeout: 15000,
          onload: (res) => {
            const doc = new DOMParser().parseFromString(res.responseText, 'text/html');
            const statement = doc.querySelector('.problem-statement');
            reply(id, statement
              ? { ok: true, html: statement.outerHTML }
              : { ok: false, error: `Codeforces did not return the statement (HTTP ${res.status})` });
          },
          onerror: () => reply(id, { ok: false, error: 'Network error' }),
          ontimeout: () => reply(id, { ok: false, error: 'Codeforces timed out' }),
        });
      }
    });

    document.documentElement.dataset.llBridge = '1';
    window.dispatchEvent(new CustomEvent('ll-bridge-ready'));
  }

  /* ---------- On the Codeforces submit page ---------- */
  function fillSubmitForm() {
    const pending = GM_getValue('pending');
    if (!validProblem(pending) || Date.now() - pending.at > MAX_AGE_MS) return;
    const match = location.pathname.match(/^\/contest\/(\d+)\/submit(?:\/([A-Za-z0-9]+))?/);
    if (!match || Number(match[1]) !== pending.contestId || (match[2] && match[2] !== pending.index)) return;

    let tries = 0;
    const attempt = () => {
      const textarea = document.querySelector('#sourceCodeTextarea, textarea[name="source"]');
      const language = document.querySelector('select[name="programTypeId"]');
      if (!textarea || !language) {
        if (++tries < 40) setTimeout(attempt, 250);
        return;
      }

      const problem = document.querySelector('select[name="submittedProblemIndex"]');
      if (problem) change(problem, pending.index);

      // Last match wins: Codeforces lists newer compiler versions later.
      const option = [...language.options].filter((o) => LANGUAGES[pending.lang].test(o.textContent.trim())).pop();
      if (option) change(language, option.value);

      change(textarea, pending.code);
      // The page may show an Ace editor on top of the textarea; fill that too.
      try {
        if (document.querySelector('#editor.ace_editor')) unsafeWindow.ace.edit('editor').setValue(pending.code, -1);
      } catch { /* plain textarea only */ }

      GM_deleteValue('pending');
      banner(option
        ? 'LazyLadder filled in your code. Check it, then press Submit.'
        : 'LazyLadder filled in your code. Pick the language yourself, then press Submit.');
    };
    attempt();
  }

  function change(element, value) {
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function banner(text) {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;background:#d4af37;color:#140f02;padding:12px 20px;border-radius:10px;font:600 14px sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
    document.body.append(el);
    setTimeout(() => el.remove(), 8000);
  }
})();
