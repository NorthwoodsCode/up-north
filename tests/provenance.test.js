// Requires every file under site/assets (keyed by its path relative to site/) and every file under art/ (keyed art/<file>) to have a row
// in docs/provenance.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, listFiles } from '../tools/graph.mjs';

test('every asset and art file has a provenance row', () => {
  const provenancePath = path.join(REPO_ROOT, 'docs', 'provenance.md');
  assert.ok(fs.existsSync(provenancePath), 'docs/provenance.md missing');
  const rows = new Set();
  for (const line of fs.readFileSync(provenancePath, 'utf8').split('\n')) {
    const cell = line.match(/^\s*\|\s*`([^`]+)`/);
    if (cell) {
      rows.add(cell[1]);
    }
  }
  const siteDirectory = path.join(REPO_ROOT, 'site');
  const keyed = [
    ...listFiles(path.join(siteDirectory, 'assets')).map((file) => path.relative(siteDirectory, file)),
    ...listFiles(path.join(REPO_ROOT, 'art')).map((file) => path.relative(REPO_ROOT, file))
  ].map((relative) => relative.split(path.sep).join('/'));
  const missing = keyed.filter((relative) => !rows.has(relative));
  assert.deepEqual(missing, [], `files without a provenance row:\n${missing.join('\n')}`);
});
