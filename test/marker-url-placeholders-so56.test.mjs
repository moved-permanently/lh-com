/* eslint-disable max-len, import/extensions -- dev tooling */
/* Standing order 56 of 2026-12-04 (a follow-up to order 55): a brace group that is part of a URL is not a marker. The DA
   census of all ten sites found one data placeholder that countMarkers counted (family nav-role): lh-com
   /data/lufthansa-group/ancillary/tmc/catalog/petsincabin, six paragraphs whose whole text is the URL
   https://www.lufthansa.com/artifacts/baggage-upgrades/baggage-booking/{locale}?product=animal, so since order 55
   da-upload.mjs and the importers would have refused it. A URL is a run of text without whitespace that contains "://"
   or starts with "/"; a brace group inside such a run is the URL's placeholder. The rule is applied once
   (marker-families.mjs), where countMarkers (the census), markersIn and hasMarker (the refusal, marker-guard.mjs) and the
   collapse report's leftIn (collapse-loss-check.mjs) take it from. Real markers keep counting: after a space at the end of
   a heading, paragraph or list item, or alone in a paragraph.
   Every run here has a fake curl first on its PATH that only notes its arguments; da-upload runs with --sink only.
   Run: node --test test/marker-url-placeholders-so56.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { countMarkers, inUrl } from '../tools/importer/marker-families.mjs';
import { markersIn, hasMarker, textOf } from '../tools/importer/marker-guard.mjs';
import { leftIn } from '../tools/importer/collapse-loss-check.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_P = '<p>https://www.lufthansa.com/artifacts/baggage-upgrades/baggage-booking/{locale}?product=animal</p>';
const PETS = `<div><h1>Pets in cabin</h1>${Array(6).fill(URL_P).join('')}</div>`;
const count = (html) => Object.values(countMarkers(textOf(html))).reduce((a, b) => a + b, 0);

test('the petsincabin document: 0 markers in the census, the refusal and the collapse report', () => {
  assert.equal(count(PETS), 0);
  assert.deepEqual(countMarkers(PETS.replace(/<[^>]+>/g, ' ')), {}, 'the census reads the text with its tags as spaces');
  assert.deepEqual(markersIn(PETS), []);
  assert.equal(hasMarker(PETS), false);
  assert.deepEqual(leftIn(PETS), []);
});

test('placeholders in URLs: /{locale}/ and https://x/{lang}/{locale}: 0', () => {
  ['<p>/{locale}/</p>', '<p>https://x/{lang}/{locale}</p>', '<p>Book at https://x/{locale}/book now</p>'].forEach((html) => {
    assert.equal(count(html), 0, html);
    assert.deepEqual(markersIn(html), [], html);
    assert.deepEqual(leftIn(html), [], html);
  });
});

test('real markers keep counting: after a URL and a space, alone in a paragraph, at a paragraph end after one with a URL', () => {
  const after = '<p>See /de/en/page {heading-small}</p>';
  assert.equal(count(after), 1);
  assert.deepEqual(markersIn(after), ['{heading-small}']);
  assert.equal(leftIn(after).length, 1);
  const alone = '<p>{locale}</p>';
  assert.deepEqual(countMarkers(textOf(alone)), { 'nav-role': 1 }, 'a nav marker, as before');
  assert.deepEqual(markersIn(alone), ['{locale}']);
  assert.equal(leftIn(alone).length, 1);
  // two paragraphs: the first one's URL does not run into the second's marker
  const next = '<p>/de/en/x</p><p>{spacer-40}</p><ul><li>https://x/y</li><li>{indent-2}</li></ul>';
  assert.deepEqual(markersIn(next), ['{spacer-40}', '{indent-2}']);
  assert.equal(count(next), 2);
  // the families as before
  assert.deepEqual(countMarkers('A {heading-small} B {full-width column-end} C {spacer-30 from-768} {spacer: medium} {selected} {cart}'), {
    heading: 1, 'text-width': 1, column: 1, separator: 2, 'app spacer': 1, form: 1, 'nav-role': 1,
  });
});

test('inUrl: the run around the brace group, without whitespace, holds :// or starts with /', () => {
  const t = 'go https://a/{locale}?x {locale} /{lang}/ x/{lang}';
  const at = (s, from = 0) => [t.indexOf(s, from), t.indexOf(s, from) + s.length];
  assert.equal(inUrl(t, ...at('{locale}')), true);
  assert.equal(inUrl(t, ...at('{locale}', t.indexOf('?x'))), false);
  assert.equal(inUrl(t, ...at('{lang}')), true);
  assert.equal(inUrl(t, ...at('{lang}', t.indexOf('x/'))), false, 'x/{lang}: neither :// nor a leading /');
});

test('da-upload --sink: the petsincabin document is written, nothing refused, no request', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'marker-url-so56-'));
  const doc = '/data/lufthansa-group/ancillary/tmc/catalog/petsincabin';
  fs.mkdirSync(path.join(tmp, 'content', path.dirname(doc)), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'content', `${doc}.plain.html`), PETS);
  fs.mkdirSync(path.join(tmp, 'bin'));
  const log = path.join(tmp, 'curl.log');
  fs.writeFileSync(path.join(tmp, 'bin/curl'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${log}'\nexit 7\n`);
  fs.chmodSync(path.join(tmp, 'bin/curl'), 0o755);
  const r = spawnSync('node', ['tools/importer/da-upload.mjs', '--content-dir', path.join(tmp, 'content'), '--path', doc, '--sink', path.join(tmp, 'sink')], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PATH: `${path.join(tmp, 'bin')}${path.delimiter}${process.env.PATH}`, SLUG_REPORT: path.join(tmp, 'unmapped.json') },
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /refused/);
  assert.match(r.stdout, /da-upload: 1 uploaded, 0 previewed, 0 problems/);
  assert.ok(fs.readFileSync(path.join(tmp, 'sink', `${doc.slice(1)}.html`), 'utf8').includes('baggage-booking/{locale}?product=animal'));
  assert.ok(!fs.existsSync(log), 'no request');
});
