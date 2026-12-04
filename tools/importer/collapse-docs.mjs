/* eslint-disable no-console, max-len, import/no-extraneous-dependencies, import/extensions -- dev tooling */
/**
 * The importers' last step (token-free styling, step 2): their written documents through the
 * collapse (tools/importer/marker-collapse.mjs), in place, after every post-processing step that
 * may still write a marker (an importer's own steps, site-postprocess). No import writes markers.
 *
 * What the collapse leaves is refused (standing order 55, marker-guard.mjs): leftIn lists each
 * document that still holds a style marker (what marker-families.mjs countMarkers counts; data
 * placeholders pass) as marker-collapse-cli.mjs reports `left`, "<path>: a | b | c"; each is printed
 * and the importer that called this exits non-zero (process.exitCode 1). The document keeps the
 * collapse's result (fewer markers than the import wrote); da-upload.mjs refuses it as it is.
 *
 * Usage: collapseDocs(files, { brand: 'austrian', content: '<site>/content' }) -> {changed, totals, leftIn}
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { collapseHtml, totals } from './marker-collapse.mjs';
import { leftLine } from './marker-guard.mjs';

export default function collapseDocs(files, { brand, content }) {
  let changed = 0;
  const sum = { theme: 0, carrier: 0, hand: 0 };
  const leftIn = [];
  files.filter((f) => fs.existsSync(f)).forEach((f) => {
    const html = fs.readFileSync(f, 'utf8');
    const docPath = `/${path.relative(content, f).replace(/\.plain\.html$/, '')}`;
    const r = collapseHtml(html, { path: docPath, brand, parse: parseHTML });
    if (r.html !== html) {
      fs.writeFileSync(f, r.html);
      changed += 1;
    }
    const t = totals(r.stats);
    Object.keys(sum).forEach((k) => { sum[k] += t[k]; });
    const left = leftLine(docPath, r.html);
    if (left) leftIn.push(left);
  });
  console.log(`marker-collapse (${brand}): ${changed} of ${files.length} documents; markers to the theme ${sum.theme}, to carriers ${sum.carrier}, for a person ${sum.hand}`);
  if (leftIn.length) {
    console.error(`marker-collapse (${brand}): ${leftIn.length} document(s) still hold style markers, refused (the import fails):`);
    leftIn.forEach((l) => console.error(`  ${l}`));
    process.exitCode = 1;
  }
  return { changed, totals: sum, leftIn };
}
