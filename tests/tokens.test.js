// tools/tokens.mjs is the ground the style rule stands on, so its reading of the repository's JavaScript is tested directly: token
// types and texts for each construct, division told from a regex by the previous token, templates with nested expressions, the
// documented misreads after ')' and '}', and the round trip of every script under site, tools and tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, listFiles } from '../tools/graph.mjs';
import { tokenize } from '../tools/tokens.mjs';

const brief = (source) => tokenize(source).map((token) => `${token.type}:${token.text}`);

test('identifiers, numbers, strings, punctuators and comments come out in order with their lines', () => {
  const tokens = tokenize("const a = 0x1f + .5e3; // note\n/* block */ let b = 'q\\'s' + `t${a}u`;");
  assert.deepEqual(tokens.map((token) => token.type),
    ['id', 'id', 'p', 'num', 'p', 'num', 'p', 'lc', 'bc', 'id', 'id', 'p', 'str', 'p', 'tpl', 'p']);
  assert.deepEqual(tokens.map((token) => token.line).slice(7), [1, 2, 2, 2, 2, 2, 2, 2, 2]);
  assert.equal(tokens[12].text, "'q\\'s'");
  assert.equal(tokens[14].text, '`t${a}u`');
});

test('a slash is a division after an operand and a regex after a punctuator or keyword', () => {
  assert.deepEqual(brief('a / b / c'), ['id:a', 'p:/', 'id:b', 'p:/', 'id:c']);
  assert.deepEqual(brief('(a) / 2'), ['p:(', 'id:a', 'p:)', 'p:/', 'num:2']);
  assert.deepEqual(brief('x[0] / 2'), ['id:x', 'p:[', 'num:0', 'p:]', 'p:/', 'num:2']);
  assert.deepEqual(brief('i++ / 2'), ['id:i', 'p:++', 'p:/', 'num:2']);
  assert.deepEqual(brief('x = /a=b,[/]c/gi.test(y)'), ['id:x', 'p:=', 're:/a=b,[/]c/gi', 'p:.', 'id:test', 'p:(', 'id:y', 'p:)']);
  assert.deepEqual(brief('return /x/;'), ['id:return', 're:/x/', 'p:;']);
  assert.deepEqual(brief('f(/x/, /y/)'), ['id:f', 'p:(', 're:/x/', 'p:,', 're:/y/', 'p:)']);
  assert.deepEqual(brief('a ? /x/ : /y/'), ['id:a', 'p:?', 're:/x/', 'p::', 're:/y/']);
});

test('the documented misreads: a regex right after ) is read as division and a division right after } as a regex', () => {
  assert.deepEqual(brief('if (a) /x/.test(b)').slice(4, 7), ['p:/', 'id:x', 'p:/']);
  assert.equal(brief('x = {} / 2 / 1')[4], 're:/ 2 /');
});

test('templates nest, optional chaining is one token, ?. before a digit is a conditional, and numbers carry separators and n', () => {
  assert.deepEqual(brief('`a${`b${c}`}d` + e'), ['tpl:`a${`b${c}`}d`', 'p:+', 'id:e']);
  assert.deepEqual(brief('a?.b?.[0]?.(c)'), ['id:a', 'p:?.', 'id:b', 'p:?.', 'p:[', 'num:0', 'p:]', 'p:?.', 'p:(', 'id:c', 'p:)']);
  assert.deepEqual(brief('a ?.5 : 1'), ['id:a', 'p:?', 'num:.5', 'p::', 'num:1']);
  assert.deepEqual(brief('1_000n + 0xffn'), ['num:1_000n', 'p:+', 'num:0xffn']);
});

test('an unterminated string, template or regex is an error that names the line', () => {
  assert.throws(() => tokenize("a\n'open"), /unterminated string at line 2/);
  assert.throws(() => tokenize('`open'), /unterminated template at line 1/);
  assert.throws(() => tokenize('x = /open\n'), /unterminated regex at line 1/);
});

test('offsets reproduce the text and the gaps between tokens hold only whitespace, for every script in the repository', () => {
  const scripts = ['site', 'tools', 'tests'].flatMap((directory) => listFiles(path.join(REPO_ROOT, directory)))
    .filter((file) => /\.(js|mjs)$/.test(file) && !path.relative(REPO_ROOT, file).startsWith('site/vendor/'));
  assert.ok(scripts.length > 100, `${scripts.length} scripts`);
  for (const file of scripts) {
    const source = fs.readFileSync(file, 'utf8');
    let at = 0;
    for (const token of tokenize(source)) {
      assert.match(source.slice(at, token.start), /^\s*$/, `${file}: gap before line ${token.line}`);
      assert.equal(source.slice(token.start, token.end), token.text, `${file}: text at line ${token.line}`);
      at = token.end;
    }
    assert.match(source.slice(at), /^\s*$/, `${file}: tail`);
  }
});
