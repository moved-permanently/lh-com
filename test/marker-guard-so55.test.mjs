/* eslint-disable max-len, import/extensions -- dev tooling */
/* Standing order 55 of 2026-12-04: the import path's refusal (tools/importer/marker-guard.mjs). A marker is what
   marker-families.mjs countMarkers counts, every family and the app markers; data placeholders pass. The refusal names a
   document with its first three markers; leftLine is marker-collapse-cli.mjs's `left` form.
   Run: node --test test/marker-guard-so55.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  markersIn, hasMarker, markerRefusal, leftLine, textOf,
} from '../tools/importer/marker-guard.mjs';
import { countMarkers } from '../tools/importer/marker-families.mjs';

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const tokens = (list) => list.reduce((n, m) => n + (/:/.test(m) || /^\{(divider|small)\}$/.test(m) ? 1 : m.slice(1, -1).split(/[\s,]+/).filter(Boolean).length), 0);

const MARKED = [
  '<h2>Freigepäck {heading-small}</h2>', '<p>{spacer-40}</p>', '<p>{spacer-30 from-768}</p>', '<p>Text {full-width column-end}</p>',
  '<p>{copytext-large}</p>', '<p>{caption}</p>', '<p>{indent-2}</p>', '<p><a href="/v.mp4">v</a> {autoplay muted loop}</p>',
  '<p>{selected}</p>', '<p><sub>{blank}</sub></p>', '<li>Login {login}</li>', '<p>x {cell-top}</p>', '<p>{spacer: medium}</p>',
  '<p>{spacer: medium, v2}</p>', '<p>{divider}</p>', '<p>Kleingedrucktes {small}</p>', '<h3>{heading-<em>small</em>}</h3>',
];
const PLACEHOLDERS = [
  '<p>Ab {origin} nach {destination}</p>', '<p>{COUNT} Reisende</p>', '<p>/{lang}/homepage</p>', '<p>[0-9]{1,3}</p>',
  '<p>{CABIN}, {COUNT} Reisende(r)</p>', '<p>{heading}</p>', '<p>{spacer}</p>', '<p>{column-start origin}</p>',
  '<a href="/x/{lang}/{heading-small}">link</a>',
];

test('every family and the app markers are found, in the order of the text; the count is countMarkers\'s', () => {
  MARKED.forEach((html) => {
    assert.ok(hasMarker(html), html);
    assert.equal(tokens(markersIn(html)), sum(countMarkers(textOf(html))), html);
  });
  const doc = MARKED.join('');
  assert.deepEqual(markersIn(doc).slice(0, 4), ['{heading-small}', '{spacer-40}', '{spacer-30 from-768}', '{full-width column-end}']);
  assert.equal(tokens(markersIn(doc)), sum(countMarkers(textOf(doc))));
});

test('data placeholders pass (an attribute is no text)', () => {
  PLACEHOLDERS.forEach((html) => {
    assert.equal(hasMarker(html), false, html);
    assert.deepEqual(markersIn(html), [], html);
    assert.equal(markerRefusal('/x', html), null, html);
    assert.equal(leftLine('/x', html), null, html);
  });
});

test('the refusal names the path and its first three markers; leftLine is the collapse report\'s form', () => {
  const html = '<div><h2>A {heading-small}</h2><p>{spacer-40}</p><p>B {copytext-small}</p><p>C {caption}</p></div>';
  assert.equal(markerRefusal('/de/en/x', html), '/de/en/x: holds 4 style markers ({heading-small} | {spacer-40} | {copytext-small} | …), refused');
  assert.equal(markerRefusal('/de/en/y', '<p>{spacer-40}</p>'), '/de/en/y: holds 1 style marker ({spacer-40}), refused');
  assert.equal(leftLine('/de/en/x', html), '/de/en/x: {heading-small} | {spacer-40} | {copytext-small}');
});
