// Small code editor: a transparent textarea over a highlighted copy, with line numbers.
export const LANGUAGES = {
  cpp23: 'C++23', cpp20: 'C++20', cpp17: 'C++17', python: 'Python 3', pypy: 'PyPy 3',
  java: 'Java 21', kotlin: 'Kotlin', rust: 'Rust', go: 'Go', js: 'JavaScript',
};

const family = (lang) => (lang.startsWith('cpp') ? 'cpp' : lang === 'pypy' ? 'python' : lang);

export const TEMPLATES = {
  cpp: `#include <bits/stdc++.h>
using namespace std;

void solve() {

}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int t = 1;
    cin >> t;
    while (t--) solve();
}
`,
  python: `import sys
input = sys.stdin.readline

def solve():
    pass

for _ in range(int(input())):
    solve()
`,
  java: `import java.util.*;
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int t = Integer.parseInt(in.readLine().trim());
        while (t-- > 0) {

        }
    }
}
`,
  kotlin: `fun main() {
    repeat(readln().toInt()) {

    }
}
`,
  rust: `use std::io::*;

fn main() {
    let mut s = String::new();
    stdin().read_to_string(&mut s).unwrap();
}
`,
  go: `package main

import (
    "bufio"
    . "fmt"
    "os"
)

func main() {
    in := bufio.NewReader(os.Stdin)
    var t int
    Fscan(in, &t)
    for ; t > 0; t-- {

    }
}
`,
  js: `const data = require('fs').readFileSync(0, 'utf8').split(/\\s+/);
`,
};

export const templateFor = (lang) => TEMPLATES[family(lang)];

const KEYWORDS = new Set(('alignas auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false final float for friend goto if inline int long mutable namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while ' +
  'and as assert async await def del elif except finally from global import in is lambda nonlocal not or pass raise with yield None True False self ' +
  'abstract extends implements instanceof interface package super synchronized throws boolean byte fun val var when object fn let mut impl pub use mod match trait loop where func chan defer go map range select type function').split(' '));

const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(^[ \t]*#[^\n]*)|\b(\d[\w.]*)\b|([A-Za-z_]\w*)/gm;
const PY_TOKEN = /(#[^\n]*)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|((?!))|\b(\d[\w.]*)\b|([A-Za-z_]\w*)/gm;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function highlight(code, lang) {
  let out = '';
  let last = 0;
  for (const m of code.matchAll(family(lang) === 'python' ? PY_TOKEN : TOKEN)) {
    const [text, comment, string, directive, number, word] = m;
    const kind = comment ? 'com' : string ? 'str' : directive ? 'pre' : number ? 'num' : KEYWORDS.has(word) ? 'kw' : code[m.index + text.length] === '(' ? 'fn' : '';
    out += esc(code.slice(last, m.index)) + (kind ? `<span class="tk-${kind}">${esc(text)}</span>` : esc(text));
    last = m.index + text.length;
  }
  return out + esc(code.slice(last));
}

export function createEditor(root, { value, lang, onChange, onSubmit }) {
  root.innerHTML = `<div class="ed-gutter" aria-hidden="true"></div><div class="ed-body"><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="Source code. Press Escape to leave the editor."></textarea></div>`;
  const gutter = root.querySelector('.ed-gutter');
  const pre = root.querySelector('pre');
  const area = root.querySelector('textarea');
  let language = lang;

  const paint = () => {
    pre.innerHTML = `${highlight(area.value, language)}\n`;
    gutter.textContent = Array.from({ length: area.value.split('\n').length }, (_, i) => i + 1).join('\n');
    sync();
  };
  const sync = () => {
    pre.style.transform = `translate(${-area.scrollLeft}px, ${-area.scrollTop}px)`;
    gutter.style.transform = `translateY(${-area.scrollTop}px)`;
  };
  // execCommand keeps the browser's undo history, unlike assigning to .value.
  const insert = (text) => {
    if (!document.execCommand('insertText', false, text)) {
      area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end');
      area.dispatchEvent(new Event('input'));
    }
  };

  area.value = value;
  area.addEventListener('input', () => { paint(); onChange(area.value); });
  area.addEventListener('scroll', sync);
  area.addEventListener('keydown', (e) => {
    // Escape hands the keyboard back to the page shortcuts.
    if (e.key === 'Escape') {
      e.preventDefault();
      area.blur();
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSubmit();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value: v } = area;
      const from = v.lastIndexOf('\n', a - 1) + 1;
      if (a === b && !e.shiftKey) insert('    ');
      else {
        const block = v.slice(from, b);
        const next = e.shiftKey ? block.replace(/^( {1,4}|\t)/gm, '') : block.replace(/^/gm, '    ');
        area.setSelectionRange(from, b);
        insert(next);
        area.setSelectionRange(from, from + next.length);
      }
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const before = area.value.slice(0, area.selectionStart);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      const indent = line.match(/^[ \t]*/)[0];
      insert(`\n${indent}${/[{:(\[]\s*$/.test(line) ? '    ' : ''}`);
    }
  });
  paint();

  return {
    focus: () => area.focus(),
    get value() { return area.value; },
    set value(v) { area.value = v; paint(); onChange(v); },
    setLanguage(l) { language = l; paint(); },
  };
}
