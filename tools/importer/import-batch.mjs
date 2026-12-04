/* eslint-disable no-console, max-len -- tooling */
/**
 * Imports pages of a template from their Bright Data snapshots only (never the live site:
 * a URL without a snapshot is skipped, so the importer cannot open its own session).
 * Progress: tools/importer/import-progress.json (url → {template, status, at}).
 *
 * Usage: node tools/importer/import-batch.mjs <template> [--locale de/en] [--batch 40]
 *          [--url <url> ...] [--list <file>] [--force] [--export <dir>]
 * --export <dir>: the pages of an unpacked www export (serve-export.mjs --unpack --out <dir>)
 *   are the snapshots, before tools/importer/bd-snapshots (a URL in neither is skipped).
 * The bundles collapse each document's markers as their last step (build-import-script.js); a document that still
 * holds one (standing order 55, marker-guard.mjs) is named with its markers, counted "markers" in the progress (not
 * ok), and the run exits 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// eslint-disable-next-line import/extensions
import { withRestoredNbsp } from './nbsp-guard.mjs';
// eslint-disable-next-line import/extensions
import { leftLine } from './marker-guard.mjs';
import { bulkImporterScripts } from './bulk-importer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// the bulk importer: the network-blocked copy unless EXCAT_IMPORT_SCRIPTS or EXCAT_IMPORT_STOCK=1 (bulk-importer.mjs)
const CI = () => bulkImporterScripts();
const argv = process.argv.slice(2);
const template = argv[0];
const opt = (name, def) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : def);
const urlArgs = [
  ...argv.flatMap((a, i) => (a === '--url' ? [argv[i + 1]] : [])),
  ...(argv.includes('--list') ? fs.readFileSync(path.resolve(argv[argv.indexOf('--list') + 1]), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean) : []),
];
const locale = opt('locale');
const batch = Number(opt('batch', 40));
const force = argv.includes('--force');

const progressFile = path.join(root, 'tools/importer/import-progress.json');
const progress = fs.existsSync(progressFile) ? JSON.parse(fs.readFileSync(progressFile, 'utf8')) : {};
const { templates } = JSON.parse(fs.readFileSync(path.join(root, 'tools/importer/page-templates.json'), 'utf8'));
const t = templates.find((x) => x.name === template);
if (!t) throw new Error(`unknown template ${template}`);

const exportDir = opt('export') ? path.resolve(root, opt('export')) : null;
const snapshotIn = (dir, u) => path.join(dir, `${new URL(u).hostname}${new URL(u).pathname.replace(/\/$/, '')}.html`);
const BD = path.join(root, 'tools/importer/bd-snapshots');
const snapshot = (u) => (exportDir && fs.existsSync(snapshotIn(exportDir, u)) ? snapshotIn(exportDir, u) : snapshotIn(BD, u));
const plain = (u) => path.join(root, 'content', `${new URL(u).pathname.replace(/\/$/, '')}.plain.html`);
const inLocale = (u) => !locale || new URL(u).pathname.startsWith(`/${locale}/`) || new URL(u).pathname === `/${locale}`;

const candidates = (urlArgs.length ? urlArgs : t.urls).filter(inLocale);
const noSnapshot = candidates.filter((u) => !fs.existsSync(snapshot(u)));
const todo = candidates
  .filter((u) => fs.existsSync(snapshot(u)))
  .filter((u) => force || progress[u]?.status !== 'ok')
  .slice(0, batch);

if (!todo.length) {
  console.log(`${template}: nothing to import (${noSnapshot.length} without snapshot)`);
  process.exit(0);
}

const bundle = path.join(root, `tools/importer/import-${template}.bundle.js`);
const urlsFile = path.join(root, `tools/importer/urls-${template}.txt`);
// the bulk importer reads one snapshot folder: URLs from the export and from bd-snapshots run apart
const groups = exportDir
  ? [[exportDir, todo.filter((u) => snapshot(u).startsWith(exportDir))], [BD, todo.filter((u) => !snapshot(u).startsWith(exportDir))]]
  : [[BD, todo]];
groups.filter(([, list]) => list.length).forEach(([dir, list]) => {
  fs.writeFileSync(urlsFile, `${list.join('\n')}\n`);
  const run = spawnSync('node', [`${CI()}/run-bulk-import.js`, '--import-script', bundle, '--urls', urlsFile, '--force', '--html-dir', dir], {
    cwd: root, encoding: 'utf8', timeout: 540000, maxBuffer: 64 * 1024 * 1024,
  });
  if (run.status !== 0) console.error((run.stderr || '').split('\n').slice(-15).join('\n'));
});

// www's no-break spaces back (nbsp-guard.mjs: the bundles' onLoad wrote them as a stand-in)
withRestoredNbsp(todo.map(plain), fs);

let ok = 0;
const marked = [];
todo.forEach((u) => {
  const fresh = fs.existsSync(plain(u)) && fs.statSync(plain(u)).mtimeMs > Date.now() - 600000;
  const left = fresh ? leftLine(new URL(u).pathname.replace(/\/$/, ''), fs.readFileSync(plain(u), 'utf8')) : null;
  if (left) marked.push(left);
  let status = fresh ? 'ok' : 'failed';
  if (left) status = 'markers';
  progress[u] = { template, status, at: new Date().toISOString() };
  if (status === 'ok') ok += 1;
});
if (marked.length) {
  console.error(`${template}: ${marked.length} document(s) still hold style markers after the collapse, refused:`);
  marked.forEach((l) => console.error(`  ${l}`));
  process.exitCode = 1;
}
fs.writeFileSync(progressFile, `${JSON.stringify(progress, null, 1)}\n`);

const counts = {};
// /lhg/ entries are history: the AirCore pages left the replica on 2026-10-25
Object.entries(progress).filter(([u, p]) => p.status === 'ok' && !new URL(u).pathname.startsWith('/lhg/')).forEach(([u]) => {
  const key = new URL(u).pathname.split('/').slice(1, 3).join('/');
  counts[key] = (counts[key] || 0) + 1;
});
console.log(`${template}: ${ok}/${todo.length} imported, ${noSnapshot.length} without snapshot; totals ${JSON.stringify(counts)}`);
