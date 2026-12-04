/* eslint-disable max-len, import/extensions */
/* Standing order 10 of 2026-11-12, item 3 (Discover): www's column-view headlines in heading-small that our documents
   have in a Columns Media cell. THEMES.discover keeps no such size in a cell (that measurement had the same page worse),
   so a re-import drops them. (The delta that wrote them into DA's copies as markers, heading-size-marks-apply.mjs, and its
   data rows were deleted with standing order 55: it wrote markers into DA copies.)
   Run: node --test test/discover-cell-headings-so10.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { themeFor } from '../scripts/style-markers.js';

test('Discover keeps no size in a cell', () => {
  assert.ok(!themeFor('discover').keepSizesIn);
});
