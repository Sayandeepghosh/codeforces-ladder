// Tutorials: a lesson list by rank, and an interactive lesson screen.
import { LESSONS, TIERS, nextLesson, tierFor } from '../lessons/index.js';
import { filterProblems, sortProblems } from '../lib.js';
import { ctx, state } from '../state.js';
import { $, confetti, copyText, html, mount, problemRows, toast } from '../ui.js';
import { load, save } from '../store.js';
import { cap, setKeys } from '../keys.js';
import { robot, say, setMood } from '../robot.js';
import { highlight } from '../editor.js';
import { VIZ } from '../viz.js';

let session = null;

export function leave() {
  if (session) clearInterval(session.player);
  session = null;
}

const learned = () => new Set(load('learned', []));
const open = (id) => () => { location.hash = id ? `#/learn/${id}` : '#/learn'; };

/* ---------- List ---------- */
export function renderList(el) {
  leave();
  const done = learned();
  const rating = state.user?.rating || 0;
  const next = nextLesson(rating, done);

  mount(el, html`
    <header class="page-head">
      <div><p class="readout">${cap('j')} ${cap('k')} move · ${cap('Enter')} open</p><h1 class="display">Learn</h1></div>
      <div class="talk">${robot('idle', 'mini')}<p class="say" id="say"></p></div>
    </header>
    ${TIERS.map((tier, t) => {
      const lessons = LESSONS.filter((l) => l.tier === t);
      const finished = lessons.filter((l) => done.has(l.id)).length;
      return html`<section class="tier">
        <h2>${tier.name} <span class="count">${finished}/${lessons.length}</span>${state.user && t === tierFor(rating) && html` <span class="tag">you are here</span>`}</h2>
        <ol class="syllabus">${lessons.map((l) => html`<li><a data-item data-key="${l.id}" class="${done.has(l.id) ? 'done' : ''}" href="#/learn/${l.id}">
          <b>${done.has(l.id) ? '✓' : LESSONS.indexOf(l) + 1}</b>
          <span><strong>${l.title}</strong><small>${l.hook}</small></span>
        </a></li>`)}</ol>
      </section>`;
    })}`);

  say($('#say', el), next
    ? `${done.size} of ${LESSONS.length} lessons done. Press R and I will open “${next.title}”.`
    : 'Every lesson complete. Now go and climb.');
  setKeys([{ key: 'r', label: 'recommended lesson', run: () => { if (next) open(next.id)(); } }]);
}

/* ---------- One lesson ---------- */
function drawFrame() {
  const { el, frames, at } = session;
  const frame = frames[at];
  const stage = $('#stage', el);
  if (frame.rows) {
    mount(stage, frame.rows.map((r) => html`<div class="strip ${r.span ? 'spanned' : ''}" style="--span:${r.span || 1}"><span class="strip-name">${r.label}</span>${r.cells.map((c) => html`<i class="cell ${c.s}">${c.v}</i>`)}</div>`));
  } else {
    const { nodes, edges, directed } = frame.graph;
    mount(stage, html`<svg class="graph" viewBox="0 -2 100 66" role="img" aria-label="${frame.note}">
      <defs><marker id="arrow" viewBox="0 0 6 6" refX="5" refY="3" markerUnits="userSpaceOnUse" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L6 3L0 6z"/></marker></defs>
      ${edges.map((e) => {
        const a = nodes[e.a];
        const b = nodes[e.b];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const cut = 5.2 / length;
        const x = (t) => a.x + (b.x - a.x) * t;
        const y = (t) => a.y + (b.y - a.y) * t;
        return html`<line class="edge ${e.s}" x1="${x(cut)}" y1="${y(cut)}" x2="${x(1 - cut)}" y2="${y(1 - cut)}" ${directed ? html`marker-end="url(#arrow)"` : ''}/>
          ${e.label !== '' && html`<text class="weight" x="${x(0.5)}" y="${y(0.5) - 1}">${e.label}</text>`}`;
      })}
      ${nodes.map((n) => html`<g class="node ${n.s}"><circle cx="${n.x}" cy="${n.y}" r="5"/><text x="${n.x}" y="${n.y + 1.4}">${n.name}</text><text class="note" x="${n.x}" y="${n.y - 6}">${n.label}</text></g>`)}
    </svg>`);
  }
  $('#note', el).textContent = frame.note;
  $('#step', el).textContent = `step ${at + 1} / ${frames.length}`;
  $('#progress', el).style.width = `${(at / Math.max(1, frames.length - 1)) * 100}%`;
}

