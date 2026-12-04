/* eslint-disable max-len, import/no-extraneous-dependencies, import/extensions -- dev tooling; linkedom is a dev dependency */
/* Standing order 8 of 2026-11-12, item 2 (rows-for-ema-test.md row 5): www.brusselsairlines.com's small separators
   (.separator .hr-no-layout, no line, 11 to 30 px) between a text component and the next headline: the heading 48 to
   51 px under the paragraph on www, 32 ours. The cleanup keeps such a separator as "{spacer-28}"; the collapse removed
   it (textSpacers wanted running text on both sides). On Brussels (the one theme with textSpacers) a run of 31 px or
   less between running text and the next heading now stays as one {spacer-N}; the same on a second run. A spacer after
   a heading, before a block, at a section's start, and on other brands: as before.
   Run: node --test test/brussels-heading-spacers-so8.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { collapseHtml } from '../tools/importer/marker-collapse.mjs';

const run = (html, brand = 'brussels') => collapseHtml(html, {
  path: '/be/en/contact/service-charges', brand, parse: parseHTML, force: true,
}).html;

test('Brussels: a small spacer between a paragraph and an H2, and a list and an H3, goes (standing order 55: token-free)', () => {
  const html = '<div><h1>Service charges</h1><p>Fees apply.</p><p>{spacer-28}</p><h2>Ticket service fee for other countries</h2><ul><li>One</li></ul><p>{spacer-28}</p><h3>Next</h3><p>Text</p></div>';
  const once = run(html);
  assert.ok(once.includes('<p>Fees apply.</p><h2'), 'paragraph -> H2: no marker');
  assert.ok(once.includes('</ul><h3'), 'list -> H3: no marker');
  assert.ok(!once.includes('{spacer-'), once.slice(0, 300));
});

test('Brussels: a run before a heading goes too', () => {
  const once = run('<div><p>Text</p><p>{spacer-11}</p><p>{spacer-17}</p><h2>H</h2><p>x</p></div>');
  assert.ok(once.includes('<p>Text</p><h2'), once.slice(0, 200));
});

test('Brussels: after a heading, before a block, at the section\'s start: removed as before', () => {
  const once = run('<div><p>{spacer-28}</p><h2>A</h2><p>{spacer-28}</p><h2>B</h2><p>t</p><p>{spacer-28}</p><div class="cards"><div><div>c</div></div></div></div>');
  assert.ok(!once.includes('{spacer-28}'), once.slice(0, 300));
});

test('other brands: a small spacer before a heading removed as before', () => {
  const html = '<div><h1>T</h1><p>Fees apply.</p><p>{spacer-28}</p><h2>H</h2><p>x</p></div>';
  ['lufthansa', 'austrian', 'b2b'].forEach((brand) => {
    assert.ok(!run(html, brand).includes('{spacer-28}'), brand);
  });
});
