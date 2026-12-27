// The keyboard is the primary input. Every action on a screen is bound to a key.
import { $, $$, html, mount } from './ui.js';
import { surge } from './circuit.js';

const NAMES = { Enter: '⏎', Escape: 'esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ' ': 'space' };
export const keyName = (key) => NAMES[key] || key.toUpperCase();
export const cap = (key) => html`<kbd data-cap="${key}">${keyName(key)}</kbd>`;

let screen = [];
let global = [];

function paint() {
  const items = [...screen, ...global].filter((b) => !b.hidden);
  // The deck doubles as a button row for touch screens.
  mount($('#deck'), items.map((b) => html`<button data-run="${b.key}">${cap(b.key)}<span>${b.label}</span></button>`));
}

export function setKeys(list) {
  screen = list;
  paint();
}

export function flash(key) {
  for (const el of $$(`[data-cap="${CSS.escape(key)}"]`)) {
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
  }
}

const find = (key) => [...screen, ...global].find((b) => b.key.toLowerCase() === key.toLowerCase());

export function run(key) {
  const binding = find(key);
  if (!binding) return false;
  flash(binding.key);
  surge();
  binding.run();
  return true;
}

/** Moves focus along the list on screen, so Enter then opens the focused item. */
function move(delta) {
  const items = $$('#view [data-item]');
  if (!items.length) return false;
  const at = items.indexOf(document.activeElement);
  const next = items[at < 0 ? (delta > 0 ? 0 : items.length - 1) : Math.min(items.length - 1, Math.max(0, at + delta))];
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
  surge();
  return true;
}

export function initKeys(bindings, onCommand) {
  global = bindings;
  paint();

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || $('dialog[open]')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      return onCommand();
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.matches('input, textarea, select')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    const step = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key];
    if (step && move(step)) return e.preventDefault();
    // A focused link or button handles its own Enter.
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('a, button, summary')) return;
    if (run(e.key)) e.preventDefault();
  });

  $('#deck').addEventListener('click', (e) => {
    const button = e.target.closest('[data-run]');
    if (button) run(button.dataset.run);
  });
}