function pause() {
  clearInterval(session.player);
  session.player = 0;
  const button = $('#play span', session.el);
  if (button) button.textContent = 'play';
}

function step(delta) {
  pause();
  session.at = Math.min(session.frames.length - 1, Math.max(0, session.at + delta));
  drawFrame();
}

function play() {
  if (session.player) return pause();
  if (session.at >= session.frames.length - 1) session.at = 0;
  drawFrame();
  $('#play span', session.el).textContent = 'pause';
  session.player = setInterval(() => {
    if (session.at >= session.frames.length - 1) return pause();
    session.at++;
    drawFrame();
  }, 900);
}

function newInput() {
  pause();
  session.frames = VIZ[session.lesson.viz](Math.random);
  session.at = 0;
  drawFrame();
}

function quiz() {
  const { lesson, answers } = session;
  const current = answers.findIndex((a, i) => a !== lesson.quiz[i][2]);
  return lesson.quiz.map(([question, choices, correct, why], q) => {
    const picked = answers[q];
    const solved = picked === correct;
    return html`<div class="question ${solved ? 'solved' : ''}">
      <p>${question}</p>
      <div class="choices">${choices.map((choice, i) => html`<button class="chip ${picked === i ? (solved ? 'right' : 'wrong') : ''}" data-q="${q}" data-choice="${i}">
        ${q === current && cap('abc'[i])} ${choice}</button>`)}</div>
      ${solved && html`<p class="quiet">${why}</p>`}
    </div>`;
  });
}

function answer(q, choice) {
  const { lesson, answers, el } = session;
  if (q < 0 || choice >= lesson.quiz[q][1].length) return;
  answers[q] = choice;
  const right = choice === lesson.quiz[q][2];
  mount($('#quiz', el), quiz());
  const bot = $('#coach .bot', el);
  const complete = lesson.quiz.every(([, , correct], i) => answers[i] === correct);
  if (complete) {
    const done = learned();
    if (!done.has(lesson.id)) confetti();
    save('learned', [...done.add(lesson.id)]);
    setMood(bot, 'happy');
    say($('#say', el), 'Lesson complete. Press ] for the next one, or solve a problem below.');
  } else {
    setMood(bot, right ? 'happy' : 'sad');
    say($('#say', el), right ? 'Correct. Next question.' : 'Not that one. Read the idea again and try another letter.');
  }
}

function practice() {
  const [tag, min, max] = session.lesson.practice;
  if (!state.problems.length) return html`<p class="quiet">Loading problems…</p>`;
  const found = sortProblems(filterProblems(state.problems, { tags: [tag], min, max, status: 'todo' }, ctx), 'popular').slice(0, 5);
  return html`${problemRows(found)}<p class="quiet"><a href="#/problems?tags=${encodeURIComponent(tag)}&min=${min}&max=${max}">All ${tag} problems rated ${min}–${max}</a></p>`;
}

/** New catalog or submission data: refresh only the practice list, keeping quiz and animation. */
export function update(el, args) {
  if (!session || session.lesson.id !== args[0]) return renderLesson(el, args);
  mount($('#practice', el), practice());
}

