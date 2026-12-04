/* eslint-disable max-len, import/extensions -- patterns; the importer's modules */
/**
 * The import path's refusal of style markers (standing order 55 of 2026-12-04): nothing writes a style marker back into
 * DA or a local document. On 12 to 14 Nov re-imports and delta tools wrote markers into DA copies (B2B homepage,
 * Discover baggage, Brussels vibrant-senegal and checked-baggage, ITA pets-in-cabin, Austrian entryregulations); only the
 * publish gate kept them off live. Every writer that takes a document to DA or into content/ asks this module first:
 * da-upload.mjs (no media, no source write, no preview, no state entry for a refused document), collapse-docs.mjs (the
 * importers' last step: the importer exits non-zero), tools/library/build-library.mjs and upload-library.mjs.
 *
 * A marker is what marker-families.mjs countMarkers counts (every family and the app markers); data placeholders
 * ("{origin}", "{COUNT}", "{lang}", a pattern's "{1,3}") are content and pass. The document's text is read: its tags
 * taken out, so a marker the markup splits ("{heading-<em>small</em>}") is one too; attribute values are no text.
 */
import { countMarkers, familyOf, APP_MARKER } from './marker-families.mjs';

const BRACES = /\{([a-z][a-z0-9 ,:-]*)\}/g;

/** A document's text: its tags out (a .plain.html, a whole DA document or plain text). */
export const textOf = (html) => String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '');

/**
 * The style markers in a document's text, in document order, each as written ("{heading-small}",
 * "{full-width column-end}", "{spacer: medium, v2}"). Exactly the brace groups countMarkers counts.
 * @param {string} html
 * @returns {string[]}
 */
export function markersIn(html) {
  const text = textOf(html);
  const found = [];
  [...text.matchAll(BRACES)].forEach((m) => {
    if (/:/.test(m[1])) return;
    const tokens = m[1].split(/[\s,]+/).filter(Boolean);
    if (tokens.length && tokens.every((t) => familyOf(t))) found.push([m.index, m[0]]);
  });
  [...text.matchAll(new RegExp(APP_MARKER.source, 'g'))].forEach((m) => found.push([m.index, m[0]]));
  return found.sort((a, b) => a[0] - b[0]).map(([, m]) => m);
}

/** Whether a document's text holds a marker (countMarkers finds one). */
export const hasMarker = (html) => Object.keys(countMarkers(textOf(html))).length > 0;

/**
 * The markers left in a document, in the form marker-collapse-cli.mjs reports `left`: "<path>: <first three, ' | '>",
 * or null for a document without one.
 * @param {string} docPath
 * @param {string} html
 */
export function leftLine(docPath, html) {
  if (!hasMarker(html)) return null;
  return `${docPath}: ${markersIn(html).slice(0, 3).join(' | ')}`;
}

/**
 * The refusal of a document that holds a marker ("<path>: holds N style marker(s) (...), refused"), or null.
 * @param {string} docPath
 * @param {string} html
 */
export function markerRefusal(docPath, html) {
  if (!hasMarker(html)) return null;
  const all = markersIn(html);
  return `${docPath}: holds ${all.length} style marker${all.length === 1 ? '' : 's'} (${all.slice(0, 3).join(' | ')}${all.length > 3 ? ' | …' : ''}), refused`;
}
