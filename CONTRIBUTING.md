# Contributing to LazyLadder

## Run a local copy

Fork the repository, clone your fork and open the project directory.
Use Node.js 24 with npm for the tests and Python 3 for the local server.
The app runs directly from the source files. No package install is needed.

```sh
npm test
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local trainer](http://127.0.0.1:8000/). On Windows, try
`py -3` in place of `python`. The optional userscript matches the hosted
site, so local testing exercises the experience without the helper.

## Choose a change

| Area | Start here | How to check it |
| --- | --- | --- |
| Ladder selection | `js/lib.js` | Add a small problem pool and pass a deterministic random function in `tests/lib.test.mjs`. |
| Lessons | `js/lessons/` and `js/viz.js` | Open [Learn](http://127.0.0.1:8000/#/learn), step through an example and try a new input. |
| Keyboard controls | `js/keys.js` and `js/views/` | Check the shortcut, its on-screen button and typing inside a text field. |
| Saved work | `js/store.js` | Extend `tests/store.test.mjs` and verify that a draft survives a reload. |

For C++ lesson edits, review the examples locally, then run
`npm run check:snippets` with `g++` installed. This compiles and runs the
lesson code. Run `npm test` again before submitting your changes.

## Send a pull request

Describe the problem, the change and the checks you ran. For a visual
change, include a screenshot or a short sequence of keys that reproduces
the behavior. Crop out private drafts, handles and notes.

For a bug report, include the browser, the screen and the shortest steps
that show the problem. For a ladder issue, a problem ID, rating and
expected next step are especially useful.
