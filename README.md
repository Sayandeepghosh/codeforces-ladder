# LazyLadder

Codeforces practice without hunting for problems.

**Live:** https://sayandeepghosh.github.io/codeforces-ladder/

- Dashboard with rating graph, activity heatmap, streak, topic and rating breakdowns, upcoming contests
- A2OJ-style ladders by rating, division and topic, generated from the live problemset
- Problemset with rating, topic, status and search filters; sort by easiest, hardest, most or least solved, newest, oldest
- One-click "give me a problem" at your level, plus a problem of the day
- Code editor with drafts, templates, notes, timer and live verdicts
- `Ctrl K` or `/` to jump to any problem

## Submitting and statements

Codeforces has no submit API and does not allow its pages to be embedded. Install [Tampermonkey](https://www.tampermonkey.net/), then the
[helper userscript](https://sayandeepghosh.github.io/codeforces-ladder/lazyladder.user.js). It shows statements inside the site and fills
your code into the Codeforces submit form. You press Submit yourself.

Without the helper, the site copies your code and opens the submit page.

## Data and privacy

No server, no API key, no password. The site reads the public Codeforces API from your browser. Your handle, drafts, notes and saved
problems stay in `localStorage`.

## Develop

Plain HTML, CSS and ES modules with no build step.

`data/catalog.json` is a copy of the problem list that lets a first visit render without waiting on the Codeforces API. The site refreshes
from the live API afterwards. Update the copy with `npm run snapshot`.

```
npm test
python -m http.server 8000
```

[KaTeX](https://katex.org) (MIT) is vendored in `vendor/katex`. Inter and JetBrains Mono (SIL OFL) are in `vendor/fonts`.
