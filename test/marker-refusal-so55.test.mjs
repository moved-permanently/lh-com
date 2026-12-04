/* eslint-disable max-len, import/extensions -- dev tooling */
/* Standing order 55 of 2026-12-04: nothing writes a style marker back into DA or a local document. On 12 to 14 Nov
   re-imports and delta tools wrote markers into DA copies; only the publish gate kept them off live. Now the import path
   refuses them (tools/importer/marker-guard.mjs; a marker is what marker-families.mjs countMarkers counts, data
   placeholders such as {origin}, {COUNT}, {lang} and {1,3} pass):
   - Item 1, da-upload.mjs: a document whose text holds a marker is not written at all (no media upload, no source write,
     no preview, no state entry); the run names it with its first three markers and exits non-zero after the others are
     done; with --sink and --dry-run too, no override;
   - Item 2, collapse-docs.mjs: returns leftIn ("<path>: a | b | c", marker-collapse-cli.mjs's `left` form) and the
     importer that called it exits non-zero, naming the path and its markers;
   - Item 4, tools/library/build-library.mjs (the run fails and names the entry) and upload-library.mjs (that document is
     not sent).
   Item 5: no test reaches DA. Every run here has a fake curl first on its PATH that only notes its arguments (and the
   test asserts it was never called); da-upload runs only with --sink or --dry-run (its test mode refuses the rest, the
   incident of 2026-11-09), upload-library only with --dry (the same refusal), build-library into a temporary folder.
   Every refusal has a marked fixture and a fixture with data placeholders only.
   Run: node --test test/marker-refusal-so55.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'marker-refusal-so55-'));
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
  fs.writeFileSync(path.join(tmp, rel), text);
};

// the fake network: a curl that notes its arguments and fails as a refused connection would
const bin = path.join(tmp, 'bin');
const curlLog = path.join(tmp, 'curl.log');
write('bin/curl', `#!/bin/sh\nprintf '%s\\n' "$*" >> '${curlLog}'\nexit 7\n`);
fs.chmodSync(path.join(bin, 'curl'), 0o755);
const env = (extra = {}) => ({
  ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, SLUG_REPORT: path.join(tmp, 'unmapped.json'), ...extra,
});
const curlCalls = () => (fs.existsSync(curlLog) ? fs.readFileSync(curlLog, 'utf8').split('\n').filter(Boolean) : []);
// no request writes (POST, PUT, DELETE: a source, a picture, a preview), none to a preview host, and none names a refused
// document or its picture (a --dry-run of a brand site reads DA's copy of a document it would send: the fake answers that)
const noRequestWrites = () => {
  assert.deepEqual(curlCalls().filter((c) => /(^|\s)-X\s|-F\s|admin\.hlx\.page|aem\.page|\/gepaeck|bag\.png|teaser/.test(c)), []);
};
const node = (args, extra) => spawnSync('node', args, { cwd: root, encoding: 'utf8', env: env(extra) });

// a marked document (four markers: the first three are named) and one with data placeholders only
const MARKED = '<div><h1>Gepäck</h1><p><picture><img src="/media-da/so55/bag.png" alt=""></picture></p><h2>Freigepäck {heading-small}</h2><p>{spacer-40}</p><p>Text {full-width column-end}</p><p>Mehr {copytext-small}</p></div>';
const PLACEHOLDERS = '<div><h1>Online Check-in</h1><p>Ab {origin} nach {destination}: {COUNT} Reisende, Sprache {lang}, Muster [0-9]{1,3}</p></div>';
write('content/at/de/gepaeck.plain.html', MARKED);
write('content/media-da/so55/bag.png', 'png');
write('content/at/de/online-check-in.plain.html', PLACEHOLDERS);
write('list.txt', '/at/de/gepaeck\n/at/de/online-check-in\n');
const upload = (extra) => node(['tools/importer/da-upload.mjs', '--site', 'lh-austrian', '--content-dir', path.join(tmp, 'content'), '--list', path.join(tmp, 'list.txt'), ...extra]);
const NAMED = /\/at\/de\/gepaeck: holds 4 style markers \(\{heading-small\} \| \{spacer-40\} \| \{full-width column-end\} \| …\), refused/;

test('Item 1: da-upload --sink: the marked document is not written, the placeholder one is; exit 1 after both', () => {
  const sink = path.join(tmp, 'sink');
  const r = upload(['--sink', sink]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, NAMED);
  assert.ok(!fs.existsSync(path.join(sink, 'at/de/gepaeck.html')), 'no source write for the marked document');
  const body = fs.readFileSync(path.join(sink, 'at/de/online-check-in.html'), 'utf8');
  assert.ok(body.includes('{origin}') && body.includes('{COUNT}') && body.includes('{lang}') && body.includes('{1,3}'), 'placeholders pass');
  const state = JSON.parse(fs.readFileSync(path.join(sink, 'da-upload-state.json'), 'utf8'));
  assert.deepEqual(Object.keys(state.docs), ['/at/de/online-check-in'], 'no state entry for the marked document');
  assert.deepEqual(Object.keys(state.media), [], 'no media upload for the marked document');
  assert.match(r.stdout, /da-upload: 1 uploaded, 0 previewed/);
  noRequestWrites();
});

test('Item 1: da-upload --dry-run shows what a real run would refuse, and exits 1 too', () => {
  const r = upload(['--dry-run']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, NAMED);
  assert.doesNotMatch(r.stdout, /would upload \/at\/de\/gepaeck|would upload \/media-da\/so55\/bag\.png/);
  assert.match(r.stdout, /would upload \/at\/de\/online-check-in/);
  noRequestWrites();
});

test('Item 1: placeholders only: the run exits 0', () => {
  write('list-clean.txt', '/at/de/online-check-in\n');
  const r = node(['tools/importer/da-upload.mjs', '--site', 'lh-austrian', '--content-dir', path.join(tmp, 'content'), '--list', path.join(tmp, 'list-clean.txt'), '--sink', path.join(tmp, 'sink-clean')]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /refused/);
  noRequestWrites();
});

test('Item 1: no override flag; --force refuses the same', () => {
  const r = upload(['--sink', path.join(tmp, 'sink-force'), '--force']);
  assert.equal(r.status, 1);
  assert.match(r.stdout, NAMED);
  assert.ok(!fs.existsSync(path.join(tmp, 'sink-force/at/de/gepaeck.html')));
  const src = fs.readFileSync(path.join(root, 'tools/importer/da-upload.mjs'), 'utf8');
  assert.doesNotMatch(src, /has\('(allow|keep|skip)-markers?'\)|opt\('(allow|keep)-markers?'\)/);
});

test('Item 5: under the test runner da-upload still refuses a run without --dry-run or --sink, before anything', () => {
  const r = upload([]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /test mode: da-upload runs only with --dry-run or --sink/);
  noRequestWrites();
});

// Item 2: collapse-docs and the importers. A child process stands for the importer: it calls collapseDocs as the
// importers do and then ends normally; the exit code is what collapseDocs left.
const collapseRun = (dir, brand) => node(['--input-type=module', '-e', `
import collapseDocs from ${JSON.stringify(path.join(root, 'tools/importer/collapse-docs.mjs'))};
import fs from 'node:fs';
import path from 'node:path';
const content = ${JSON.stringify(dir)};
const files = fs.readdirSync(content, { recursive: true }).filter((f) => f.endsWith('.plain.html')).sort().map((f) => path.join(content, f));
const r = collapseDocs(files, { brand: ${JSON.stringify(brand)}, content });
console.log('RESULT ' + JSON.stringify(r.leftIn));
`]);
const resultOf = (r) => JSON.parse(r.stdout.match(/^RESULT (.*)$/m)[1]);

test('Item 2: collapseDocs returns leftIn and the importer exits non-zero, naming the path and its markers', () => {
  const dir = path.join(tmp, 'collapse-marked');
  write('collapse-marked/at/de/a.plain.html', '<div><h1>A</h1><p>a</p><p>{spacer-40}</p><p>x {cell-top}</p><div class="cards"><div><div>Label {heading-small}</div></div></div><p>y {selected}</p><p>z {login}</p></div>');
  write('collapse-marked/at/de/b.plain.html', PLACEHOLDERS);
  const r = collapseRun(dir, 'austrian');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.deepEqual(resultOf(r), ['/at/de/a: {cell-top} | {heading-small} | {selected}']);
  assert.match(r.stderr, /\/at\/de\/a: \{cell-top\} \| \{heading-small\} \| \{selected\}/);
  // the spacer became its carrier, the placeholders stayed
  assert.match(fs.readFileSync(path.join(dir, 'at/de/a.plain.html'), 'utf8'), /<div class="spacer">/);
  assert.equal(fs.readFileSync(path.join(dir, 'at/de/b.plain.html'), 'utf8'), PLACEHOLDERS);
});

test('Item 2: placeholders and markers the collapse takes: leftIn empty, exit 0', () => {
  const dir = path.join(tmp, 'collapse-clean');
  write('collapse-clean/at/de/a.plain.html', '<div><h1>A</h1><p>a</p><p>{spacer-40}</p><p>b</p></div>');
  write('collapse-clean/at/de/b.plain.html', PLACEHOLDERS);
  const r = collapseRun(dir, 'austrian');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(resultOf(r), []);
});

test('Item 2: every importer that calls collapseDocs ends after it without an exit of its own', () => {
  const callers = fs.readdirSync(path.join(root, 'tools/importer')).filter((f) => f.endsWith('.mjs') && f !== 'collapse-docs.mjs')
    .filter((f) => /import collapseDocs from '\.\/collapse-docs\.mjs'/.test(fs.readFileSync(path.join(root, 'tools/importer', f), 'utf8')));
  assert.ok(callers.length >= 12, callers.join(', '));
  callers.forEach((f) => {
    const src = fs.readFileSync(path.join(root, 'tools/importer', f), 'utf8');
    const after = src.slice(src.lastIndexOf('collapseDocs('));
    assert.doesNotMatch(after, /process\.exit\(\s*0?\s*\)|process\.exitCode\s*=\s*0/, `${f}: no exit 0 after the collapse`);
  });
});

// Item 4: the library
const lib = (name, html) => write(`lib-content/${name}.plain.html`, html);
lib('de/en/marked', '<div><h1>M</h1><div class="teaser"><div><div><h3>Teaser {heading-small}</h3><p>Text {copytext-small}</p></div></div></div></div>');
lib('de/en/clean', '<div><h1>C</h1><div class="cards"><div><div><h3>Ab {origin}</h3><p>{COUNT} Reisende</p></div></div></div></div>');
// a library tool runs here only when it takes the temporary folders: without them it would read and write the real
// content/library (the red run of 2026-12-04 rewrote nine of its documents), so the test fails before it starts one
const takesFolders = (tool, flags) => {
  const code = fs.readFileSync(path.join(root, 'tools/library', tool), 'utf8');
  flags.forEach((f) => assert.ok(code.includes(`'${f}'`), `${tool} takes ${f}: not run without it`));
};
const build = (content, out) => {
  takesFolders('build-library.mjs', ['--content-dir', '--library-dir']);
  return node(['tools/library/build-library.mjs', '--content-dir', content, '--library-dir', out]);
};
const uploadLib = (dirName, extra = []) => {
  takesFolders('upload-library.mjs', ['--library-dir']);
  return node(['tools/library/upload-library.mjs', '--library-dir', dirName, ...extra]);
};

test('Item 4: build-library fails and names the entry whose sample holds a marker; that document is not written', () => {
  const out = path.join(tmp, 'lib-out');
  const r = build(path.join(tmp, 'lib-content'), out);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout + r.stderr, /teaser \(Teaser\): holds 2 style markers \(\{heading-small\} \| \{copytext-small\}\), refused/);
  assert.ok(!fs.existsSync(path.join(out, 'blocks/teaser.plain.html')));
  assert.ok(fs.readFileSync(path.join(out, 'blocks/cards.plain.html'), 'utf8').includes('{origin}'), 'placeholders pass');
  assert.ok(fs.existsSync(path.join(out, 'library-variants.json')), 'the manifest in the temporary folder too');
});

test('Item 4: build-library on placeholders only: exit 0', () => {
  fs.mkdirSync(path.join(tmp, 'lib-clean/de/en'), { recursive: true });
  fs.copyFileSync(path.join(tmp, 'lib-content/de/en/clean.plain.html'), path.join(tmp, 'lib-clean/de/en/clean.plain.html'));
  const r = build(path.join(tmp, 'lib-clean'), path.join(tmp, 'lib-clean-out'));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout + r.stderr, /refused/);
});

test('Item 4: upload-library --dry: the marked document is not sent, the placeholder one would be; exit 1', () => {
  write('lib-up/blocks/teaser.plain.html', '<div><h2>Teaser</h2><div class="teaser"><div><div><h3>T {heading-small}</h3></div></div></div></div>');
  write('lib-up/blocks/cards.plain.html', '<div><h2>Cards</h2><div class="cards"><div><div><h3>Ab {origin} {1,3}</h3></div></div></div></div>');
  const r = uploadLib(path.join(tmp, 'lib-up'), ['--dry']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /blocks\/teaser\.html: holds 1 style marker \(\{heading-small\}\), refused/);
  assert.doesNotMatch(r.stdout, /would upload \S*\/blocks\/teaser\.html/);
  assert.match(r.stdout, /would upload \S*\/blocks\/cards\.html/);
  noRequestWrites();
});

test('Item 4: upload-library --dry on placeholders only: exit 0; without --dry under the test runner: refused', () => {
  write('lib-up-clean/blocks/cards.plain.html', '<div><h2>Cards</h2><div class="cards"><div><div><h3>Ab {origin}</h3></div></div></div></div>');
  const r = uploadLib(path.join(tmp, 'lib-up-clean'), ['--dry']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const real = uploadLib(path.join(tmp, 'lib-up-clean'));
  assert.equal(real.status, 2);
  assert.match(real.stderr, /test mode: upload-library runs only with --dry/);
  noRequestWrites();
});

// the bundle import of lh-com (import-batch.mjs runs the bulk importer, whose bundles collapse in the page): what is left is
// refused after the run (a source check: the bulk importer is the migration tooling's, not this repository's)
test('import-batch: every written document read for what the bundles\' collapse left; such a page is not ok and the run exits 1', () => {
  const code = fs.readFileSync(path.join(root, 'tools/importer/import-batch.mjs'), 'utf8');
  assert.match(code, /import \{ leftLine \} from '\.\/marker-guard\.mjs';/);
  assert.match(code, /leftLine\(new URL\(u\)\.pathname[^\n]*fs\.readFileSync\(plain\(u\), 'utf8'\)\)/);
  assert.match(code, /if \(left\) status = 'markers';/);
  assert.match(code, /if \(marked\.length\) \{[\s\S]*?process\.exitCode = 1;/);
});
