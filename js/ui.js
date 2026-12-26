import { isSaved, statusOf } from './state.js';

class Raw {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

export const raw = (s) => new Raw(String(s));

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Tagged template that escapes every interpolation unless it is itself `html`/`raw`. */
export function html(strings, ...values) {
  const part = (v) => {
    if (v instanceof Raw) return v.value;
    if (Array.isArray(v)) return v.map(part).join('');
    if (v === false || v === null || v === undefined) return '';
    return esc(v);
  };
  return new Raw(strings.reduce((out, s, i) => out + s + (i < values.length ? part(values[i]) : ''), ''));
}

// Lists are joined without the commas that String(array) would add.
export const mount = (el, content) => { el.innerHTML = [].concat(content).join(''); };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const problemUrl = (p) => `https://codeforces.com/problemset/problem/${p.contestId}/${encodeURIComponent(p.index)}`;
export const submitUrl = (p) => `https://codeforces.com/contest/${p.contestId}/submit/${encodeURIComponent(p.index)}`;
export const solveHref = (p, ladderId) => `#/solve/${p.contestId}/${encodeURIComponent(p.index)}${ladderId ? `?ladder=${encodeURIComponent(ladderId)}` : ''}`;

export const nf = new Intl.NumberFormat('en-US');

export const ratingBadge = (rating) =>
  html`<span class="badge">${rating || '?'}</span>`;

const STATUS_ICON = { solved: '✓', attempted: '~', todo: '' };
const STATUS_LABEL = { solved: 'Solved', attempted: 'Attempted', todo: 'Not tried' };

export const statusDot = (status) =>
  html`<span class="status ${status}" title="${STATUS_LABEL[status]}" aria-label="${STATUS_LABEL[status]}">${STATUS_ICON[status]}</span>`;

export const saveButton = (key) => {
  const on = isSaved(key);
  return html`<button class="icon-btn star ${on ? 'on' : ''}" data-save="${key}" title="${on ? 'Remove from saved' : 'Save for later'}" aria-pressed="${on}">${on ? '★' : '☆'}</button>`;
};

export function problemRows(list, { ladderId, showTags = false, numbered = 0 } = {}) {
  if (!list.length) return html`<p class="quiet empty">Nothing here. Try loosening the filters.</p>`;
  return html`<ul class="rows">${list.map((p, i) => {
    const status = statusOf(p.key);
    return html`<li class="row ${status}" style="--i:${Math.min(i, 20)}">
      ${statusDot(status)}
      <span class="pid">${numbered ? numbered + i : `${p.contestId}${p.index}`}</span>
      <a class="pname" data-item data-key="${p.key}" href="${solveHref(p, ladderId)}">
        <span>${p.name}</span>
        ${showTags && html`<small>${p.tags.join(' · ')}</small>`}
      </a>
      ${ratingBadge(p.rating)}
      <span class="solvers" title="Users who solved it">${nf.format(p.solvedCount)}</span>
      ${saveButton(p.key)}
      <a class="icon-btn" href="${problemUrl(p)}" target="_blank" rel="noopener" title="Open on Codeforces">↗</a>
    </li>`;
  })}</ul>`;
}

export const options = (entries, selected) =>
  entries.map(([value, label]) => html`<option value="${value}" ${String(value) === String(selected) ? raw('selected') : ''}>${label}</option>`);

export function toast(message, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 5000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#d4af37', '#efe6cc', '#8a701f'];
  for (let i = 0; i < 70; i++) {
    const bit = document.createElement('i');
    bit.className = 'confetti';
    bit.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % colors.length]};--x:${(Math.random() - 0.5) * 240}px;--d:${1.6 + Math.random() * 1.6}s;--delay:${Math.random() * 0.4}s`;
    bit.addEventListener('animationend', () => bit.remove());
    document.body.append(bit);
  }
}
