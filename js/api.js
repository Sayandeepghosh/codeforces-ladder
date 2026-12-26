// Codeforces public API (no key required). The limit is one call per two seconds.
const BASE = 'https://codeforces.com/api/';
const GAP_MS = 2100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let queue = Promise.resolve();
let lastCall = 0;

export function api(method, params = {}) {
  const run = async () => {
    for (let attempt = 1; ; attempt++) {
      await sleep(Math.max(0, lastCall + GAP_MS - Date.now()));
      lastCall = Date.now();
      let body;
      try {
        const res = await fetch(`${BASE}${method}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(30000) });
        body = await res.json();
      } catch {
        if (attempt < 3) continue;
        throw new Error('Could not reach Codeforces. It may be down or blocked on your network.');
      }
      if (body.status === 'OK') return body.result;
      if (/limit exceeded/i.test(body.comment) && attempt < 4) continue;
      throw new Error(body.comment || 'Codeforces API error');
    }
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}
