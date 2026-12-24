// Writes site/manifest.json and the modulepreload block of site/index.html from the static closure of site/main.js.
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, buildGraph, closureOf } from './graph.mjs';

const START_MARKER = '<!-- modulepreload:start -->';
const END_MARKER = '<!-- modulepreload:end -->';

export function computeManifest(root = REPO_ROOT) {
  const graph = buildGraph(root);
  if (!graph.modules.has('main.js')) {
    throw new Error('site/main.js is missing');
  }
  const closure = closureOf(graph, 'main.js');
  return { entry: 'main.js', modules: closure.modules, bytes: closure.bytes };
}

export function renderManifestJson(manifest) {
  return JSON.stringify(manifest, null, 2) + '\n';
}

export function renderIndex(indexText, manifest) {
  const start = indexText.indexOf(START_MARKER);
  const end = indexText.indexOf(END_MARKER);
  if (start < 0 || end < start) {
    return null;
  }
  const lineStart = indexText.lastIndexOf('\n', start) + 1;
  const indent = indexText.slice(lineStart, start).match(/^\s*/)[0];
  const links = manifest.modules.map((name) => `${indent}<link rel="modulepreload" href="./${name}">`);
  const block = [START_MARKER, ...links, indent + END_MARKER].join('\n');
  return indexText.slice(0, start) + block + indexText.slice(end + END_MARKER.length);
}

function main() {
  const check = process.argv.includes('--check');
  const jsonPath = path.join(REPO_ROOT, 'site', 'manifest.json');
  const indexPath = path.join(REPO_ROOT, 'site', 'index.html');
  let manifest;
  try {
    manifest = computeManifest();
  } catch (error) {
    console.error(`manifest: ${error.message}`);
    process.exit(1);
  }
  const jsonText = renderManifestJson(manifest);
  const indexText = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : null;
  const newIndex = indexText === null ? null : renderIndex(indexText, manifest);
  if (newIndex === null) {
    console.error('manifest: site/index.html is missing or has no modulepreload:start/end markers');
    process.exit(1);
  }
  const jsonCurrent = fs.existsSync(jsonPath) ? fs.readFileSync(jsonPath, 'utf8') : '';
  if (check) {
    if (jsonCurrent !== jsonText) {
      console.error('manifest: site/manifest.json is stale; run npm run manifest');
      process.exit(1);
    }
    if (indexText !== newIndex) {
      console.error('manifest: the modulepreload block in site/index.html is stale; run npm run manifest');
      process.exit(1);
    }
    console.log(`manifest: fresh, ${manifest.modules.length} modules, ${manifest.bytes} bytes`);
    return;
  }
  fs.writeFileSync(jsonPath, jsonText);
  fs.writeFileSync(indexPath, newIndex);
  console.log(`manifest: wrote ${manifest.modules.length} modules, ${manifest.bytes} bytes`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  main();
}
