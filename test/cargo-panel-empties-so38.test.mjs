/* eslint-disable max-len, import/extensions -- dev tooling */
/* Standing order 38 of 2026-11-15, item 4: Cargo's emergency and smartULD pages, www's empty elements in the first panel
   as {spacer-N} paragraphs (delta-so38-cargo-panel-empties.txt), drawn in a panel by Cargo's theme as in running text
   (styles.css draws separators only in default content). The delta for DA's copies (paragraph-spacer-apply.mjs) and its
   data rows were deleted with standing order 55 (it wrote markers into DA copies); the theme's rule stays.
   Run: node --max-old-space-size=256 --test test/cargo-panel-empties-so38.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('the rule: a spacer paragraph in an accordion\'s panel has its height, Cargo only, at every width', () => {
  const css = fs.readFileSync(new URL('../styles/themes/cargo.css', import.meta.url), 'utf8');
  const sel = 'body.brand-cargo .accordion-columns-panel p.spacer {';
  const i = css.indexOf(sel);
  assert.ok(i > 0);
  assert.equal(css.slice(css.lastIndexOf('}', i), i).includes('@media'), false, 'not in a media query');
  const body = css.slice(i, css.indexOf('}', i));
  assert.match(body, /box-sizing: content-box;/);
  assert.match(body, /height: calc\(var\(--spacer-size, 25px\) \+ 1px\);/);
  assert.match(body, /margin: 0;/);
});
