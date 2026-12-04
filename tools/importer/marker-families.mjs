/* eslint-disable max-len -- patterns */
/**
 * The style markers the importers write and the site's old readers take (scripts.js decorateTextStyles, the blocks,
 * lh-edge's app JSON), by family, for tools that look for what is left of them: the collapse's report
 * (marker-collapse-cli.mjs), its loss check (collapse-loss-check.mjs) and the census of the published pages
 * (marker-census.mjs). A marker is a token in braces at the end of a heading, paragraph or list item ("{heading-small}",
 * "{full-width column-end}", "{spacer-30 from-768}"); data placeholders in braces ("{origin}", "{COUNT}", a form
 * pattern's "{1,3}") are content and are none of these, and neither is a brace group inside a URL ("…/booking/{locale}?
 * product=animal", "/{locale}/": inUrl, standing order 56).
 */

// a marker left after the collapse that must not be (the collapse's own check)
export const LEFT_MARKER = /\{(?:heading-|copytext-|full-width|limited-width|column-|caption|parallax|narrow|indent-\d|spacer|divider|autoplay|muted|loop|controls|round-play-button|size-\d|mobile|selected|small|blank|cart|login|locale|help|search|accessibility|notifications)[^}]*\}/;

// a token's family (the first that matches)
export const FAMILIES = [
  ['heading', /^heading-[a-z-]+$/],
  ['text-size', /^copytext-[a-z-]+$/],
  ['text-width', /^(full-width|limited-width)$/],
  ['column', /^column-[a-z-]+$/],
  ['separator', /^(spacer|divider)-\d+$|^(from|below)-768$/],
  ['caption', /^caption$/],
  ['parallax-narrow', /^(parallax|narrow)$/],
  ['indent', /^indent-\d{1,3}$/],
  ['video', /^(autoplay|muted|loop|controls|round-play-button|size-\d+x\d+|mobile)$/],
  ['form', /^selected$/],
  ['blank', /^blank$/],
  ['nav-role', /^(cart|login|locale|help|search|accessibility|notifications)$/],
  ['cell', /^cell-[a-z-]+$/],
];

// the app screens' markers (/content/mobile/…): "{spacer: medium}", "{spacer: medium, v2}", "{divider}", "{small}"
export const APP_MARKER = /\{(spacer:\s*[a-z0-9 ,-]+|divider|small)\}/g;

const BRACES = /\{([a-z][a-z0-9 ,:-]*)\}/g;

/** A token's family, or null (not a style marker). */
export const familyOf = (token) => (FAMILIES.find(([, re]) => re.test(token)) || [null])[0];

/**
 * Whether the brace group at [start, end) of a text is part of a URL (standing order 56): the run of text around it
 * without whitespace contains "://" or starts with "/". Such a group is the URL's data placeholder ("…/booking/{locale}?
 * product=animal", "/{locale}/"), never a marker; a marker stands after a space or alone ("text {heading-small}").
 * @param {string} text
 * @param {number} start
 * @param {number} end
 */
export function inUrl(text, start, end) {
  const s = String(text);
  let a = start;
  while (a > 0 && !/\s/.test(s[a - 1])) a -= 1;
  let b = end;
  while (b < s.length && !/\s/.test(s[b])) b += 1;
  const run = s.slice(a, b);
  return run.includes('://') || run.startsWith('/');
}

/**
 * The style markers of a text in order: [{ index, text, families }] (the one reading countMarkers, stripMarkers and
 * marker-guard.mjs take). A brace group counts only when all its tokens are markers ("{full-width column-end}": two),
 * so placeholders stay out, and never inside a URL (inUrl).
 * @param {string} text
 */
export function markerGroups(text) {
  const t = String(text);
  const out = [];
  [...t.matchAll(BRACES)].forEach((m) => {
    if (/:/.test(m[1])) return;
    const fams = m[1].split(/[\s,]+/).filter(Boolean).map(familyOf);
    if (fams.length && fams.every(Boolean)) out.push({ index: m.index, text: m[0], families: fams });
  });
  [...t.matchAll(APP_MARKER)].forEach((m) => out.push({ index: m.index, text: m[0], families: [`app ${m[1].split(':')[0]}`] }));
  return out.filter((g) => !inUrl(t, g.index, g.index + g.text.length)).sort((a, b) => a.index - b.index);
}

/**
 * The style markers in a text (an element's text or a whole document's): per family the tokens found (markerGroups).
 * @param {string} text
 * @returns {Object<string, number>}
 */
export function countMarkers(text) {
  const out = {};
  markerGroups(text).forEach((g) => g.families.forEach((f) => { out[f] = (out[f] || 0) + 1; }));
  return out;
}

/** The text without its style markers (for comparing a document before and after the collapse). */
export function stripMarkers(text) {
  const t = String(text);
  let out = '';
  let at = 0;
  markerGroups(t).forEach((g) => {
    out += t.slice(at, g.index);
    at = g.index + g.text.length;
  });
  return out + t.slice(at);
}

/** Whether a text holds a marker left after the collapse (LEFT_MARKER, a URL's placeholder aside: inUrl). */
export function hasLeftMarker(text) {
  const t = String(text);
  return [...t.matchAll(new RegExp(LEFT_MARKER.source, 'g'))].some((m) => !inUrl(t, m.index, m.index + m[0].length));
}
