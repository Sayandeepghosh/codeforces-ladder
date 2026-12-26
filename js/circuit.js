// Background circuit board. Traces are drawn once; only the pulses are redrawn.
const canvas = document.querySelector('#circuit');
const ctx = canvas?.getContext('2d');
const board = document.createElement('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const CELL = 40;
const FRAME = 1000 / 30;

let traces = [];
let pulses = [];
let width = 0;
let height = 0;
let last = 0;

const rand = (n) => Math.floor(Math.random() * n);

function trace() {
  let x = rand(Math.ceil(width / CELL)) * CELL;
  let y = rand(Math.ceil(height / CELL)) * CELL;
  const points = [[x, y]];
  let horizontal = Math.random() < 0.5;
  for (let i = 0; i < 2 + rand(4); i++) {
    const run = (1 + rand(5)) * CELL * (Math.random() < 0.5 ? -1 : 1);
    if (horizontal) x += run;
    else y += run;
    points.push([x, y]);
    horizontal = !horizontal;
  }
  const lengths = points.slice(1).map(([px, py], i) => Math.abs(px - points[i][0]) + Math.abs(py - points[i][1]));
  return { points, lengths, total: lengths.reduce((a, b) => a + b, 0) };
}

function at({ points, lengths }, distance) {
  for (let i = 0; i < lengths.length; i++) {
    if (distance <= lengths[i]) {
      const t = distance / lengths[i];
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
    }
    distance -= lengths[i];
  }
  return points.at(-1);
}

const spawn = (speed = 90 + rand(110)) => ({ trace: traces[rand(traces.length)], d: 0, speed });

function build() {
  const scale = Math.min(devicePixelRatio || 1, 1.5);
  width = innerWidth;
  height = innerHeight;
  for (const c of [canvas, board]) {
    c.width = width * scale;
    c.height = height * scale;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const b = board.getContext('2d');
  b.setTransform(scale, 0, 0, scale, 0, 0);
  traces = Array.from({ length: Math.round((width * height) / 45000) }, trace);
  b.strokeStyle = 'rgba(212,175,55,.08)';
  b.fillStyle = 'rgba(212,175,55,.18)';
  b.lineWidth = 1.5;
  for (const { points } of traces) {
    b.beginPath();
    points.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
    b.stroke();
    for (const [x, y] of [points[0], points.at(-1)]) b.fillRect(x - 3, y - 3, 6, 6);
  }
  pulses = Array.from({ length: width < 700 ? 5 : 12 }, () => spawn());
  draw(0);
}

function draw(seconds) {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(board, 0, 0, width, height);
  if (reduced.matches) return;
  pulses = pulses.filter((p) => p.d < p.trace.total || !p.burst);
  for (let i = 0; i < pulses.length; i++) {
    const p = pulses[i];
    p.d += p.speed * seconds;
    if (p.d >= p.trace.total && !p.burst) pulses[i] = spawn();
    // A short tail behind a bright head.
    for (let t = 0; t < 6; t++) {
      const [x, y] = at(pulses[i].trace, Math.max(0, pulses[i].d - t * 6));
      ctx.fillStyle = `rgba(247,224,138,${0.85 - t * 0.14})`;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < FRAME) return;
  const seconds = Math.min(0.1, (now - last) / 1000);
  last = now;
  draw(seconds);
}

/** A few fast pulses in answer to a key press. */
export function surge(count = 2) {
  if (!traces.length || reduced.matches || pulses.length > 60) return;
  for (let i = 0; i < count; i++) pulses.push({ ...spawn(520), burst: true });
}

if (ctx) {
  build();
  let timer = 0;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(build, 250);
  });
  requestAnimationFrame(loop);
}
