// UNIT-01, the climbing robot. Scripted: it reacts to what you do, it is not an AI model.
import { raw } from './ui.js';

const ART = `
<g class="b-all">
  <g class="b-antenna"><path d="M60 22V10"/><circle class="b-bulb" cx="60" cy="8" r="3.5"/></g>
  <g class="b-arm b-arm-l"><path d="M36 66L20 74L18 92"/><path class="b-claw" d="M12 98l6-6 6 6"/></g>
  <g class="b-arm b-arm-r"><path d="M84 66l16 8 2 18"/><path class="b-claw" d="M96 98l6-6 6 6"/></g>
  <g class="b-leg b-leg-l"><path d="M48 100v18"/><path d="M38 124h18v-6H42z"/></g>
  <g class="b-leg b-leg-r"><path d="M72 100v18"/><path d="M82 124H64v-6h14z"/></g>
  <g class="b-torso">
    <path class="b-plate" d="M40 58h40l6 8v28l-8 8H42l-8-8V66z"/>
    <circle cx="60" cy="80" r="11"/>
    <path class="b-needle" d="M60 80V71"/>
    <path d="M42 66h8M70 66h8M46 96h28"/>
  </g>
  <g class="b-head">
    <path class="b-plate" d="M36 22h48l6 6v20l-6 6H36l-6-6V28z"/>
    <path class="b-visor" d="M38 30h44v16H38z"/>
    <g class="b-eyes"><rect x="46" y="34" width="8" height="8"/><rect x="66" y="34" width="8" height="8"/></g>
    <path d="M30 34h-5v8h5M90 34h5v8h-5"/>
  </g>
</g>`;

export const robot = (mood = 'idle', extra = '') => raw(`<svg class="bot ${mood} ${extra}" viewBox="0 0 120 130" aria-hidden="true">${ART}</svg>`);

export function setMood(svg, mood) {
  if (!svg) return;
  svg.classList.remove('idle', 'think', 'happy', 'sad', 'climb');
  void svg.getBoundingClientRect(); // restart the animation
  svg.classList.add(mood);
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const GLYPHS = '01<>[]{}/\\|=+*#ABCDEF';

/** Types a line into an element, one character at a time. */
export function say(el, text) {
  if (!el) return;
  clearInterval(el.typing);
  el.setAttribute('aria-label', text);
  if (reduced()) {
    el.textContent = text;
    return;
  }
  let i = 0;
  el.textContent = '';
  el.typing = setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length || !el.isConnected) clearInterval(el.typing);
  }, 24);
}

/** Text locks on from random glyphs, left to right. */
export function decode(el) {
  if (!el || reduced()) return;
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  const start = performance.now();
  const tick = (now) => {
    const done = Math.floor(((now - start) / 650) * text.length);
    el.textContent = done >= text.length ? text
      : [...text].map((c, i) => (i < done || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('');
    if (done < text.length && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
