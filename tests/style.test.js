// Enforces D-30: lines at most 140 characters and a leading // header comment on every module under site, tools and tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, listFiles } from '../tools/graph.mjs';

const MAX_LINE = 140;

function under(directory, test_) {
  return listFiles(path.join(REPO_ROOT, directory)).filter((file) => {
    const relative = path.relative(REPO_ROOT, file).split(path.sep).join('/');
    return !relative.startsWith('site/vendor/') && test_(file);
  });
}

function longLines(file) {
  const problems = [];
  fs.readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
    if (line.length > MAX_LINE) {
      problems.push(`${path.relative(REPO_ROOT, file)}:${index + 1} has ${line.length} characters`);
    }
  });
  return problems;
}

const isScript = (file) => file.endsWith('.js') || file.endsWith('.mjs');
const scripts = [...under('site', isScript), ...under('tools', isScript), ...under('tests', isScript)];

test('every script line is at most 140 characters', () => {
  assert.deepEqual(scripts.flatMap(longLines), []);
});

test('every script starts with a // header comment', () => {
  const missing = scripts.filter((file) => {
    const first = fs.readFileSync(file, 'utf8').split('\n').find((line) => line.trim() !== '');
    return first === undefined || !first.startsWith('//');
  });
  assert.deepEqual(missing.map((file) => path.relative(REPO_ROOT, file)), []);
});

test('every stylesheet line is at most 140 characters', () => {
  assert.deepEqual(under('site', (file) => file.endsWith('.css')).flatMap(longLines), []);
});
