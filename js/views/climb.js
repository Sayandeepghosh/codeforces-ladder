// Home: one problem to solve, and the ladder it sits on.
import { buildPlan, dayKey, goalsFor, rankOf, statsOf, swapRung } from '../lib.js';
import { pollSubmissions, setHandle, state } from '../state.js';
import { $, $$, confetti, html, mount, nf, options, solveHref, toast } from '../ui.js';
import { load, save } from '../store.js';

const BELOW = 3;
const SHOWN = 9;

let shownKey = ''; // to animate only when the problem on offer changes
let entered = false;

/** Called on navigation, so the next render plays its entrance again. */
export function reset() {
  entered = false;
}

const slot = () => `plan:${state.handle.toLowerCase()}`;
const ready = () => state.user && state.synced && state.problems.length;

/** True if the problem is a rung on the current user's ladder. */
export const onLadder = (key) => Boolean(state.handle && load(slot())?.keys.includes(key));

function currentPlan() {
  const rating = state.user.rating || 0;
  let plan = load(slot());
  // Goals past the top of the problemset are never "reached".
  const reached = plan && plan.goal <= 3500 && rating >= plan.goal;
  if (!plan || reached || !plan.keys.length || plan.keys.some((k) => !state.byKey.has(k))) {
    const goal = goalsFor(rating)[0][0];
    if (reached) toast(`You made it past ${plan.goal}. New goal: ${goal}.`);
    plan = buildPlan(state.problems, state.progress.solved, rating, goal, Math.random, plan?.skipped);
    save(slot(), plan);
  }
  return plan;
}

const rails = (rungs, className = '') => html`<ol class="rungs ${className}">${rungs}</ol>`;

function welcome(el) {
  mount(el, html`<div class="climb">
    <section class="now welcome">
      <h1 class="display">Don't pick.<br>Just climb.</h1>
      <p class="lead">Tell me your Codeforces handle and I'll hand you one problem at a time, all the way to your next rank.</p>
      <form id="handle-form" class="inline-form">
        <input name="handle" placeholder="your handle" autocomplete="username" required maxlength="24" pattern="[A-Za-z0-9_.\\-]+" aria-label="Codeforces handle">
        <button class="btn">Start climbing</button>
      </form>
      <p class="quiet">No password. I only read your public profile. Or <a href="#/problems">look around first</a>.</p>
    </section>
    <div class="ladder demo" aria-hidden="true">${rails([8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => html`<li style="--n:${n}"><span></span><i></i><span></span></li>`))}</div>
  </div>`);

  $('#handle-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('button');
    const handle = new FormData(e.target).get('handle').trim();
    button.disabled = true;
    button.textContent = 'Checking…';
    try {
      await setHandle(handle);
    } catch (error) {
      toast(error.message, 'bad');
      button.disabled = false;
      button.textContent = 'Start climbing';
    }
  });
}

function loading(el) {
  mount(el, html`<div class="climb">
    <section class="now">
      <p class="kicker">${state.handle}</p>
      <h1 class="display">${state.error ? "Can't reach your profile." : 'Building your ladder…'}</h1>
      <p class="lead">${state.error || 'Reading what you have already solved, so you never get it twice.'}</p>
      ${state.error && html`<p class="quiet"><a href="#/you">Check your handle</a></p>`}
    </section>
    <div class="ladder loading-rungs" aria-hidden="true">${rails([8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => html`<li style="--n:${n}"><span></span><i></i><span></span></li>`))}</div>
  </div>`);
}

