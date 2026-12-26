// Home: one target, and the robot climbing towards your goal.
import { buildPlan, dayKey, goalsFor, rankOf, statsOf, swapRung, topicProfile, weakSpots } from '../lib.js';
import { pollSubmissions, setHandle, state } from '../state.js';
import { $, $$, confetti, html, mount, nf, solveHref, toast } from '../ui.js';
import { load, save } from '../store.js';
import { cap, setKeys } from '../keys.js';
import { decode, robot, say, setMood } from '../robot.js';
import { surge } from '../circuit.js';
import { gauge } from '../charts.js';

const BELOW = 2;
const SHOWN = 7;

let shownKey = '';
let entered = false;
let revealed = false; // topics stay hidden until asked for

export function reset() {
  entered = false;
  revealed = false;
}

const slot = () => `plan:${state.handle.toLowerCase()}`;
const ready = () => state.user && state.synced && state.problems.length;

export const onLadder = (key) => Boolean(state.handle && load(slot())?.keys.includes(key));

/** Weak topics, from what you have solved compared with the problemset up to just above your level. */
export function analyse() {
  const solved = [...state.progress.solved].map((k) => state.byKey.get(k)).filter(Boolean);
  const ceiling = Math.max(1600, (state.user?.rating || 0) + 300);
  const profile = topicProfile(solved, state.problems.filter((p) => p.rating && p.rating <= ceiling));
  return { profile, focus: weakSpots(profile, solved.length), total: solved.length };
}

const makePlan = (goal, skipped) => buildPlan(state.problems, state.progress.solved, state.user.rating || 0, goal, Math.random, skipped, analyse().focus);

function currentPlan() {
  const rating = state.user.rating || 0;
  let plan = load(slot());
  const reached = plan && plan.goal <= 3500 && rating >= plan.goal;
  if (!plan || reached || !plan.keys.length || plan.keys.some((k) => !state.byKey.has(k))) {
    const goal = goalsFor(rating)[0][0];
    if (reached) toast(`You made it past ${plan.goal}. New goal: ${goal}.`);
    plan = makePlan(goal, plan?.skipped);
    save(slot(), plan);
  }
  return plan;
}

