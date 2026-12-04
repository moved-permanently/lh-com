/* eslint-disable max-len, import/no-extraneous-dependencies, import/extensions -- dev tooling; linkedom is a dev dependency */
/* Standing order 5 of 2026-11-11, item 1 (ema-cashub's row 2): www's empty paragraphs in running text.
   - (the delta for DA's copies, text-spacers-apply.mjs, was deleted with standing order 55: it wrote {spacer-N} markers
     into DA copies;)
   - the import (nbsp-guard.mjs emptyParagraphSpacers, Brussels): <p></p> and <p><br></p> between two text paragraphs;
   - the collapse keeps a spacer of 31 px or less between running text on a theme with textSpacers (Brussels only). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseHTML } from 'linkedom';
import { emptyParagraphSpacers } from '../tools/importer/nbsp-guard.mjs';
import { collapseHtml } from '../tools/importer/marker-collapse.mjs';
import { themeFor } from '../scripts/style-markers.js';

test('the import: an empty paragraph between two text paragraphs as {spacer-17}, an empty line as {spacer-40}', () => {
  const opts = { parse: parseHTML, emptySize: 17, brSize: 40 };
  const page = (inner) => `<html><body><div class="richtext">${inner}</div></body></html>`;
  assert.equal(emptyParagraphSpacers(page('<p>a</p><p></p><p>b</p>'), opts), page('<p>a</p><p>{spacer-17}</p><p>b</p>'));
  assert.equal(emptyParagraphSpacers(page('<p>a</p><p><br></p><ul><li>b</li></ul>'), opts), page('<p>a</p><p>{spacer-40}</p><ul><li>b</li></ul>'));
  // at a container's start or end, before a heading, in a panel, or without sizes: the snapshot as it is
  [page('<p></p><p>b</p>'), page('<p>a</p><p></p>'), page('<p>a</p><p></p><h2>b</h2>'),
    '<html><body><div class="accordion"><p>a</p><p></p><p>b</p></div></body></html>'].forEach((html) => {
    assert.equal(emptyParagraphSpacers(html, opts), html);
  });
  assert.equal(emptyParagraphSpacers(page('<p>a</p><p></p><p>b</p>'), { parse: parseHTML }), page('<p>a</p><p></p><p>b</p>'));
  // the Brussels import no longer calls it (token-free content, standing order 44; test/token-free-importers-so44)
  const src = fs.readFileSync(new URL('../tools/importer/brussels-import.mjs', import.meta.url), 'utf8');
  assert.equal(src.includes('emptyParagraphSpacers'), false);
});

test('the collapse keeps no small spacer between running text, on Brussels as on every brand (standing order 55: token-free)', () => {
  ['brussels', 'b2b', 'lufthansa'].forEach((brand) => assert.equal(Boolean(themeFor(brand).textSpacers), false, brand));
  const html = '<div><h1>T</h1><p>a</p><p>{spacer-17}</p><p>b</p><p>{spacer-17}</p><div class="cards"><div><div>c</div></div></div></div>';
  ['/be/en/x:brussels', '/de/en/x:lufthansa'].forEach((pb) => {
    const [path, brand] = pb.split(':');
    const once = collapseHtml(html, {
      path, brand, parse: parseHTML, force: true,
    }).html;
    assert.equal(once.includes('{spacer-'), false, brand);
    // lufthansa.com's near-value steps (standing order 59): a 17 px spacer is XS (16) as a Spacer block, no marker
    const between = brand === 'lufthansa' ? '<p>a</p><div class="spacer xs"><div><div></div></div></div><p>b</p>' : '<p>a</p><p>b</p>';
    assert.equal(once.includes(between), true, `${brand}: ${once.slice(0, 300)}`);
  });
});
