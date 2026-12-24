// Checks site/manifest.json against the entry budget (12 modules, 60 KiB), the 12 MiB asset budget and manifest freshness.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, buildGraph, closureOf, listFiles } from '../tools/graph.mjs';

const manifestPath = path.join(REPO_ROOT, 'site', 'manifest.json');

function readManifest() {
  assert.ok(fs.existsSync(manifestPath), 'site/manifest.json is missing: run npm run manifest');
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

test('the entry closure fits the module and byte budget', () => {
  const manifest = readManifest();
  assert.ok(manifest.modules.length <= 12, `${manifest.modules.length} modules, budget is 12`);
  assert.ok(manifest.bytes <= 61440, `${manifest.bytes} bytes, budget is 61440`);
});

test('site/assets totals at most 12 MiB', () => {
  const total = listFiles(path.join(REPO_ROOT, 'site', 'assets')).reduce((sum, file) => sum + fs.statSync(file).size, 0);
  assert.ok(total <= 12 * 1024 * 1024, `assets total ${total} bytes, budget is 12 MiB`);
});

test('the manifest matches the current import graph', () => {
  const manifest = readManifest();
  const graph = buildGraph();
  assert.ok(graph.modules.has('main.js'), 'site/main.js is missing');
  const closure = closureOf(graph, 'main.js');
  assert.deepEqual(manifest.modules, closure.modules, 'site/manifest.json is stale: run npm run manifest');
  assert.equal(manifest.bytes, closure.bytes, 'site/manifest.json bytes are stale: run npm run manifest');
});