/** Sets the goal, or moves to the next one when called without a number. */
export function setGoal(goal) {
  if (!ready()) return toast('Your profile is still loading');
  const goals = goalsFor(state.user.rating || 0).map(([g]) => g);
  const plan = currentPlan();
  const next = goal ?? goals[(goals.indexOf(plan.goal) + 1) % goals.length];
  if (!goals.includes(next)) return toast(`Pick one of: ${goals.join(', ')}`, 'bad');
  save(slot(), makePlan(next, plan.skipped));
  if (!location.hash.replace(/^#\/?/, '')) render($('#view'));
  else location.hash = '#/';
}

const emptyRungs = () => html`<ol class="rungs demo">${[6, 5, 4, 3, 2, 1, 0].map((n) => html`<li style="--n:${n}"><span></span><i></i><span></span></li>`)}</ol>`;

function welcome(el) {
  mount(el, html`<div class="hello">
    <div class="hello-bot">${robot('idle', 'big')}</div>
    <div>
      <p class="readout">UNIT-01 // standing by</p>
      <h1 class="display">You type.<br>I climb.</h1>
      <p class="say" id="say"></p>
      <form id="handle-form" class="prompt">
        <label for="handle">&gt; handle</label>
        <input id="handle" name="handle" autocomplete="username" required maxlength="24" pattern="[A-Za-z0-9_.\\-]+" spellcheck="false">
        <button class="btn">${cap('Enter')} connect</button>
      </form>
      <p class="quiet">No password. I read your public Codeforces profile only. <a href="#/problems">Browse first</a></p>
    </div>
  </div>`);
  say($('#say', el), 'Give me your Codeforces handle. I will pick the problems; you write the code. No mouse needed.');
  $('#handle', el).focus();
  setKeys([]);

  $('#handle-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const bot = $('.bot', el);
    const handle = new FormData(e.target).get('handle').trim();
    setMood(bot, 'think');
    say($('#say', el), `Scanning for ${handle}…`);
    try {
      document.activeElement.blur();
      await setHandle(handle);
    } catch (error) {
      if (!bot.isConnected) return;
      setMood(bot, 'sad');
      say($('#say', el), error.message);
      $('#handle', el).select();
    }
  });
}

function loading(el) {
  mount(el, html`<div class="mission">
    <section class="target">
      <div class="talk">${robot(state.error ? 'sad' : 'think')}<p class="say" id="say"></p></div>
      <h1 class="display">${state.error ? 'Link lost.' : 'Building your ladder'}</h1>
      ${state.error && html`<p class="quiet"><a href="#/you">Check your handle</a></p>`}
    </section>
    <section class="shaft" aria-hidden="true">${emptyRungs()}</section>
  </div>`);
  say($('#say', el), state.error || `Reading everything ${state.handle} has solved, so you never get it twice…`);
  setKeys([]);
}

function lineFor({ rating, problem, plan, stats, today, climbed }) {
  if (climbed) return 'Accepted. I moved up. Here is your next target.';
  if (plan.focus?.some((t) => problem.tags.includes(t))) return 'This one trains a weak spot I found in your history. Press T if you want to know which.';
  if (stats.streak > 1 && !today) return `${stats.streak} day streak on the line. One accepted solution keeps it.`;
  if (today) return `${today} accepted today. Still warm. Keep going.`;
  if (!rating) return 'Unrated is just a starting line. We begin at 800.';
  return `Target locked, about ${problem.rating}. Press Enter when ready.`;
}

export function render(el) {
  const signature = () => [state.handle, ready() ? 'ok' : 'wait', state.error].join('|');
  if (!state.handle) {
    if (el.dataset.sig === 'welcome') return;
    el.dataset.sig = 'welcome';
    return welcome(el);
  }
  if (!ready()) {
    if (el.dataset.sig === signature()) return;
    el.dataset.sig = signature();
    return loading(el);
  }

  const plan = currentPlan();
  const { solved } = state.progress;
  const found = plan.keys.findIndex((k) => !solved.has(k));
  const at = found < 0 ? plan.keys.length : found;
  const problem = state.byKey.get(plan.keys[at]);
  const rating = state.user.rating || 0;
  const stats = statsOf(state.submissions);
  const today = stats.activity.get(dayKey(new Date())) || 0;

  const next = [signature(), plan.goal, plan.keys[at], at, rating, today, stats.streak].join('|');
  if (el.dataset.sig === next) return;
  el.dataset.sig = next;

  const climbed = plan.seen !== undefined && at > plan.seen;
  const start = Math.max(0, at - BELOW);
  const slid = climbed ? Math.min(3, start - Math.max(0, plan.seen - BELOW)) : 0;
  const changed = shownKey !== (problem?.key || '');
  shownKey = problem?.key || '';
  if (changed) revealed = false;
  if (plan.seen !== at) {
    plan.seen = at;
    save(slot(), plan);
  }

  const visible = plan.keys.slice(start, start + SHOWN).map((key, i) => ({ p: state.byKey.get(key), i: start + i })).reverse();
  const goalName = goalsFor(rating).find(([g]) => g === plan.goal)?.[1] || `${plan.goal}`;
  const floor = Math.max(0, goalsFor(0).filter(([g]) => g <= rating).at(-1)?.[0] ?? 0);
  const done = plan.goal <= 3500 ? (rating - floor) / (plan.goal - floor) : rating / 4000;

  mount(el, html`<div class="mission">
    <section class="target">
      <div class="talk">${robot(climbed ? 'happy' : 'idle', 'mini')}<p class="say" id="say"></p></div>
      ${problem ? html`
        <div class="frame">
          <p class="readout">TARGET ${String(at + 1).padStart(2, '0')} / ${plan.keys.length}</p>
          <h1 class="display" id="name">${problem.name}</h1>
          <dl class="specs">
            <div><dt>rating</dt><dd>${problem.rating}</dd></div>
            <div><dt>solved by</dt><dd>${nf.format(problem.solvedCount)}</dd></div>
            <div><dt>topics</dt><dd id="topics">${revealed ? problem.tags.join(', ') || 'none' : html`hidden ${cap('t')}`}</dd></div>
          </dl>
        </div>
        <div class="actions">
          <a class="btn big" href="${solveHref(problem)}">${cap('Enter')} Solve it</a>
          <button class="btn ghost" data-key="h">${cap('h')} too hard</button>
          <button class="btn ghost" data-key="e">${cap('e')} too easy</button>
          <button class="btn ghost" data-key="n">${cap('n')} another</button>
          <button class="btn ghost" data-key="c">${cap('c')} I solved it</button>
        </div>
      ` : html`
        <div class="frame"><p class="readout">LADDER COMPLETE</p><h1 class="display">All ${plan.keys.length} rungs cleared.</h1></div>
        <div class="actions"><button class="btn big" data-key="n">${cap('n')} Build the next one</button></div>
      `}
      <div class="goal">
        ${gauge(done, nf.format(rating), rankOf(rating).name)}
        <p>Goal <b>${goalName}${plan.goal <= 3500 ? ` · ${plan.goal}` : ''}</b> ${cap('g')}<br>
        <span class="quiet">${plan.goal <= 3500 && `${nf.format(plan.goal - rating)} points to go. `}${today ? `${today} accepted today.` : 'Nothing solved yet today.'}</span></p>
      </div>
    </section>

    <section class="shaft">
      <p class="summit">▲ ${goalName}</p>
      <div class="well"><ol class="rungs ${!entered ? 'fresh' : ''} ${slid ? 'slid' : ''}">${visible.map(({ p, i }) => {
        const kind = solved.has(p.key) ? 'done' : i === at ? 'here' : 'ahead';
        return html`<li class="${kind}" style="--n:${i - start}">
          <span class="level">${p.rating}</span>
          <i>${kind === 'here' && robot(climbed ? 'climb' : 'idle', 'rider')}</i>
          ${kind === 'ahead' ? html`<span class="name">${p.contestId}${p.index}</span>` : html`<a class="name" href="${solveHref(p)}">${p.name}</a>`}
        </li>`;
      })}</ol></div>
      <p class="ground">${start ? `${start} rungs below` : 'ground level'}</p>
    </section>
  </div>`);

  entered = true;
  if (slid) $('.rungs', el).style.setProperty('--slid', slid);
  if (problem) say($('#say', el), lineFor({ rating, problem, plan, stats, today, climbed }));
  else say($('#say', el), 'You cleared every rung. I am impressed, and I do not impress easily.');
  if (changed) decode($('#name', el));
  if (climbed) {
    confetti();
    surge(30);
  }

  const swap = (delta) => {
    save(slot(), swapRung(plan, at, problem, state.problems, solved, delta));
    render(el);
  };
  const check = async () => {
    setMood($('.talk .bot', el), 'think');
    say($('#say', el), 'Checking Codeforces…');
    try {
      await pollSubmissions();
      if (!state.progress.solved.has(problem.key)) {
        setMood($('.talk .bot', el), 'sad');
        say($('#say', el), 'No accepted submission for this target yet. You are close.');
      }
    } catch (error) {
      toast(error.message, 'bad');
    }
  };
  const reveal = () => {
    revealed = true;
    $('#topics', el).textContent = problem.tags.join(', ') || 'none';
    decode($('#topics', el));
  };
  const rebuild = () => {
    save(slot(), makePlan(plan.goal, plan.skipped));
    render(el);
  };

  const keys = problem ? [
    { key: 'Enter', label: 'solve', hidden: true, run: () => { location.hash = solveHref(problem); } },
    { key: 'h', label: 'too hard', hidden: true, run: () => swap(-100) },
    { key: 'e', label: 'too easy', hidden: true, run: () => swap(100) },
    { key: 'n', label: 'another', hidden: true, run: () => swap(0) },
    { key: 'c', label: 'check', hidden: true, run: check },
    { key: 't', label: 'topics', run: reveal },
    { key: 'g', label: 'next goal', run: () => setGoal() },
  ] : [
    { key: 'n', label: 'new ladder', hidden: true, run: rebuild },
    { key: 'g', label: 'next goal', run: () => setGoal() },
  ];
  setKeys(keys);
  $$('[data-key]', el).forEach((b) => b.addEventListener('click', () => keys.find((k) => k.key === b.dataset.key).run()));
}