export function renderLesson(el, [id]) {
  leave();
  const index = LESSONS.findIndex((l) => l.id === id);
  const lesson = LESSONS[index];
  if (!lesson) {
    setKeys([{ key: 'Escape', label: 'all lessons', run: open() }]);
    return mount(el, html`<p class="lead">That lesson doesn't exist. <a href="#/learn">All lessons</a></p>`);
  }
  const previous = LESSONS[index - 1];
  const next = LESSONS[index + 1];
  session = { el, lesson, frames: lesson.viz ? VIZ[lesson.viz](Math.random) : [], at: 0, player: 0, answers: Array(lesson.quiz.length).fill(null) };

  mount(el, html`
    <header class="page-head solve-head">
      <div><p class="readout">LESSON ${index + 1} / ${LESSONS.length} · ${TIERS[lesson.tier].name}${learned().has(id) ? ' · completed' : ''}</p><h1 class="display">${lesson.title}</h1></div>
      <div class="talk" id="coach">${robot('idle', 'mini')}<p class="say" id="say"></p></div>
    </header>

    <div class="lesson">
      <section class="idea">
        <h2>The idea</h2>
        ${lesson.text.map((t) => html`<p>${t}</p>`)}
        <dl class="specs">
          <div><dt>cost</dt><dd>${lesson.cost}</dd></div>
        </dl>
        <p class="trap"><b>Watch out</b> ${lesson.trap}</p>
      </section>
      <section class="code">
        <h2>Code <button class="chip" id="copy">${cap('y')} copy</button></h2>
        <pre tabindex="0"><code id="code"></code></pre>
      </section>
    </div>

    ${lesson.viz && html`<section class="player">
      <h2>Watch it run</h2>
      <div class="bar-track"><i id="progress"></i></div>
      <div id="stage" class="stage"></div>
      <p class="note" id="note" aria-live="polite"></p>
      <div class="controls">
        <button class="btn ghost" data-do="back">${cap('ArrowLeft')} back</button>
        <button class="btn ghost" data-do="play" id="play">${cap(' ')} <span>play</span></button>
        <button class="btn ghost" data-do="forward">${cap('ArrowRight')} step</button>
        <button class="btn ghost" data-do="new">${cap('n')} new input</button>
        <span class="readout" id="step"></span>
      </div>
    </section>`}

    <div class="columns">
      <section><h2>Check yourself</h2><div id="quiz">${quiz()}</div></section>
      <section><h2>Now solve</h2><div id="practice">${practice()}</div></section>
    </div>

    <nav class="turn">
      ${previous ? html`<a href="#/learn/${previous.id}">${cap('[')} ${previous.title}</a>` : html`<span></span>`}
      ${next && html`<a href="#/learn/${next.id}">${next.title} ${cap(']')}</a>`}
    </nav>`);

  $('#code', el).innerHTML = highlight(lesson.code, 'cpp');
  say($('#say', el), lesson.hook);
  if (lesson.viz) drawFrame();

  const copy = async () => toast((await copyText(lesson.code)) ? 'Code copied' : 'Could not copy');
  const actions = { back: () => step(-1), forward: () => step(1), play, new: newInput };
  $('#copy', el).addEventListener('click', copy);
  $('.player', el)?.addEventListener('click', (e) => {
    const button = e.target.closest('[data-do]');
    if (button) actions[button.dataset.do]();
  });
  $('#quiz', el).addEventListener('click', (e) => {
    const button = e.target.closest('[data-choice]');
    if (button) answer(Number(button.dataset.q), Number(button.dataset.choice));
  });

  const pending = () => lesson.quiz.findIndex(([, , correct], i) => session.answers[i] !== correct);
  setKeys([
    ...(lesson.viz ? [
      { key: 'ArrowLeft', label: 'back', hidden: true, run: actions.back },
      { key: 'ArrowRight', label: 'step', run: actions.forward },
      { key: ' ', label: 'play', run: play },
      { key: 'n', label: 'new input', run: newInput },
    ] : []),
    ...['a', 'b', 'c'].map((key, i) => ({ key, label: `answer ${key.toUpperCase()}`, hidden: true, run: () => answer(pending(), i) })),
    { key: 'y', label: 'copy code', run: copy },
    { key: '[', label: 'previous lesson', run: () => { if (previous) open(previous.id)(); } },
    { key: ']', label: 'next lesson', run: () => { if (next) open(next.id)(); } },
    { key: 'Escape', label: 'all lessons', run: open() },
  ]);
}