export function render(el) {
  const signature = () => [state.handle, ready() ? 'ok' : 'wait', state.error].join('|');
  if (!state.handle) {
    // Do not rebuild the form under someone who is typing in it.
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

  // Skip the redraw when nothing visible changed, so animations are not cut off.
  const next = [signature(), plan.goal, plan.keys[at], at, rating, today, stats.streak].join('|');
  if (el.dataset.sig === next) return;
  el.dataset.sig = next;

  const start = Math.max(0, at - BELOW);
  const climbed = plan.seen !== undefined && at > plan.seen;
  const slid = climbed ? Math.min(3, start - Math.max(0, plan.seen - BELOW)) : 0;
  const swapped = shownKey && problem && shownKey !== problem.key && !climbed;
  shownKey = problem?.key || '';
  if (plan.seen !== at) {
    plan.seen = at; // kept on the object so a later swap saves it too
    save(slot(), plan);
  }

  const visible = plan.keys.slice(start, start + SHOWN).map((key, i) => ({ p: state.byKey.get(key), i: start + i })).reverse();
  const goalName = goalsFor(rating).find(([g]) => g === plan.goal)?.[1] || `${plan.goal}`;
  const gap = Math.max(0, plan.goal - rating);

  mount(el, html`<div class="climb">
    <section class="now ${swapped ? 'swap' : ''}">
      ${problem ? html`
        <p class="kicker">Rung ${at + 1} of ${plan.keys.length}</p>
        <h1 class="display">${problem.name}</h1>
        <p class="lead">Rated ${problem.rating}. ${nf.format(problem.solvedCount)} people have solved it. Your turn.</p>
        <p class="cta"><a class="btn big" href="${solveHref(problem)}">Solve it</a></p>
        <p class="nudge">Not this one? <button class="link" data-swap="-100">Too hard</button><button class="link" data-swap="100">Too easy</button><button class="link" data-swap="0">Just another</button></p>
        <p class="nudge">Already solved it on Codeforces? <button class="link" id="check">Check now</button></p>
      ` : html`
        <p class="kicker">All ${plan.keys.length} rungs</p>
        <h1 class="display">You cleared the ladder.</h1>
        <p class="cta"><button class="btn big" id="rebuild">Build the next one</button></p>
      `}
      <div class="aim">
        <p>You're ${rating ? html`rated <b>${nf.format(rating)}</b>, ${rankOf(rating).name}` : html`<b>unrated</b>, so we start at 800`}. Climbing to
          <select id="goal" aria-label="Goal">${options(goalsFor(rating).map(([g, name]) => [g, g > 3500 ? name : `${name}, ${g}`]), plan.goal)}</select></p>
        <p class="quiet">${plan.goal <= 3500 && html`${nf.format(gap)} points to go. `}${today ? `${today} accepted today` : 'Nothing solved yet today'}${stats.streak > 1 ? `, ${stats.streak} days in a row` : ''}.</p>
      </div>
    </section>

    <div class="ladder">
      <p class="summit"><span>Goal: ${goalName}</span>${plan.goal <= 3500 && html`<b>${plan.goal}</b>`}</p>
      <div class="well">${rails(visible.map(({ p, i }) => {
        const kind = solved.has(p.key) ? 'done' : i === at ? 'here' : 'ahead';
        return html`<li class="${kind}" style="--n:${i - start}">
          <span class="level">${p.rating}</span><i></i>
          ${kind === 'ahead' ? html`<span class="name">${p.contestId}${p.index}</span>` : html`<a class="name" href="${solveHref(p)}">${p.name}</a>`}
        </li>`;
      }), `${!entered ? 'fresh' : ''} ${slid ? 'slid' : climbed ? 'hop' : ''}`)}</div>
      <p class="ground">${start ? `${start} rungs already behind you` : 'The ground'}</p>
    </div>
  </div>`);

  entered = true;
  if (slid) $('.rungs', el).style.setProperty('--slid', slid);
  if (climbed) confetti();

  const swap = (delta) => {
    save(slot(), swapRung(plan, at, problem, state.problems, solved, delta));
    render(el);
  };
  $$('[data-swap]', el).forEach((b) => b.addEventListener('click', () => swap(Number(b.dataset.swap))));
  $('#goal', el)?.addEventListener('change', (e) => {
    save(slot(), buildPlan(state.problems, solved, rating, Number(e.target.value), Math.random, plan.skipped));
    render(el);
  });
  $('#rebuild', el)?.addEventListener('click', () => {
    save(slot(), buildPlan(state.problems, solved, rating, plan.goal, Math.random, plan.skipped));
    render(el);
  });
  $('#check', el)?.addEventListener('click', async (e) => {
    e.target.textContent = 'Checking…';
    try {
      await pollSubmissions();
      if (!state.progress.solved.has(problem.key)) toast('No accepted submission for this one yet.');
    } catch (error) {
      toast(error.message, 'bad');
    }
    if (e.target.isConnected) e.target.textContent = 'Check now';
  });
}
