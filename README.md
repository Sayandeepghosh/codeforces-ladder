# LazyLadder

Don't pick. Just climb.

**Live:** https://sayandeepghosh.github.io/codeforces-ladder/

- **Climb:** one problem at a time on a personal ladder from your rating to your next rank. Too hard or too easy? Swap it.
- **Ladders:** fixed A2OJ-style sets by rating, division and topic
- **Problems:** search and filter by rating, topic and status; sort by difficulty, popularity or age
- **You:** rating graph, activity, latest attempts, upcoming contests
- Code editor with drafts, templates, notes and live verdicts. `Ctrl K` jumps to any problem.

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

[KaTeX](https://katex.org) (MIT) is vendored in `vendor/katex`. Fraunces and JetBrains Mono (SIL OFL) are in `vendor/fonts`.
