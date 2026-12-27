# LazyLadder

You type. I climb.

**Live:** https://sayandeepghosh.github.io/codeforces-ladder/

A keyboard-driven Codeforces trainer with a little climbing robot, UNIT-01. The robot follows simple rules; it is not an AI model.

- **Climb:** one problem at a time on a ladder to your next rank. Two rungs in every five drill your weakest topics.
- **Ladders** and **Problems:** fixed sets, plus search, filters and sorting
- **You:** skill radar, rating graph, activity and attempts
- **Learn:** 34 original lessons from Newbie to Grandmaster with step-by-step animations, quizzes, tested C++ and practice problems
- Code editor with drafts, templates, notes and live verdicts

## Keys

`1`-`5` switch screens, `:` or `Ctrl K` opens the command line, `?` lists every key, `J`/`K` move through lists. The bar at the bottom shows what works on the current screen.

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

[KaTeX](https://katex.org) (MIT) is vendored in `vendor/katex`. Chakra Petch and JetBrains Mono (SIL OFL) are in `vendor/fonts`.
