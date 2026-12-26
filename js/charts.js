import { RANKS, dayKey } from './lib.js';
import { html } from './ui.js';

const date = (t) => new Date(t * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function ratingChart(history) {
  if (!history.length) return html`<p class="quiet">No rated contests yet. Your graph appears after your first one.</p>`;
  const W = 800, H = 300, pad = { l: 42, r: 12, t: 12, b: 22 };
  const values = history.map((h) => h.newRating);
  const lo = Math.floor((Math.min(...values) - 100) / 100) * 100;
  const hi = Math.ceil((Math.max(...values) + 100) / 100) * 100;
  const t0 = history[0].ratingUpdateTimeSeconds;
  const span = history.at(-1).ratingUpdateTimeSeconds - t0;
  const x = (t) => pad.l + (span ? (t - t0) / span : 0.5) * (W - pad.l - pad.r);
  const y = (r) => pad.t + (1 - (r - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const points = history.map((h) => [x(h.ratingUpdateTimeSeconds), y(h.newRating)]);
  const line = points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('');

  let labelY = Infinity;
  const bands = RANKS.map((rank, i) => {
    const from = Math.max(lo, rank.min);
    const to = Math.min(hi, RANKS[i + 1]?.min ?? Infinity);
    const label = to > from && labelY - y(from) >= 13;
    if (label) labelY = y(from);
    return to > from
      ? html`<rect x="${pad.l}" width="${W - pad.l - pad.r}" y="${y(to)}" height="${y(from) - y(to)}" class="band" opacity="${i % 2 ? 0.07 : 0.025}"/>
             ${label && html`<text x="${pad.l - 6}" y="${y(from) + 3}" text-anchor="end">${from}</text>`}`
      : '';
  });

  return html`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating history">
    ${bands}
    <path class="chart-area" d="${line}L${points.at(-1)[0]},${H - pad.b}L${points[0][0]},${H - pad.b}Z"/>
    <path class="chart-line" d="${line}" pathLength="1"/>
    ${history.map((h, i) => {
      const delta = h.newRating - h.oldRating;
      return html`<circle cx="${points[i][0]}" cy="${points[i][1]}" r="3.5">
        <title>${h.contestName}
${h.newRating} (${delta >= 0 ? '+' : ''}${delta}), rank ${h.rank}
${date(h.ratingUpdateTimeSeconds)}</title></circle>`;
    })}
    <text x="${pad.l}" y="${H - 6}">${date(t0)}</text>
    <text x="${W - pad.r}" y="${H - 6}" text-anchor="end">${date(history.at(-1).ratingUpdateTimeSeconds)}</text>
  </svg>`;
}

export function heatmap(activity, now = new Date()) {
  const cells = [];
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - 52 * 7);
  for (let i = 0; ; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (d > now) break;
    const n = activity.get(dayKey(d)) || 0;
    const level = n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4;
    cells.push(html`<i class="l${level}" style="--col:${Math.floor(i / 7)}" title="${dayKey(d)}: ${n} accepted"></i>`);
  }
  return html`<div class="heat-scroll"><div class="heat">${cells}</div></div>`;
}

export function ratingBars(ratings) {
  if (!ratings.length) return html`<p class="quiet">Solve a rated problem to fill this in.</p>`;
  const max = Math.max(...ratings.map(([, n]) => n));
  return html`<div class="bars">${ratings.map(([r, n], i) => html`
    <a class="bar" style="--i:${i}" href="#/problems?min=${r}&max=${r}&status=solved" title="${n} solved at ${r}">
      <b>${n}</b><i style="height:${(n / max) * 100}%"></i><span>${r}</span>
    </a>`)}</div>`;
}

export function tagBars(tags) {
  if (!tags.length) return html`<p class="quiet">No solved problems yet.</p>`;
  const max = tags[0][1];
  return html`<div class="tagbars">${tags.slice(0, 10).map(([tag, n]) => html`
    <a href="#/problems?tags=${encodeURIComponent(tag)}&status=todo" title="Practise ${tag}">
      <span>${tag}</span><i><u style="width:${(n / max) * 100}%"></u></i><b>${n}</b>
    </a>`)}</div>`;
}
