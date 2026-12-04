/* eslint-disable max-len, import/extensions -- dev tooling; the site's modules */
/**
 * The Section Metadata Style choices (and the page's Headings choices) a site's library offers: only what that site's
 * theme reads (standing order 57), in the friendly "Label=value" form of scripts/style-markers.js SECTION_STYLE_LABELS.
 * scripts/token-free.js applies every section style on every brand; what a style then changes depends on the theme and
 * the CSS, so a style is read on a brand when:
 * - a heading choice (h1-compact … h4-large): the brand's theme has that choice on one of its page types
 *   (headingChoice; without it token-free.js adds nothing);
 * - small-print: the theme has a small text size (theme.text.small);
 * - wide-text: the theme's running text is not full width already (ITA's is: the style would change nothing);
 * - the spacing and divider styles: token-free.js draws them as separators for every live theme;
 * - the styles drawn by CSS (padded, column-view, parallax, narrow, limited-headings, links-…): a rule for their class in
 *   styles/styles.css (unscoped, or scoped to body.brand-<brand>) or in the brand's styles/themes/<brand>.css.
 * A theme that is not live reads none of them (its documents keep their markers), and its site gets no Style row.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  THEMES, themeFor, headingChoice, SECTION_STYLE_LABELS,
} from '../../scripts/style-markers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const HEADING_STYLE = /^h([1-6])-(large|compact|small)$/;
// the class a CSS-drawn style puts on the page (the section's own class, or the one token-free.js gives an element),
// and where the rule must name it: a section's class on a section, the quote's on a quote (a block's own .narrow option,
// TAP's hero-campaign, is another thing)
const CSS_CLASS = {
  padded: { cls: 'padded', context: /\.section\.padded/ },
  'column-view': { cls: 'column-view', context: /\.section\b[^ ,>+~]*\.column-view|\.column-view[^ ,>+~]*\.section\b/ },
  parallax: { cls: 'parallax', context: /p\.parallax/ },
  narrow: { cls: 'narrow', context: /blockquote/ },
  'limited-headings': { cls: 'limited-width' },
  'links-horizontal': { cls: 'links-horizontal' },
  'links-responsive': { cls: 'links-responsive' },
  'links-vertical': { cls: 'links-vertical' },
};
const SPACING = /^(space|divider)(-|$)/;

/** The selectors of a stylesheet (comments out), each one on its own. */
export function selectorsOf(css) {
  return [...String(css).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{/g)]
    .flatMap((m) => m[1].split(','))
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('@'));
}

/**
 * Whether a stylesheet has a rule for class `cls` that applies on brand `brand` (unscoped, or body.brand-<brand>), its
 * selector matching `context` too when given.
 */
export function cssReads(css, cls, brand, context = null) {
  const re = new RegExp(`\\.${cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_-])`);
  return selectorsOf(css).some((s) => {
    if (!re.test(s) || (context && !context.test(s))) return false;
    const scoped = [...s.matchAll(/body\.brand-([a-z0-9-]+)/g)].map((m) => m[1]);
    return !scoped.length || scoped.includes(brand);
  });
}

/** The stylesheets that draw a brand: styles.css and its theme's (styles/themes/<brand>.css, if any). */
export function brandCss(brand, dir = root) {
  const files = [path.join(dir, 'styles/styles.css'), path.join(dir, 'styles/themes', `${brand}.css`)];
  return files.filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
}

/** The brand's themes: its default and each of its page types (a heading choice read on one page type counts). */
const themesOf = (brand) => ['', ...Object.keys((THEMES[brand] || {}).pageTypes || {})].map((t) => themeFor(brand, t));

/**
 * The section styles a brand reads, in SECTION_STYLE_LABELS's order, each with why.
 * @param {string} brand a THEMES key (lufthansa, swiss, austrian, …)
 * @param {{ css?: string, themes?: object[] }} [opts] the stylesheets' text and the themes (tests)
 * @returns {{ value: string, label: string, why: string }[]}
 */
export function sectionStylesFor(brand, opts = {}) {
  const themes = opts.themes || themesOf(brand);
  if (!themes.length || !themes[0].live) return [];
  const css = opts.css ?? brandCss(brand);
  return Object.entries(SECTION_STYLE_LABELS).map(([value, label]) => {
    const h = value.match(HEADING_STYLE);
    let why = null;
    if (h) why = themes.some((t) => headingChoice(t, Number(h[1]), h[2])) ? `the theme's H${h[1]} ${h[2]} choice` : null;
    else if (value === 'small-print') why = themes.some((t) => t.text && t.text.small) ? 'the theme\'s small text' : null;
    else if (value === 'wide-text') why = themes.some((t) => !t.text || t.text.width !== 'full') ? 'running text not full width by default' : null;
    else if (SPACING.test(value)) why = 'separators (token-free.js)';
    else if (CSS_CLASS[value]) why = cssReads(css, CSS_CLASS[value].cls, brand, CSS_CLASS[value].context) ? `CSS .${CSS_CLASS[value].cls}` : null;
    return why ? { value, label, why } : null;
  }).filter(Boolean);
}

/** The options sheet's Section Metadata Style row for a brand, or null when its theme reads none. */
export function styleOptionRow(brand, opts) {
  const styles = sectionStylesFor(brand, opts);
  return styles.length ? { blocks: 'section-metadata', key: 'Style', values: styles.map((s) => `${s.label}=${s.value}`).join('|') } : null;
}

/** The page's Headings row (Metadata): the level choices the brand's theme has, or null. */
export function headingsOptionRow(brand, opts = {}) {
  const themes = opts.themes || themesOf(brand);
  if (!themes.length || !themes[0].live) return null;
  const choices = [['H2 large', 2, 'large'], ['H2 compact', 2, 'compact'], ['H3 large', 3, 'large']]
    .filter(([, level, choice]) => themes.some((t) => headingChoice(t, level, choice))).map(([l]) => `${l}=${l}`);
  return choices.length ? { blocks: 'metadata', key: 'Headings', values: choices.join('|') } : null;
}
