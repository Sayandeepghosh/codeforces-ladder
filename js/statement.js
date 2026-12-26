// Renders Codeforces statement HTML. The input is untrusted, so nodes are rebuilt from an allowlist.
const ALLOWED = new Set(['DIV', 'P', 'SPAN', 'BR', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUB', 'SUP', 'PRE', 'CODE', 'TT',
  'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'CENTER', 'IMG', 'A', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE']);
const DROPPED = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON']);

function safeUrl(value) {
  try {
    const url = new URL(value, 'https://codeforces.com/');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href.replace(/^http:/, 'https:') : null;
  } catch {
    return null;
  }
}

function copy(source, target) {
  for (const node of source.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      target.append(node.textContent);
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const tag = node.nodeName.toUpperCase();
    if (DROPPED.has(tag)) continue;
    if (!ALLOWED.has(tag)) {
      copy(node, target);
      continue;
    }
    const el = document.createElement(tag);
    // Prefix classes so statement markup cannot pick up this app's styles.
    for (const name of node.classList) el.classList.add(`cf-${name}`);
    if (tag === 'IMG') {
      const src = safeUrl(node.getAttribute('src'));
      if (!src) continue;
      el.src = src;
      el.alt = node.getAttribute('alt') || 'Illustration';
    }
    if (tag === 'A') {
      const href = safeUrl(node.getAttribute('href'));
      if (href) Object.assign(el, { href, target: '_blank', rel: 'noopener noreferrer' });
    }
    for (const span of ['colspan', 'rowspan']) if (node.hasAttribute(span)) el.setAttribute(span, parseInt(node.getAttribute(span), 10) || 1);
    copy(node, el);
    target.append(el);
  }
}

// Codeforces marks TeX as $$$inline$$$ and $$$$$$display$$$$$$.
const TEX = /(\$\$\$\$\$\$[\s\S]+?\$\$\$\$\$\$|\$\$\$[\s\S]+?\$\$\$)/;

let katexReady;

function loadKatex() {
  katexReady ??= new Promise((resolve) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/katex/katex.min.css' });
    const script = Object.assign(document.createElement('script'), { src: 'vendor/katex/katex.min.js', onload: resolve });
    script.onerror = () => { katexReady = undefined; resolve(); };
    document.head.append(css, script);
  });
  return katexReady;
}

function renderMath(root) {
  if (!window.katex) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) if (walker.currentNode.textContent.includes('$$$')) texts.push(walker.currentNode);
  for (const text of texts) {
    const parts = text.textContent.split(TEX);
    text.replaceWith(...parts.map((part, i) => {
      if (i % 2 === 0) return part;
      const display = part.startsWith('$$$$$$');
      const cut = display ? 6 : 3;
      const span = document.createElement('span');
      window.katex.render(part.slice(cut, -cut), span, { displayMode: display, throwOnError: false, trust: false });
      return span;
    }));
  }
}

function addCopyButtons(root) {
  for (const pre of root.querySelectorAll('.cf-sample-test pre')) {
    const lines = [...pre.querySelectorAll('.cf-test-example-line')];
    let text = lines.length ? lines.map((l) => l.textContent).join('\n') : null;
    if (text === null) {
      const clone = pre.cloneNode(true);
      clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
      text = clone.textContent;
    }
    const button = document.createElement('button');
    button.className = 'chip copy-sample';
    button.textContent = 'Copy';
    button.addEventListener('click', async () => {
      await navigator.clipboard.writeText(`${text.trim()}\n`).catch(() => {});
      button.textContent = 'Copied';
    });
    pre.before(button);
  }
}

export function renderStatement(container, markup) {
  const parsed = new DOMParser().parseFromString(markup, 'text/html');
  const fragment = document.createDocumentFragment();
  copy(parsed.body, fragment);
  container.replaceChildren(fragment);
  addCopyButtons(container);
  if (markup.includes('$$$')) loadKatex().then(() => renderMath(container));
}
