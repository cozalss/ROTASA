import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadDeskSkin, DESK_STYLESHEET } from '../js/demo/desk-skin.js';

// A document with just enough DOM for the loader: a head that keeps links.
function fakeDocument() {
  const links = [];
  return {
    links,
    head: { append: (el) => links.push(el) },
    createElement: (tag) => ({ tag }),
    querySelector: (sel) => links.find((l) => sel === `link[href="${l.href}"]`) ?? null,
  };
}

describe('loadDeskSkin', () => {
  it('appends the desk stylesheet once', () => {
    const doc = fakeDocument();
    const first = loadDeskSkin(doc);
    const second = loadDeskSkin(doc);
    assert.equal(doc.links.length, 1);
    assert.equal(first, second);
    assert.equal(first.rel, 'stylesheet');
    assert.equal(first.href, DESK_STYLESHEET);
  });

  it('does nothing without a document', () => {
    assert.equal(loadDeskSkin(null), null);
  });
});

// Every selector of css/demo-desk.css must sit under body.is-demo, so the
// normal game (no ?demo) is never restyled by it.
function selectorsOf(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let depth = 0;
  let buf = '';
  let inKeyframes = -1;
  for (const ch of clean) {
    if (ch === '{') {
      const prelude = buf.trim();
      if (prelude.startsWith('@keyframes')) inKeyframes = depth;
      else if (!prelude.startsWith('@') && inKeyframes < 0) out.push(prelude);
      depth += 1;
      buf = '';
    } else if (ch === '}') {
      depth -= 1;
      if (depth === inKeyframes) inKeyframes = -1;
      buf = '';
    } else if (ch === ';') {
      buf = '';
    } else {
      buf += ch;
    }
  }
  return out;
}

// Splits a selector list on top-level commas only (not inside :is(...)).
function splitList(prelude) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of prelude) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

describe('css/demo-desk.css', () => {
  const css = readFileSync(new URL('../css/demo-desk.css', import.meta.url), 'utf8');
  const selectors = selectorsOf(css).flatMap(splitList);

  it('has rules', () => {
    assert.ok(selectors.length > 20);
  });

  it('scopes every selector to body.is-demo', () => {
    const loose = selectors.filter((s) => !/\bbody\.is-demo\b/.test(s));
    assert.deepEqual(loose, []);
  });

  it('switches the backdrop blur off on the lite graphics tier', () => {
    assert.match(css, /html\[data-gfx="lite"\] body\.is-demo \.app-shell \{[^}]*backdrop-filter: none/);
  });
});
