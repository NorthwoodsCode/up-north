// Hashes the private forbidden-token list into tests/forbidden.sha256 (sorted unique SHA-256 hex); --check compares without writing.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO_ROOT } from './graph.mjs';

const TARGET = path.join(REPO_ROOT, 'tests', 'forbidden.sha256');

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function renderHashFile(listText) {
  const tokens = listText
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((line) => line.length > 0);
  const hashes = [...new Set(tokens.map(hashToken))].sort();
  return hashes.join('\n') + '\n';
}

function main() {
  const listPath = process.env.UP_NORTH_FORBIDDEN || path.join(os.homedir(), 'code', 'private', 'up-north-forbidden.txt');
  if (!fs.existsSync(listPath)) {
    console.error('forbid: private list not found (set UP_NORTH_FORBIDDEN)');
    process.exit(2);
  }
  const content = renderHashFile(fs.readFileSync(listPath, 'utf8'));
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, 'utf8') : '';
    if (current !== content) {
      console.error('forbid: tests/forbidden.sha256 differs from the private list; run npm run forbid');
      process.exit(1);
    }
    console.log(`forbid: ok, ${content.split('\n').length - 1} hashes match`);
    return;
  }
  fs.writeFileSync(TARGET, content);
  console.log(`forbid: wrote ${content.split('\n').length - 1} hashes`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  main();
}
