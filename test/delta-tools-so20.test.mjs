/* eslint-disable max-len, import/extensions */
/* Standing order 20 (2026-11-13): the delta tools for DA's copies of this order's importer changes.
   - block-option-apply.mjs: Jump Links of www's ul.responsive lists get option stacked (test/jump-links-stacked-so20);
   (paragraph-spacer-apply.mjs, www's empty line as {spacer-56} into DA's copies, was deleted with standing order 55: it
   wrote markers into DA copies.)
   Each changes only what its row names, byte for byte otherwise; not found, twice or there already: no change.
   Run: node --max-old-space-size=256 --test test/delta-tools-so20.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBlockOption } from '../tools/importer/block-option-apply.mjs';

const jump = '<div class="jump-links"><div><div><a href="#rapid">Rapid help</a></div></div><div><div><a href="#faq">FAQs</a></div></div></div>';
const other = '<div class="jump-links"><div><div><a href="#a">Other</a></div></div></div>';

test('block option: the named block gets the class, nothing else changes', () => {
  const doc = `<main><div><p>Intro</p>${jump}${other}</div></main>`;
  const r = applyBlockOption(doc, [{ block: 'jump-links', text: 'Rapid help', add: 'stacked' }]);
  assert.equal(r.results[0].result, 'placed');
  assert.equal(r.html, doc.replace('<div class="jump-links"><div><div><a href="#rapid">', '<div class="jump-links stacked"><div><div><a href="#rapid">'));
  const again = applyBlockOption(r.html, [{ block: 'jump-links', text: 'Rapid help', add: 'stacked' }]);
  assert.equal(again.results[0].result, 'there already');
  assert.equal(applyBlockOption(doc, [{ block: 'jump-links', text: 'Nothing', add: 'stacked' }]).html, doc);
  assert.equal(applyBlockOption(`${doc}${doc}`, [{ block: 'jump-links', text: 'Rapid help', add: 'stacked' }]).results[0].result, 'found more than once');
});
