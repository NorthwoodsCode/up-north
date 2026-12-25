// Fails when any word or adjacent word pair in any text file hashes into tests/forbidden.sha256, without ever naming the word.
// This is deliberately broader than D-19's four locations: it walks the whole repository except the skipped paths below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', 'test-results', 'playwright-report']);
const SKIPPED_FILES = new Set(['package-lock.json', 'tests/forbidden.sha256']);
const BINARY_EXTENSIONS = new Set(['.woff2', '.png', '.jpg', '.webp', '.glb', '.gz', '.mp4', '.ico']);

function sha(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function walk(directory, found = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    const relative = path.relative(ROOT, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) {
        walk(full, found);
      }
    } else if (entry.isFile() && !SKIPPED_FILES.has(relative) && !BINARY_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      found.push({ full, relative });
    }
  }
  return found;
}

function findHits(text, forbidden) {
  const hits = [];
  const lines = text.toLowerCase().split('\n');
  let previous = null;
  lines.forEach((line, lineIndex) => {
    for (const word of line.split(/[^a-z]+/).filter(Boolean)) {
      const candidates = [word];
      if (previous !== null) {
        candidates.push(`${previous} ${word}`);
      }
      for (const candidate of candidates) {
        const hash = sha(candidate);
        if (forbidden.has(hash)) {
          hits.push(`line ${lineIndex + 1} hash ${hash.slice(0, 8)}`);
        }
      }
      previous = word;
    }
  });
  return hits;
}

test('no file contains a forbidden word or word pair', () => {
  const hashPath = path.join(ROOT, 'tests', 'forbidden.sha256');
  assert.ok(fs.existsSync(hashPath), 'tests/forbidden.sha256 missing; run npm run forbid');
  const forbidden = new Set(fs.readFileSync(hashPath, 'utf8').split('\n').filter(Boolean));
  assert.ok(forbidden.size > 0, 'tests/forbidden.sha256 is empty');
  const failures = [];
  for (const { full, relative } of walk(ROOT)) {
    const buffer = fs.readFileSync(full);
    if (buffer.includes(0)) {
      continue;
    }
    for (const hit of findHits(buffer.toString('utf8'), forbidden)) {
      failures.push(`${relative}: ${hit}`);
    }
  }
  assert.deepEqual(failures, [], `forbidden content found:\n${failures.join('\n')}`);
});

// Machine paths never belong in the tree. The patterns are built from parts so that this file does not match itself.
const MACHINE_PATHS = ['/' + 'tmp/', '/' + 'home/'];

test('no text file contains a machine path', () => {
  const failures = [];
  for (const { full, relative } of walk(ROOT)) {
    const buffer = fs.readFileSync(full);
    if (buffer.includes(0)) {
      continue;
    }
    const text = buffer.toString('utf8');
    for (const pattern of MACHINE_PATHS) {
      if (text.includes(pattern)) {
        failures.push(`${relative} contains ${pattern}`);
      }
    }
  }
  assert.deepEqual(failures, [], `machine paths found:\n${failures.join('\n')}`);
});
