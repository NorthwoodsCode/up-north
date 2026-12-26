// Tokenizer for the repository's JavaScript, used by tests/style.test.js; it owns no parsing, only the split into tokens.
//
// tokenize(source) returns [{type, text, line, start, end}] where type is one of:
//   id (identifier or keyword), num, str (quoted string), tpl (whole template literal, nested expressions and templates kept inside),
//   lc (line comment), bc (block comment), re (regex literal), p (punctuator, longest match: '=>', '>=', '===', '...').
// Whitespace is not a token; start and end are character offsets, so the gap between two tokens is source.slice(a.end, b.start).
//
// A '/' starts a regex only where it cannot be a division: at the start of the file, after one of ( , = : [ ! & | ? { } ;
// (or any other punctuator except ) ] ++ --), or after a keyword such as return, typeof or case. After an identifier, a number,
// a string, a template, a regex, ')' or ']' it is a division. Comments inside a template's ${ } expression are not understood.

const KEYWORDS_BEFORE_REGEX = new Set([
  'return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'throw', 'else', 'do', 'instanceof', 'yield', 'await',
]);
const NOT_BEFORE_REGEX = new Set([')', ']', '++', '--']);
const PUNCTUATORS = [
  '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>',
];
const NUMBER = /0[xXbBoO][0-9a-fA-F_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?/y;
const IDENTIFIER = /#?[\p{L}_$][\p{L}\p{N}_$]*/uy;

function fail(message, line) {
  throw new Error(`tokenize: ${message} at line ${line}`);
}

// Index just past the closing quote of the string that opens at `from`.
function endOfString(source, from, line) {
  const quote = source[from];
  let index = from + 1;
  while (source[index] !== quote) {
    if (index >= source.length || source[index] === '\n') {
      fail('unterminated string', line);
    }
    index += source[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

// Index just past the closing backtick of the template that opens at `from`; ${ } expressions may hold strings and templates.
function endOfTemplate(source, from, line) {
  let index = from + 1;
  while (source[index] !== '`') {
    if (index >= source.length) {
      fail('unterminated template', line);
    }
    if (source[index] === '\\') {
      index += 2;
    } else if (source[index] === '$' && source[index + 1] === '{') {
      index = endOfExpression(source, index + 2, line);
    } else {
      index += 1;
    }
  }
  return index + 1;
}

// Index just past the '}' that closes a template expression whose body starts at `from`.
function endOfExpression(source, from, line) {
  let index = from;
  let depth = 1;
  while (depth > 0) {
    const char = source[index];
    if (index >= source.length) {
      fail('unterminated template expression', line);
    }
    if (char === '`') {
      index = endOfTemplate(source, index, line);
    } else if (char === '\'' || char === '"') {
      index = endOfString(source, index, line);
    } else {
      depth += char === '{' ? 1 : char === '}' ? -1 : 0;
      index += 1;
    }
  }
  return index;
}

function endOfRegex(source, from, line) {
  let index = from + 1;
  let inClass = false;
  while (source[index] !== '/' || inClass) {
    if (index >= source.length || source[index] === '\n') {
      fail('unterminated regex', line);
    }
    if (source[index] === '\\') {
      index += 1;
    } else if (source[index] === '[') {
      inClass = true;
    } else if (source[index] === ']') {
      inClass = false;
    }
    index += 1;
  }
  index += 1;
  while (/[a-z]/.test(source[index] ?? '')) {
    index += 1;
  }
  return index;
}

function slashStartsRegex(previous) {
  if (!previous) {
    return true;
  }
  if (previous.type === 'p') {
    return !NOT_BEFORE_REGEX.has(previous.text);
  }
  return previous.type === 'id' && KEYWORDS_BEFORE_REGEX.has(previous.text);
}

export function tokenize(source) {
  const tokens = [];
  let index = 0;
  let line = 1;
  const take = (type, end) => {
    const text = source.slice(index, end).replace(/\r$/, '');
    tokens.push({ type, text, line, start: index, end: index + text.length });
    line += (source.slice(index, end).match(/\n/g) ?? []).length;
    index = end;
  };
  while (index < source.length) {
    const char = source[index];
    const previous = tokens[tokens.length - 1];
    if (char === '\n') {
      line += 1;
      index += 1;
    } else if (/\s/.test(char)) {
      index += 1;
    } else if (char === '/' && source[index + 1] === '/') {
      const newline = source.indexOf('\n', index);
      take('lc', newline < 0 ? source.length : newline);
    } else if (char === '/' && source[index + 1] === '*') {
      const close = source.indexOf('*/', index + 2);
      if (close < 0) {
        fail('unterminated block comment', line);
      }
      take('bc', close + 2);
    } else if (char === '\'' || char === '"') {
      take('str', endOfString(source, index, line));
    } else if (char === '`') {
      take('tpl', endOfTemplate(source, index, line));
    } else if (/\d/.test(char) || (char === '.' && /\d/.test(source[index + 1] ?? ''))) {
      NUMBER.lastIndex = index;
      take('num', NUMBER.exec(source)[0].length + index);
    } else if (/[\p{L}_$#]/u.test(char)) {
      IDENTIFIER.lastIndex = index;
      const match = IDENTIFIER.exec(source);
      take(match ? 'id' : 'p', index + (match ? match[0].length : 1));
    } else if (char === '/' && slashStartsRegex(previous)) {
      take('re', endOfRegex(source, index, line));
    } else {
      let operator = PUNCTUATORS.find((candidate) => source.startsWith(candidate, index)) ?? char;
      if (operator === '?.' && /\d/.test(source[index + 2] ?? '')) {
        operator = '?';
      }
      take('p', index + operator.length);
    }
  }
  return tokens;
}
