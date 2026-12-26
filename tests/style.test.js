// Enforces D-30: lines at most 140 characters, a leading // header comment, spaces around assignment and comparison operators,
// a space after every comma (except before a closing bracket), a space between a control keyword and its bracket and after the
// ')' that closes an if/for/while/switch/catch head, on every script under site, tools and tests (not vendor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, listFiles } from '../tools/graph.mjs';
import { tokenize } from '../tools/tokens.mjs';

const MAX_LINE = 140;
const SPACED_OPERATORS = new Set([
  '=', '+=', '-=', '*=', '/=', '%=', '**=', '<<=', '>>=', '>>>=', '&=', '|=', '^=', '&&=', '||=', '??=',
  '==', '===', '!=', '!==', '<', '>', '<=', '>=', '=>',
]);
const SPACED_KEYWORDS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'else', 'return', 'do', 'try', 'finally', 'break', 'continue', 'throw',
]);
const CONTROL_KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch']);

function under(directory, accept) {
  return listFiles(path.join(REPO_ROOT, directory)).filter((file) => {
    const relative = path.relative(REPO_ROOT, file).split(path.sep).join('/');
    return !relative.startsWith('site/vendor/') && accept(file);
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

// Operators, commas, control keywords and control heads the tokenizer finds outside strings, templates, comments and regexes that
// break the spacing rule. A comma directly before a closing bracket is allowed. A keyword after '.' is a property name and is not
// checked. heads records, per open parenthesis, whether it opened an if/for/while/switch/catch head; a bare ';' after such a head
// (an empty body, or the end of a do-while) needs no space.
function spacingProblems(source) {
  const problems = [];
  const isSpace = (character) => character === undefined || /\s/.test(character);
  const tokens = tokenize(source);
  const heads = [];
  for (const [index, token] of tokens.entries()) {
    const next = tokens[index + 1];
    const previous = tokens[index - 1];
    if (token.type === 'id' && SPACED_KEYWORDS.has(token.text) && !(previous?.type === 'p' && previous.text === '.')) {
      if (next?.type === 'p' && (next.text === '(' || next.text === '{') && next.start === token.end) {
        problems.push(`line ${token.line}: '${token.text}' needs a space before '${next.text}'`);
      }
      continue;
    }
    if (token.type !== 'p') {
      continue;
    }
    const before = source[token.start - 1];
    const after = source[token.end];
    if (SPACED_OPERATORS.has(token.text) && !(isSpace(before) && isSpace(after))) {
      problems.push(`line ${token.line}: '${token.text}' needs a space on both sides`);
    } else if (token.text === ',' && !isSpace(after) && !')]}'.includes(after)) {
      problems.push(`line ${token.line}: ',' needs a space after it`);
    } else if (token.text === '(') {
      const beforeKeyword = tokens[index - 2];
      heads.push(previous?.type === 'id' && CONTROL_KEYWORDS.has(previous.text)
        && !(beforeKeyword?.type === 'p' && beforeKeyword.text === '.'));
    } else if (token.text === ')' && heads.pop() && next && next.start === token.end && next.text !== ';') {
      problems.push(`line ${token.line}: ')' closing a control head needs a space before '${next.text}'`);
    } else if ((token.text === ')' || token.text === '}') && next && next.start === token.end
      && ((next.type === 'id' && SPACED_KEYWORDS.has(next.text)) || (next.type === 'p' && next.text === '{'))) {
      problems.push(`line ${token.line}: '${token.text}' needs a space before '${next.text}'`);
    }
  }
  return problems;
}

test('the spacing check fails on unspaced operators and commas and passes on spaced code', () => {
  assert.deepEqual(spacingProblems('const a = 1;\nif (a >= 1 && a !== 2) { run(a, 2); }\n'), []);
  assert.equal(spacingProblems('const a=1;').length, 1);
  assert.equal(spacingProblems('const a =1;').length, 1);
  assert.equal(spacingProblems('if (a<b) {}').length, 1);
  assert.equal(spacingProblems('const f = (x)=>x;').length, 1);
  assert.equal(spacingProblems('run(a,b);').length, 1);
  assert.equal(spacingProblems('x +=1;').length, 1);
  assert.equal(spacingProblems('if(a) {}').length, 1);
  assert.equal(spacingProblems('if (a){}').length, 1);
  assert.equal(spacingProblems('if (a) {}else {}').length, 1);
  assert.equal(spacingProblems('if (a)return;').length, 1);
  assert.deepEqual(spacingProblems('if (a) {} else {}\nreturn x.return(1);'), []);
  assert.equal(spacingProblems('if (a)run();').length, 1);
  assert.equal(spacingProblems('for (let i = 0; i < n; i++)go(i);').length, 1);
  assert.equal(spacingProblems('while (f(a)(b))step();').length, 1);
  assert.deepEqual(spacingProblems('const g = f(a)(b);\nwhile (a) b();\nif (c) {\n}\n'), []);
  assert.deepEqual(spacingProblems('do {\n} while (a);\nfor (;;);\n'), []);
  assert.deepEqual(spacingProblems('const text = "a=1,b=2"; // c=3,d\nconst re = /[=,]/; const t = `${a}=1,2`;'), []);
});

test('every script spaces assignment and comparison operators, commas and control keywords', () => {
  const problems = scripts.flatMap((file) => {
    return spacingProblems(fs.readFileSync(file, 'utf8')).map((problem) => `${path.relative(REPO_ROOT, file)} ${problem}`);
  });
  assert.deepEqual(problems, []);
});
