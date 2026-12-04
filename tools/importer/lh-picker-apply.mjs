/* eslint-disable no-console, max-len, import/extensions, import/no-extraneous-dependencies -- tooling; linkedom is a dev dependency */
/**
 * Adds lufthansa.com's passengers and cabin picker rows (parsers/flight-search-picker.js, the
 * rows the flight-search parser writes on later imports) to documents imported before: in each
 * document only its flight-search block with a flights tab gets them, each after the picker row
 * before it (else after its Traveller label row), in the document's own cell format (cells with
 * or without <p>; an empty value: an empty cell); rows it has already are kept as they are (run
 * twice, changed once). The rest of the document stays byte for byte.
 * The group booking link: the root's group travel page (www's groupBookingsUrl on every root,
 * /content/lh/markets/<cc>/<ll>/book-and-manage/group-travel).
 *
 * No style marker is written (standing order 55): the rows hold data placeholders only ({CABIN}, {COUNT}), and the
 * document as it would be written goes through the collapse (marker-collapse.mjs, forced, as a site's pass) and then
 * marker-guard.mjs's refusal; a document that still holds a marker is not written, the run names it and exits 1.
 *
 * Usage: node tools/importer/lh-picker-apply.mjs --list <paths> [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { pickerRows } from './parsers/flight-search-picker.js';
import { collapseHtml } from './marker-collapse.mjs';
import { markerRefusal } from './marker-guard.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** The block's start and end in the document (balanced divs), or null. */
function blockAt(html) {
  const start = html.search(/<div class="flight-search(?: [^"]*)?">/);
  if (start < 0) return null;
  let depth = 0;
  const re = /<\/?div\b[^>]*>/g;
  re.lastIndex = start;
  let m = re.exec(html);
  while (m) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return { start, end: m.index + m[0].length };
    m = re.exec(html);
  }
  return null;
}

/**
 * The document with the picker rows in its flight-search block.
 * @param {string} html the document (.plain.html)
 * @param {string} docPath its path (/<cc>/<ll>/...): the language and the root
 */
export function applyPicker(html, docPath) {
  const at = blockAt(html);
  if (!at) return html;
  const block = html.slice(at.start, at.end);
  const rowRe = /<div><div>(?:<p>)?([^<]+?)(?:<\/p>)?<\/div><div>([\s\S]*?)<\/div><\/div>/g;
  const rows = [...block.matchAll(rowRe)];
  const tabs = rows.find((r) => r[1].trim() === 'Tabs');
  const tabText = tabs ? tabs[2].replace(/<[^>]+>/g, '').trim() : '';
  // a search with a flights tab (no Tabs row: the flight search only)
  if (tabs && !/flights|flüge|flug/i.test(tabText)) return html;
  const p = block.includes('<div><div><p>');
  const cell = (v) => (p ? `<p>${v}</p>` : v);
  const [, cc, ll] = docPath.match(/^\/([a-z]{2})\/([a-z]{2})(\/|$)/) || [];
  if (!cc) return html;
  const all = pickerRows({ lang: ll, groupBookingsUrl: `/content/lh/markets/${cc}/${ll}/book-and-manage/group-travel` });
  // an empty value: an empty cell (a hint left out)
  const rowHtml = ([k, v]) => {
    let value = '';
    if (typeof v !== 'string') value = cell(`<a href="${esc(v.href)}">${esc(v.text)}</a>`);
    else if (v) value = cell(esc(v));
    return `<div><div>${cell(esc(k))}</div><div>${value}</div></div>`;
  };
  // each missing row after the picker row before it in the document (a document with 238's rows
  // gets 239's at their places), else after the traveller line, else after the trip types, else
  // at the block's end
  const byKey = Object.fromEntries(rows.map((r) => [r[1].trim(), r]));
  const fallback = byKey['Traveller label'] || byKey['Trip types'];
  const inserts = {};
  let previous = null;
  all.forEach((r) => {
    const [k] = r;
    if (byKey[k]) { previous = byKey[k]; return; }
    const anchor = previous || fallback;
    const insertAt = anchor ? at.start + anchor.index + anchor[0].length : at.end - '</div>'.length;
    inserts[insertAt] = (inserts[insertAt] || '') + rowHtml(r);
  });
  const points = Object.keys(inserts).map(Number).sort((a, b) => b - a);
  if (!points.length) return html;
  return points.reduce((out, i) => `${out.slice(0, i)}${inserts[i]}${out.slice(i)}`, html);
}

/**
 * The document as this tool writes it: the picker rows (applyPicker), then the collapse (forced); refused when a
 * style marker is left. Returns { html, refusal } (refusal null, or the message naming the path and its markers).
 * @param {string} html the document (.plain.html)
 * @param {string} docPath its path
 */
export function pickerDocument(html, docPath) {
  const withRows = applyPicker(html, docPath);
  const out = collapseHtml(withRows, {
    path: docPath, brand: 'lufthansa', parse: parseHTML, force: true,
  }).html;
  return { html: out, refusal: markerRefusal(docPath, out) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const argv = process.argv.slice(2);
  const list = argv[argv.indexOf('--list') + 1];
  const dry = argv.includes('--dry-run');
  let changed = 0;
  let refused = 0;
  fs.readFileSync(path.resolve(root, list), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean)
    .forEach((p) => {
      const file = path.join(root, 'content', `${p}.plain.html`);
      const html = fs.readFileSync(file, 'utf8');
      const { html: out, refusal } = pickerDocument(html, p);
      if (refusal) { refused += 1; console.log(refusal); return; }
      if (out === html) { console.log(`unchanged ${p}`); return; }
      changed += 1;
      if (!dry) fs.writeFileSync(file, out);
      console.log(`${dry ? 'would change' : 'changed'} ${p}`);
    });
  console.log(`${changed} documents ${dry ? 'would change' : 'changed'}${refused ? `, ${refused} refused for style markers` : ''}`);
  if (refused) process.exitCode = 1;
}
