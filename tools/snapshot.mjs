// Writes data/catalog.json so a first visit can show ladders and problems without waiting for the API.
// The site still refreshes from the live API afterwards. Run now and then: npm run snapshot
import { mkdir, writeFile } from 'node:fs/promises';
import { compactContests, compactProblems } from '../js/lib.js';

async function get(method) {
  const body = await (await fetch(`https://codeforces.com/api/${method}`)).json();
  if (body.status !== 'OK') throw new Error(`${method}: ${body.comment}`);
  return body.result;
}

const problems = compactProblems(await get('problemset.problems'));
await new Promise((r) => setTimeout(r, 2100)); // API rate limit
const contests = compactContests(await get('contest.list'));
const out = new URL('../data/', import.meta.url);
await mkdir(out, { recursive: true });
await writeFile(new URL('catalog.json', out), JSON.stringify({ problems, contests }));
console.log(`Saved ${problems.rows.length} problems and ${contests.list.length} contests`);
