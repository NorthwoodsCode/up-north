// Scans site/assets and art/ for image metadata, forbidden strings and missing provenance rows; --fix strips metadata with ffmpeg.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT, listFiles } from './graph.mjs';

const IMAGE_EXTENSIONS = ['.webp', '.png', '.jpg', '.jpeg'];

function sha(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function hasMetadata(file, buffer) {
  const text = buffer.toString('latin1');
  if (text.includes('Exif') || text.includes('<x:xmpmeta')) {
    return true;
  }
  return file.endsWith('.webp') && (text.includes('EXIF') || text.includes('XMP '));
}

function stripMetadata(file) {
  const extension = path.extname(file);
  const temporary = path.join(os.tmpdir(), `scan-assets-${process.pid}${extension}`);
  const result = spawnSync('ffmpeg', ['-y', '-i', file, '-map_metadata', '-1', '-c', 'copy', temporary], { encoding: 'utf8' });
  if (result.status !== 0) {
    return false;
  }
  fs.copyFileSync(temporary, file);
  fs.rmSync(temporary);
  return true;
}

function printableRuns(buffer) {
  return buffer.toString('latin1').match(/[\x20-\x7e]{4,}/g) || [];
}

function provenanceMissing(files) {
  const provenancePath = path.join(REPO_ROOT, 'docs', 'provenance.md');
  if (!fs.existsSync(provenancePath)) {
    return ['docs/provenance.md missing'];
  }
  const rows = new Set();
  for (const line of fs.readFileSync(provenancePath, 'utf8').split('\n')) {
    const cell = line.match(/^\s*\|\s*`([^`]+)`/);
    if (cell) {
      rows.add(cell[1]);
    }
  }
  const siteAssets = path.join(REPO_ROOT, 'site') + path.sep;
  return files
    .filter((file) => file.startsWith(siteAssets))
    .map((file) => path.relative(path.join(REPO_ROOT, 'site'), file).split(path.sep).join('/'))
    .filter((relative) => !rows.has(relative));
}

function main() {
  const fix = process.argv.includes('--fix');
  const hashFile = path.join(REPO_ROOT, 'tests', 'forbidden.sha256');
  const forbidden = new Set(fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').split('\n').filter(Boolean) : []);
  const files = [...listFiles(path.join(REPO_ROOT, 'site', 'assets')), ...listFiles(path.join(REPO_ROOT, 'art'))];
  const problems = [];
  for (const file of files) {
    const relative = path.relative(REPO_ROOT, file);
    let buffer = fs.readFileSync(file);
    if (IMAGE_EXTENSIONS.includes(path.extname(file)) && hasMetadata(file, buffer)) {
      if (fix && stripMetadata(file)) {
        buffer = fs.readFileSync(file);
        console.log(`scan-assets: stripped metadata from ${relative}`);
      } else {
        problems.push(`${relative}: EXIF or XMP metadata (run with --fix)`);
      }
    }
    let scanned = buffer;
    if (file.endsWith('.gz')) {
      try {
        scanned = zlib.gunzipSync(buffer);
      } catch {
        problems.push(`${relative}: not a valid gzip file`);
      }
    }
    for (const run of printableRuns(scanned)) {
      const words = run.toLowerCase().split(/[^a-z]+/).filter(Boolean);
      for (let position = 0; position < words.length; position += 1) {
        const candidates = [words[position]];
        if (position + 1 < words.length) {
          candidates.push(`${words[position]} ${words[position + 1]}`);
        }
        for (const candidate of candidates) {
          const hash = sha(candidate);
          if (forbidden.has(hash)) {
            problems.push(`${relative}: forbidden string, hash ${hash.slice(0, 8)}`);
          }
        }
      }
    }
  }
  for (const missing of provenanceMissing(files)) {
    problems.push(missing.startsWith('docs/') ? missing : `${missing}: no provenance row`);
  }
  if (problems.length > 0) {
    console.error(`scan-assets: ${problems.length} problem(s)`);
    for (const problem of problems) {
      console.error(`  ${problem}`);
    }
    process.exit(1);
  }
  console.log(`scan-assets: ok, ${files.length} files scanned`);
}

main();
