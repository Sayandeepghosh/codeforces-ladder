# LazyLadder · Codeforces practice

**[Start a ladder](https://sayandeepghosh.github.io/codeforces-ladder/) · [Browse 34 interactive lessons](https://sayandeepghosh.github.io/codeforces-ladder/#/learn) · [Try binary search](https://sayandeepghosh.github.io/codeforces-ladder/#/learn/binary)**

What should you solve next? Enter your Codeforces handle and LazyLadder builds a path toward your next rank. Two out of every five problems target your weakest topics. You can also explore the lessons without a handle.

## Try a lesson

Pick a topic, step through the animation with the arrow keys, then try the two quiz questions. Each lesson includes C++ code and a **Now solve** section with practice problems.

| Lesson | What to look for | Practice ratings |
| --- | --- | --- |
| [Prefix sums](https://sayandeepghosh.github.io/codeforces-ladder/#/learn/prefix) | Which two prefix totals give you the sum of a range? | 800–1200 |
| [Binary search](https://sayandeepghosh.github.io/codeforces-ladder/#/learn/binary) | When the middle value equals the target, why keep looking left? | 1000–1400 |
| [Dijkstra’s algorithm](https://sayandeepghosh.github.io/codeforces-ladder/#/learn/dijkstra) | Can a longer route with more edges cost less? | 1600–2100 |

If a lesson helped you solve a problem, [star LazyLadder](https://github.com/Sayandeepghosh/codeforces-ladder) to find it again or [suggest a lesson](https://github.com/Sayandeepghosh/codeforces-ladder/issues/new?title=Lesson%20idea%3A%20).

## Inside the trainer

A keyboard-driven Codeforces trainer with a little climbing robot, UNIT-01. The robot follows simple rules; it is not an AI model.

- **Climb:** one problem at a time on a ladder to your next rank. Two rungs in every five drill your weakest topics.
- **Ladders** and **Problems:** fixed sets, plus search, filters and sorting
- **You:** skill radar, rating graph, activity and attempts
- **Learn:** 34 original lessons from Newbie to Grandmaster with step-by-step animations, quizzes, tested C++ and practice problems
- Code editor with drafts, templates, notes and live verdicts

## Keys

Press `5` to open [Learn](https://sayandeepghosh.github.io/codeforces-ladder/#/learn), then `r` to try the recommended lesson.
Step through an animation with the arrow keys and press `n` to try a different input.

| Where | Keys | Action |
| --- | --- | --- |
| Navigation | `1` / `2` / `3` / `4` / `5` | Climb / Ladders / Problems / You / Learn |
| Navigation | `:` or `Ctrl+K` (`Cmd+K` on Mac) | Open the command line |
| Navigation | `?` | Show shortcuts |
| Lists | `j` / `k` or `↓` / `↑` | Move down / up |
| Lesson animation | `←` / `→` / `Space` | Step back / step forward / play |
| Lesson | `[` / `]` / `Esc` | Previous lesson / next lesson / all lessons |
| Lesson | `y` | Copy the C++ code |

If a text field has focus, press `Esc` to leave it before using single-key shortcuts.
On touch screens, tap the actions along the bottom of the screen.

## Submitting and statements

Codeforces has no submit API and does not allow its pages to be embedded. Install [Tampermonkey](https://www.tampermonkey.net/), then the
[helper userscript](https://sayandeepghosh.github.io/codeforces-ladder/lazyladder.user.js). It shows statements inside the site and fills
your code into the Codeforces submit form. You press Submit yourself.

Without the helper, the site copies your code and opens the submit page.

## Data and privacy

No server, no API key, no password. The site reads the public Codeforces API from your browser. Your handle, drafts, notes and saved
problems stay in `localStorage`.

### Where did my draft go?

If you can still see your code, copy it to a file before reloading or switching languages.

- Open the same problem and select the language you were using. Each language has its own draft for that problem. Notes are shared across languages.
- Use the same browser profile and site address. The hosted trainer and a local development server have separate storage.
- If the browser blocks storage or runs out of space, the editor can still accept changes that won't survive a reload.

## Develop

Plain HTML, CSS and ES modules with no build step.

`data/catalog.json` is a copy of the problem list that lets a first visit render without waiting on the Codeforces API. The site refreshes
from the live API afterwards. Update the copy with `npm run snapshot`.

```
npm test
python -m http.server 8000
```

[KaTeX](https://katex.org) (MIT) is vendored in `vendor/katex`. Chakra Petch and JetBrains Mono (SIL OFL) are in `vendor/fonts`.
