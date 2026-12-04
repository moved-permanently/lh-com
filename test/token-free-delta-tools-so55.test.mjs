/* eslint-disable max-len, import/extensions, no-template-curly-in-string -- dev tooling; the fixtures are source code holding template literals */
/* Standing order 55 of 2026-12-04, item 3 (token-free content): no delta tool writes a style marker into a DA copy. On 12 to
   14 Nov the delta tools below wrote {spacer-N}, {column-…} and {heading-…} markers into DA copies and never ran the
   collapse; only the publish gate kept them off live. Now:
   - each of the 13 is deleted (with its data rows and tests), or writes what the collapse would write (its result through
     collapseHtml(…, { force: true }), then marker-guard.mjs's refusal before it writes);
   - no tools/importer/*.mjs contains a template that writes a marker, outside the collapse, census and family modules and
     the importers whose writes pass the collapse and its refusal in the same run (each named below with its reason, and
     each must import the collapse);
   - the two delta tools of the same kind the order did not name (discover-parity-387, related-articles-heading) as the 13.
   A template that writes a marker: a string or template literal holding "{<marker word>…}" or "{${…}…}" (a marker made of
   a value), not after "$" (an expression) or "\" (a pattern's literal brace).
   Run: node --test test/token-free-delta-tools-so55.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const dir = new URL('../tools/importer/', import.meta.url);
const exists = (f) => fs.existsSync(new URL(f, dir));
const src = (f) => fs.readFileSync(new URL(f, dir), 'utf8');

const THIRTEEN = ['b2b-view-spacers-apply', 'block-split-apply', 'carousel-marks-apply', 'cell-end-spacers-apply', 'heading-size-marks-apply',
  'ita-heading-marks-apply', 'lh-picker-apply', 'one-element-view-apply', 'paragraph-spacer-apply', 'section-end-spacer-apply',
  'text-spacers-apply', 'title-view-apply', 'view-spacer-apply'];
const SAME_KIND = ['discover-parity-387', 'related-articles-heading'];

// the collapse, census and family modules: they read, count, name or convert markers
const OWN = ['marker-collapse.mjs', 'collapse-docs.mjs', 'marker-collapse-cli.mjs', 'collapse-loss-check.mjs', 'marker-census.mjs', 'switch-census.mjs', 'marker-families.mjs', 'marker-guard.mjs'];
// writers whose markers are the collapse's input in the same run: the importer collapses its documents as its last step and
// exits non-zero when one still holds a marker (collapse-docs.mjs leftIn; tap-import: collapseTap, then the refusal)
const COLLAPSED = {
  'airdolomiti-import.mjs': 'the form options\' {selected} before collapse-docs',
  'austrian-import.mjs': 'the heading and intro sizes before collapse-docs',
  'b2b-import.mjs': 'the spacers and heading sizes before collapse-docs',
  'cargo-import.mjs': 'the videos\' settings before collapse-docs',
  'sdui-import.mjs': 'the app screens\' markers before collapse-docs',
  'tap-import.mjs': 'the {blank} line before collapseTap and the refusal',
};
// no document writer: the import bundles' helper (its {spacer-N} are the bundle's input to the collapse) and an offline
// test of the form block's reader
const NOT_WRITERS = {
  'nbsp-guard.mjs': 'the bundles\' empty-line helper: its output is the importer\'s input, collapsed before anything is written',
  'test-form.mjs': 'the form block\'s offline test: fixture strings for blocks/form, no document',
};

const WORDS = '(?:heading-|copytext-|full-width|limited-width|column-|caption|parallax|narrow|indent-|spacer|divider|autoplay|muted|loop|controls|round-play-button|size-\\d|mobile|selected|blank|cell-|from-768|below-768|small|cart|login|locale|help|search|accessibility|notifications)';
const VALUE = '\\$\\{[^}]*\\}';
const STATIC = new RegExp(`(?<![\\\\$])\\{\\s*${WORDS}(?:[a-z0-9 ,:-]|${VALUE})*\\}`);
const MADE = new RegExp(`(?<![\\\\$])\\{${VALUE}(?:[a-z0-9 ,:-]|${VALUE})*\\}`);
const LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
/** The literals of a module that write a marker (comments and regular expressions aside). */
function markerTemplates(code) {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/(^|[=(,:!&|?;{}\s])\/(?![*/])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[gimsuy]*/gm, '$1/re/');
  return [...bare.matchAll(LITERAL)].map((m) => m[0]).filter((l) => STATIC.test(l) || MADE.test(l));
}

test('the scan finds the templates it is for, and leaves readers and placeholders', () => {
  assert.equal(markerTemplates('const a = `<p>{spacer-${row.n}}</p>`;').length, 1);
  assert.equal(markerTemplates("const a = ' {column-start}';").length, 1);
  assert.equal(markerTemplates('const a = ` {${row.size}}`;').length, 1);
  assert.equal(markerTemplates('const a = `<p>{${kind}-${Number(row.n)}}</p>`;').length, 1);
  assert.equal(markerTemplates('const a = `<p>{spacer: ${s}, v2}</p>`;').length, 1);
  assert.equal(markerTemplates('const re = /\\{(spacer|divider)-\\d+\\}/; const b = new RegExp(`\\\\{heading-${x}\\\\}`);').length, 0);
  assert.equal(markerTemplates('const u = `/${locale}/homepage`; const p = \'{origin} {COUNT} {lang} {1,3}\';').length, 0);
});

test('the 13 tools: deleted, or their result through the collapse (forced) and the refusal before they write', () => {
  THIRTEEN.forEach((t) => {
    if (!exists(`${t}.mjs`)) return;
    const code = src(`${t}.mjs`);
    assert.match(code, /collapseHtml\([^)]*force: true/, `${t}: through the collapse`);
    assert.match(code, /markerRefusal\(/, `${t}: the refusal before it writes`);
    assert.deepEqual(markerTemplates(code), [], `${t}: no marker template`);
  });
});

test('the two delta tools of the same kind: as the 13', () => {
  SAME_KIND.forEach((t) => {
    if (!exists(`${t}.mjs`)) return;
    const code = src(`${t}.mjs`);
    assert.match(code, /collapseHtml\([^)]*force: true/, t);
    assert.match(code, /markerRefusal\(/, t);
  });
});

test('no tools/importer/*.mjs writes a marker outside the collapse, census and family modules', () => {
  const found = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs') && !OWN.includes(f))
    .map((f) => [f, markerTemplates(src(f))]).filter(([, l]) => l.length);
  const unexplained = found.filter(([f]) => !COLLAPSED[f] && !NOT_WRITERS[f]).map(([f, l]) => `${f}: ${l[0].slice(0, 80)}`);
  assert.deepEqual(unexplained, []);
});

test('each importer allowed to write markers collapses them in the same run and refuses what is left', () => {
  Object.keys(COLLAPSED).forEach((f) => {
    const code = src(f);
    assert.ok(/import collapseDocs from '\.\/collapse-docs\.mjs'/.test(code) || (/collapseHtml/.test(code) && /markerRefusal|leftLine/.test(code)), `${f}: collapses and refuses`);
  });
  assert.match(src('collapse-docs.mjs'), /leftIn/);
});
