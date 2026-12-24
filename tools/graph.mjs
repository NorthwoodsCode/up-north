// Builds the import graph of site/**/*.js (vendor excluded); shared by manifest, stats and the graph and budget tests.
// Static and dynamic imports both count for the layer and cycle checks; only static imports count for closures and budgets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FROM_CLAUSE = '(?:[^\'"()]*?\\s+from\\s+)?';
const REEXPORT = '\\*(?:\\s+as\\s+\\w+)?|\\{[^}]*\\}';
const IMPORT_PATTERN = new RegExp(
  `(?:^|[\\n;}])\\s*(?:import\\s+${FROM_CLAUSE}|export\\s+(?:${REEXPORT})\\s+from\\s+)['"]([^'"]+)['"]`,
  'g'
);

export function listFiles(directory) {
  if (!fs.existsSync(directory)) {
    return [];
  }
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...listFiles(full));
    } else if (entry.isFile()) {
      found.push(full);
    }
  }
  return found.sort();
}

export function listSiteModules(root = REPO_ROOT) {
  const siteDirectory = path.join(root, 'site');
  return listFiles(siteDirectory)
    .map((file) => path.relative(siteDirectory, file).split(path.sep).join('/'))
    .filter((relative) => relative.endsWith('.js') && !relative.startsWith('vendor/'));
}

export function isThreeSpecifier(specifier) {
  return specifier === 'three' || /(^|\/)vendor\/three[^/]*\.js$/.test(specifier);
}

const DYNAMIC_PATTERN = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;

export function parseDynamicSpecifiers(source) {
  const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const withoutLineComments = withoutBlockComments.replace(/^\s*\/\/.*$/gm, '');
  return [...withoutLineComments.matchAll(DYNAMIC_PATTERN)].map((match) => match[1]);
}

export function parseImportSpecifiers(source) {
  const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const withoutLineComments = withoutBlockComments.replace(/^\s*\/\/.*$/gm, '');
  const specifiers = [];
  for (const match of withoutLineComments.matchAll(IMPORT_PATTERN)) {
    specifiers.push(match[1]);
  }
  return specifiers;
}

function resolveSpecifier(fromModule, specifier) {
  const joined = path.posix.normalize(path.posix.join(path.posix.dirname(fromModule), specifier));
  return joined;
}

// Returns { modules: Map(name -> { imports (static+dynamic), staticImports, dynamicImports, specifiers, usesThree, bytes }), missing }
export function buildGraph(root = REPO_ROOT) {
  const modules = new Map();
  const missing = [];
  for (const name of listSiteModules(root)) {
    const full = path.join(root, 'site', name);
    const source = fs.readFileSync(full, 'utf8');
    const staticSpecifiers = parseImportSpecifiers(source);
    const dynamicSpecifiers = parseDynamicSpecifiers(source);
    const specifiers = [...staticSpecifiers, ...dynamicSpecifiers];
    const staticImports = [];
    const dynamicImports = [];
    let usesThree = false;
    for (const specifier of staticSpecifiers) {
      if (isThreeSpecifier(specifier)) {
        usesThree = true;
      } else if (specifier.startsWith('.')) {
        staticImports.push(resolveSpecifier(name, specifier));
      }
    }
    for (const specifier of dynamicSpecifiers) {
      if (isThreeSpecifier(specifier)) {
        usesThree = true;
      } else if (specifier.startsWith('.')) {
        dynamicImports.push(resolveSpecifier(name, specifier));
      }
    }
    const imports = [...new Set([...staticImports, ...dynamicImports])];
    modules.set(name, { imports, staticImports, dynamicImports, specifiers, usesThree, bytes: fs.statSync(full).size });
  }
  for (const [name, info] of modules) {
    for (const target of info.imports) {
      if (!modules.has(target) && !target.startsWith('vendor/')) {
        missing.push([name, target]);
      }
    }
  }
  return { modules, missing };
}

export function closureOf(graph, entry) {
  const seen = new Set();
  const pending = [entry];
  while (pending.length > 0) {
    const name = pending.pop();
    if (seen.has(name) || !graph.modules.has(name)) {
      continue;
    }
    seen.add(name);
    pending.push(...graph.modules.get(name).staticImports);
  }
  const names = [...seen].sort();
  const bytes = names.reduce((total, name) => total + graph.modules.get(name).bytes, 0);
  return { modules: names, bytes };
}

// Tarjan strongly connected components; returns the list of cycles (components of size > 1, or a self import).
export function findCycles(graph) {
  let counter = 0;
  const index = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const cycles = [];
  function visit(name) {
    index.set(name, counter);
    low.set(name, counter);
    counter += 1;
    stack.push(name);
    onStack.add(name);
    for (const target of graph.modules.get(name).imports) {
      if (!graph.modules.has(target)) {
        continue;
      }
      if (!index.has(target)) {
        visit(target);
        low.set(name, Math.min(low.get(name), low.get(target)));
      } else if (onStack.has(target)) {
        low.set(name, Math.min(low.get(name), index.get(target)));
      }
    }
    if (low.get(name) === index.get(name)) {
      const component = [];
      let member;
      do {
        member = stack.pop();
        onStack.delete(member);
        component.push(member);
      } while (member !== name);
      const selfImport = component.length === 1 && graph.modules.get(name).imports.includes(name);
      if (component.length > 1 || selfImport) {
        cycles.push(component.sort());
      }
    }
  }
  for (const name of graph.modules.keys()) {
    if (!index.has(name)) {
      visit(name);
    }
  }
  return cycles;
}
