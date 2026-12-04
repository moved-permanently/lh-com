/* eslint-disable max-len, import/extensions -- dev tooling */
/* Standing order 57 of 2026-12-04: the block library builder for all ten sites, from DA's token-free copies.
   - Item 1: build-library.mjs crashed on lh-com's token-free content: Article Header (mobile-video) has 36 uses in DA,
     each with a video in its first row, so the variant had no "plain" sample (best(plain) undefined). The variant gets an
     entry from its best sample (a video-first one), and a variant without any sample is skipped and named, never a crash.
   - Item 2: Spacer, Divider and the Section Metadata Style row in every site's library (the app entries lh-com only); the
     Style choices only the section styles the site's theme reads (tools/library/site-styles.mjs), a theme that reads none
     no Style row; the key/value option rows only for the site's blocks.
   - Item 3: tools/library/sites.mjs entries for lh-swiss, lh-austrian, lh-brussels, lh-discover, lh-ita, lh-b2b, lh-cargo and
     lh-airdolomiti as lh-tap's: content folder content-sites/<site>/content by default, --content <dir> for the migration
     session's DA pull; skipDirs, locales, blocks.json; the library lists only the blocks the content uses.
   - Item 4: per site a small fixture tree built into a temporary folder; every built document reads 0 markers (order 55).
   Every build runs into temporary folders (--content, --library-dir); nothing reaches DA (build-library sends nothing).
   Run: node --test test/library-sites-so57.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { siteConfig } from '../tools/library/sites.mjs';
import {
  sectionStylesFor, styleOptionRow, headingsOptionRow, cssReads,
} from '../tools/library/site-styles.mjs';
import { markersIn } from '../tools/importer/marker-guard.mjs';
import {
  SECTION_STYLE_LABELS, themeFor, headingChoice, THEMES,
} from '../scripts/style-markers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'library-so57-'));
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
  fs.writeFileSync(path.join(tmp, rel), text);
};
const build = (site, content, out) => {
  const code = fs.readFileSync(path.join(root, 'tools/library/build-library.mjs'), 'utf8');
  // never run without the temporary folders (the build writes the library it reads from otherwise)
  assert.ok(code.includes("'--content'") && code.includes("'--library-dir'"), 'build-library takes --content and --library-dir');
  return spawnSync('node', ['tools/library/build-library.mjs', '--site', site, '--content', content, '--library-dir', out], { cwd: root, encoding: 'utf8' });
};
const sheetOf = (out) => JSON.parse(fs.readFileSync(path.join(out, 'blocks.json'), 'utf8'));
const docsOf = (out) => fs.readdirSync(path.join(out, 'blocks')).filter((f) => f.endsWith('.plain.html')).sort();

// Item 1: the 36 uses' shape (lh-com DA, e.g. /de/de/articles/explore-the-world/essentials-toronto-facts)
const header = (n) => `<div><div class="article-header mobile-video"><div><div><p><picture><img src="/media-da/so57/toronto-${n}.jpg" alt="Illustration"></picture></p><p><a href="/content/dam/video/c3/header-animation-${n}-1920x1080.mp4">/content/dam/video/c3/header-animation-${n}-1920x1080.mp4</a></p></div></div><div><div><h1 id="essentials-${n}">Essentials ${n}</h1><p>Five things about the city</p></div></div></div><div class="section-metadata"><div><div>style</div><div>full-bleed</div></div></div></div><div><p>Text.</p></div>`;
['de/en', 'de/de', 'gb/en'].forEach((l, i) => write(`video-only/${l}/articles/essentials-${i}.plain.html`, header(i)));

test('Item 1: Article Header (mobile-video) with only video-first uses: an entry from its best sample, no crash', () => {
  const out = path.join(tmp, 'out-video');
  const r = build('lh-com', path.join(tmp, 'video-only'), out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const doc = fs.readFileSync(path.join(out, 'blocks/article-header.plain.html'), 'utf8');
  assert.match(doc, /<h2>Article header \(mobile-video\)<\/h2><div class="article-header mobile-video">/);
  assert.match(doc, /essentials-0|header-animation-0/, 'the best sample: /de/en/ first');
  assert.match(doc, /\.mp4/);
  assert.deepEqual(markersIn(doc), []);
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'library-variants.json'), 'utf8'));
  assert.equal(manifest['article-header (mobile-video)'].sample, '/de/en/articles/essentials-0');
});

test('Item 1: an Article Header whose first row is neither a picture nor a picture and a video: its best sample, no crash', () => {
  write('other-shape/de/en/a.plain.html', '<div><div class="article-header"><div><div><h1>Only a title</h1></div></div><div><div><p>Intro</p></div></div></div></div>');
  const out = path.join(tmp, 'out-other');
  const r = build('lh-com', path.join(tmp, 'other-shape'), out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(fs.readFileSync(path.join(out, 'blocks/article-header.plain.html'), 'utf8'), /<h2>Article header<\/h2><div class="article-header"><div><div><h1>Only a title<\/h1>/);
  // and a variant with no sample at all is skipped and named in the run's output, not a crash
  const src = fs.readFileSync(path.join(root, 'tools/library/build-library.mjs'), 'utf8');
  assert.match(src, /skipped\.push\(/);
  assert.match(src, /no sample/);
});

// Item 3: the site entries
const SITES = {
  'lh-swiss': { brand: 'swiss', locale: '/ch/en/', block: 'accordion' },
  'lh-austrian': { brand: 'austrian', locale: '/at/en/', block: 'teaser' },
  'lh-brussels': { brand: 'brussels', locale: '/be/en/', block: 'tabs' },
  'lh-discover': { brand: 'discover', locale: '/de/en/', block: 'carousel-cards' },
  'lh-ita': { brand: 'ita', locale: '/it/en/', block: 'hero-banner' },
  'lh-b2b': { brand: 'b2b', locale: '/de/en/', block: 'table-striped' },
  'lh-cargo': { brand: 'cargo', locale: '/en/', block: 'jump-links' },
  'lh-airdolomiti': { brand: 'airdolomiti', locale: '/en/', block: 'embed' },
};

test('Item 3: each site entry as lh-tap\'s: its DA site, content folder, library, blocks.json, locales, skipDirs, brand', () => {
  Object.entries(SITES).forEach(([site, { brand, locale }]) => {
    const s = siteConfig(site);
    assert.equal(s.org, `moved-permanently/${site}`, site);
    assert.equal(path.relative(root, s.content), `content-sites/${site}/content`, site);
    assert.equal(path.relative(root, s.library), `content-sites/${site}/content/library`, site);
    assert.equal(path.relative(root, s.manifest), `tools/library/sites/${site}/library-variants.json`, site);
    assert.equal(path.relative(root, s.reports), `tools/reports/${site}`, site);
    assert.deepEqual(s.sheets, ['blocks.json'], site);
    assert.equal(s.source, `https://admin.da.live/source/moved-permanently/${site}/library`, site);
    assert.equal(s.locales[0], locale, site);
    assert.equal(s.brand, brand, site);
    assert.ok(s.skipDirs.test('library') && s.skipDirs.test('media-da') && s.skipDirs.test('drafts'), site);
    assert.ok(!s.skipDirs.test(locale.split('/')[1]), site);
  });
  assert.equal(siteConfig('lh-com').brand, 'lufthansa');
  assert.equal(siteConfig('lh-tap').brand, 'tap');
});

const page = (block) => `<div><h1>Title</h1><p>Intro</p></div><div><div class="${block}"><div><div><h3>Item</h3><p>Text with {origin}</p></div></div></div></div><div><div class="cards"><div><div><p>Card</p></div></div></div><div class="section-metadata"><div><div>Style</div><div>space-m</div></div></div></div>`;

test('Item 2 to 4: each site built from its own fixture: only its blocks with Spacer and Divider, its Style row, 0 markers', () => {
  Object.entries(SITES).forEach(([site, { brand, locale, block }]) => {
    write(`sites/${site}${locale}page.plain.html`, page(block));
    write(`sites/${site}/library/blocks/old.plain.html`, page('old-library-block'));
    const out = path.join(tmp, `out-${site}`);
    const r = build(site, path.join(tmp, 'sites', site), out);
    assert.equal(r.status, 0, `${site}: ${r.stdout}${r.stderr}`);
    const docs = docsOf(out);
    assert.deepEqual(docs, [`${block}.plain.html`, 'cards.plain.html', 'divider.plain.html', 'spacer.plain.html'].sort(), site);
    docs.forEach((f) => assert.deepEqual(markersIn(fs.readFileSync(path.join(out, 'blocks', f), 'utf8')), [], `${site} ${f}: 0 markers`));
    const json = sheetOf(out);
    const names = json.blocks.data.map((b) => b.name);
    assert.ok(!names.some((n) => /^App |Nav tools/.test(n)), `${site}: no app entries`);
    assert.ok(json.blocks.data.every((b) => b.path.startsWith(`https://content.da.live/moved-permanently/${site}/library/blocks/`)), site);
    const style = json.options.data.find((o) => o.blocks === 'section-metadata' && o.key === 'Style');
    assert.deepEqual(style || null, styleOptionRow(brand), `${site}: the Style row of its theme`);
    assert.ok(style, `${site}: its theme reads section styles`);
  });
});

test('Item 2: lh-com keeps its app entries; its Style row is its theme\'s, not the global list', () => {
  write('lh-com-content/de/en/page.plain.html', page('teaser'));
  const out = path.join(tmp, 'out-lh-com');
  const r = build('lh-com', path.join(tmp, 'lh-com-content'), out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const docs = docsOf(out);
  ['app-spacer.plain.html', 'app-divider.plain.html', 'app-text.plain.html', 'spacer.plain.html', 'divider.plain.html'].forEach((f) => assert.ok(docs.includes(f), f));
  const style = sheetOf(out).options.data.find((o) => o.key === 'Style');
  assert.deepEqual(style, styleOptionRow('lufthansa'));
  docs.forEach((f) => assert.deepEqual(markersIn(fs.readFileSync(path.join(out, 'blocks', f), 'utf8')), [], f));
});

test('Item 2: the key/value option rows only for the site\'s blocks, and only naming those', () => {
  write('kv/de/en/page.plain.html', '<div><div class="price-bar"><div><div>Cabin</div><div>E</div></div></div></div>');
  const out = path.join(tmp, 'out-kv');
  assert.equal(build('lh-com', path.join(tmp, 'kv'), out).status, 0);
  const cabin = sheetOf(out).options.data.find((o) => o.key === 'Cabin');
  assert.equal(cabin.blocks, 'price-bar');
  assert.ok(!sheetOf(out).options.data.some((o) => o.blocks === 'blog-overview'));
});

test('Style choices per theme: only SECTION_STYLE_LABELS values, heading choices as the theme has them, ITA without wide text', () => {
  const brands = ['lufthansa', 'swiss', 'austrian', 'brussels', 'discover', 'ita', 'b2b', 'cargo', 'airdolomiti', 'tap'];
  brands.forEach((b) => {
    const styles = sectionStylesFor(b);
    assert.ok(styles.length > 0, b);
    styles.forEach((s) => assert.equal(SECTION_STYLE_LABELS[s.value], s.label, `${b} ${s.value}`));
    const themes = ['', ...Object.keys((THEMES[b] || {}).pageTypes || {})].map((t) => themeFor(b, t));
    Object.keys(SECTION_STYLE_LABELS).filter((v) => /^h[1-6]-/.test(v)).forEach((v) => {
      const [, level, choice] = v.match(/^h([1-6])-(\w+)$/);
      assert.equal(styles.some((s) => s.value === v), themes.some((t) => headingChoice(t, Number(level), choice)), `${b} ${v}`);
    });
    assert.ok(styles.some((s) => s.value === 'space-m') && styles.some((s) => s.value === 'divider'), `${b}: the separators`);
  });
  assert.ok(!sectionStylesFor('ita').some((s) => s.value === 'wide-text'), 'ITA: running text full width already');
  assert.ok(sectionStylesFor('swiss').some((s) => s.value === 'wide-text'));
});

test('Style choices: CSS-drawn styles by the brand\'s rules; a theme that reads none: no Style row', () => {
  assert.equal(cssReads('body.brand-ita main > .section.padded { padding: 0 }', 'padded', 'ita'), true);
  assert.equal(cssReads('body.brand-ita main > .section.padded { padding: 0 }', 'padded', 'swiss'), false);
  assert.equal(cssReads('main > .section.padded { padding: 0 }', 'padded', 'swiss'), true);
  assert.equal(cssReads('@media (width >= 768px) { body.brand-cargo main .parallax { height: 5px } }', 'parallax', 'cargo'), true);
  assert.equal(cssReads('main .padded-cells { x: 1 }', 'padded', 'swiss'), false);
  const theme = themeFor('swiss');
  const styles = sectionStylesFor('swiss', { css: '', themes: [theme] }).map((s) => s.value);
  assert.ok(!styles.includes('padded') && !styles.includes('column-view'), 'no CSS, no CSS-drawn style');
  assert.deepEqual(sectionStylesFor('x', { css: 'main > .section.padded {}', themes: [{ ...theme, live: false }] }), []);
  assert.equal(styleOptionRow('x', { css: '', themes: [{ ...theme, live: false }] }), null);
  assert.equal(headingsOptionRow('x', { themes: [{ ...theme, live: false }] }), null);
});
