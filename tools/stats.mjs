// Writes site/content/stats.json (module, test and case counts) that the title screen reads; --check compares without writing.
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, buildGraph, findCycles, listFiles } from './graph.mjs';

export function computeStats(root = REPO_ROOT, generated = new Date().toISOString().slice(0, 10)) {
  const graph = buildGraph(root);
  const testFiles = listFiles(path.join(root, 'tests')).filter((file) => file.endsWith('.test.js'));
  let cases = 0;
  for (const file of testFiles) {
    cases += (fs.readFileSync(file, 'utf8').match(/^\s*test\(/gm) || []).length;
  }
  return { modules: graph.modules.size, tests: testFiles.length, cases, cycles: findCycles(graph).length, generated };
}

function main() {
  const target = path.join(REPO_ROOT, 'site', 'content', 'stats.json');
  const check = process.argv.includes('--check');
  let existing = null;
  if (fs.existsSync(target)) {
    try {
      existing = JSON.parse(fs.readFileSync(target, 'utf8'));
    } catch {
      existing = null;
    }
  }
  // In check mode the date is not part of freshness, so reuse the recorded one.
  const stats = computeStats(REPO_ROOT, check && existing ? existing.generated : undefined);
  const text = JSON.stringify(stats, null, 2) + '\n';
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) {
      console.error('stats: site/content/stats.json is stale; run npm run stats');
      process.exit(1);
    }
    console.log('stats: fresh');
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
  console.log(`stats: ${stats.modules} modules, ${stats.tests} tests, ${stats.cases} cases, ${stats.cycles} cycles`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  main();
}
