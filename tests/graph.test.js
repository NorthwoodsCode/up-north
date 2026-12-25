// Enforces the D-04 layer rule, no import cycles, the forbidden import paths and the module-count and size budgets of the entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  REPO_ROOT, buildGraph, closureOf, findCycles, isThreeSpecifier, parseDynamicSpecifiers, parseImportSpecifiers
} from '../tools/graph.mjs';

const graph = buildGraph();
const layerOf = (name) => (name === 'main.js' ? 'main' : name.split('/')[0]);

function allowed(fromLayer, target) {
  const targetLayer = layerOf(target);
  if (targetLayer === 'main') {
    return false;
  }
  if (fromLayer === 'main' || fromLayer === 'shell') {
    return true;
  }
  if (fromLayer === 'content') {
    return targetLayer === 'content' || target === 'sim/util.js';
  }
  if (fromLayer === 'sim') {
    return targetLayer === 'sim' || targetLayer === 'content';
  }
  if (fromLayer === 'render') {
    return ['render', 'sim', 'content'].includes(targetLayer);
  }
  return false;
}

test('site/main.js exists', () => {
  assert.ok(fs.existsSync(path.join(REPO_ROOT, 'site', 'main.js')), 'site/main.js is missing');
});

test('every relative import resolves to a module', () => {
  assert.deepEqual(graph.missing, []);
});

test('the import graph has no cycles', () => {
  assert.deepEqual(findCycles(graph), []);
});

test('imports respect the layer rule', () => {
  const violations = [];
  for (const [name, info] of graph.modules) {
    const fromLayer = layerOf(name);
    for (const target of info.imports) {
      if (!allowed(fromLayer, target)) {
        violations.push(`${name} must not import ${target}`);
      }
    }
    if (info.usesThree && !['render', 'shell', 'main'].includes(fromLayer)) {
      violations.push(`${name} must not import three`);
    }
  }
  assert.deepEqual(violations, []);
});

test('render/light.js is the only render module that imports sim/winter.js', () => {
  const importers = [];
  for (const [name, info] of graph.modules) {
    if (name.startsWith('render/') && info.imports.includes('sim/winter.js')) {
      importers.push(name);
    }
  }
  assert.deepEqual(importers.sort(), ['render/light.js']);
});

test('no import path mentions a banned scope', () => {
  const bannedWords = ['casi' + 'no', 'pedes' + 'trian', 'weap' + 'on', 'anna' + 'belle'];
  const banned = new RegExp(bannedWords.join('|'), 'i');
  const violations = [];
  for (const [name, info] of graph.modules) {
    for (const specifier of info.specifiers) {
      if (banned.test(specifier)) {
        violations.push(`${name} imports ${specifier}`);
      }
    }
  }
  assert.deepEqual(violations, []);
});

test('only known specifiers are used for three', () => {
  for (const info of graph.modules.values()) {
    for (const specifier of info.specifiers) {
      if (!specifier.startsWith('.')) {
        assert.ok(isThreeSpecifier(specifier), `unexpected bare import ${specifier}`);
      }
    }
  }
});

test('the closure of site/main.js has at most 12 modules and 60 KB', () => {
  assert.ok(graph.modules.has('main.js'), 'site/main.js is missing');
  const closure = closureOf(graph, 'main.js');
  assert.ok(closure.modules.length <= 12, `${closure.modules.length} modules in the entry closure`);
  assert.ok(closure.bytes <= 60 * 1024, `${closure.bytes} bytes in the entry closure`);
});

test('the explore entry closure has at most 100 modules', (context) => {
  if (!graph.modules.has('render/world.js')) {
    context.skip('site/render/world.js does not exist yet');
    return;
  }
  const closure = closureOf(graph, 'render/world.js');
  assert.ok(closure.modules.length <= 100, `${closure.modules.length} modules in the explore closure`);
});

test('dynamic imports are parsed for the layer and cycle checks', () => {
  const source = "import a from './a.js';\nconst lazy = await import('../shell/testhook.js');\n// import('./commented.js')\n";
  assert.deepEqual(parseImportSpecifiers(source), ['./a.js']);
  assert.deepEqual(parseDynamicSpecifiers(source), ['../shell/testhook.js']);
});
