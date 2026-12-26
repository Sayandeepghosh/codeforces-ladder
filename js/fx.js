// Decorative motion. Nothing here is needed for the app to work.
import { nf } from './ui.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)');

function dust() {
  const host = document.querySelector('.dust');
  const count = innerWidth < 700 ? 12 : 30;
  for (let i = 0; i < count; i++) {
    const mote = document.createElement('i');
    const size = 1.5 + Math.random() * 2.5;
    const duration = 12 + Math.random() * 18;
    mote.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;--x:${(Math.random() - 0.5) * 160}px;animation-duration:${duration}s;animation-delay:${-Math.random() * duration}s`;
    host.append(mote);
  }
}

/* The highlight that slides between navigation links. */
export function moveInk() {
  const ink = document.querySelector('.nav-ink');
  const active = document.querySelector('nav a.active');
  if (!active) return;
  ink.style.width = `${active.offsetWidth}px`;
  ink.style.height = `${active.offsetHeight}px`;
  ink.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
}

function countUp(el) {
  const target = Number(el.dataset.count);
  if (!target) return;
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 1100);
    el.textContent = nf.format(Math.round(target * (1 - (1 - t) ** 3)));
    if (t < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  el.textContent = '0';
  requestAnimationFrame(tick);
}

const onScroll = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    onScroll.unobserve(target);
    target.classList.add('shown');
    // Drop the classes afterwards so hover transforms work normally.
    setTimeout(() => target.classList.remove('reveal', 'shown'), 700);
  }
}, { threshold: 0.05 });

let fresh = false;
let timer = 0;

export function navigated(view) {
  fresh = true;
  clearTimeout(timer);
  view.classList.remove('enter');
  onScroll.disconnect();
  moveInk();
}

/** Call after every render. Plays the entrance once per navigation, when real content has arrived. */
export function rendered(view) {
  if (!fresh || view.querySelector('.skeleton')) return;
  fresh = false;
  if (reduced()) return;
  view.classList.add('enter');
  timer = setTimeout(() => view.classList.remove('enter'), 2200);
  view.querySelectorAll('[data-count]').forEach(countUp);
  for (const card of view.querySelectorAll('.card')) {
    if (card.getBoundingClientRect().top < innerHeight) continue;
    card.classList.add('reveal');
    onScroll.observe(card);
  }
}

export function initFx() {
  if (!reduced()) dust();

  // Cards light up under the pointer, and ladder cards tilt towards it.
  let frame = 0;
  document.addEventListener('pointermove', (e) => {
    if (frame || !finePointer.matches) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const card = e.target.closest?.('.card');
      if (!card) return;
      const box = card.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);
      if (card.classList.contains('ladder')) {
        card.style.setProperty('--rx', `${(0.5 - y / box.height) * 10}deg`);
        card.style.setProperty('--ry', `${(x / box.width - 0.5) * 10}deg`);
      }
    });
  }, { passive: true });

  document.addEventListener('pointerdown', (e) => {
    const button = e.target.closest?.('.btn, button.chip');
    if (!button || button.disabled || reduced()) return;
    const box = button.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.cssText = `left:${e.clientX - box.left}px;top:${e.clientY - box.top}px`;
    ripple.addEventListener('animationend', () => ripple.remove());
    button.append(ripple);
  });

  addEventListener('resize', moveInk);
  document.fonts.ready.then(moveInk);
}
