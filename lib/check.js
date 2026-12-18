// Shared by the offline browser app and the CLI. No network or file access.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LisanKit = factory();
})(globalThis, function () {
  'use strict';
  const MAX_CHARS = 2_000_000;
  const MAX_NODES = 50_000;
  const CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];
  const suffix = /^(.*)_(zero|one|two|few|many|other)$/s;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const pointer = (base, key) => base + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1');

  class InputError extends Error {
    constructor(code, side, line = null, path = '') {
      super(code);
      Object.assign(this, { name: 'InputError', code, side, line, path });
    }
  }

  // Validate with the native parser first. Walk the original tokens as well:
  // JSON.parse alone silently drops duplicate keys and loses their locations.
  function parse(raw, side) {
    if (typeof raw !== 'string' || raw.length > MAX_CHARS) throw new InputError('size', side);
    const text = raw.replace(/^\uFEFF/, '');
    let data;
    try { data = JSON.parse(text); }
    catch (error) {
      const offset = /position (\d+)/.exec(error.message);
      const line = offset ? text.slice(0, Number(offset[1])).split(/\r\n?|\n/).length : null;
      throw new InputError('syntax', side, line);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new InputError('root', side);
    let cursor = 0, line = 1, count = 0, pathUnits = 0;
    const token = /"(?:[^"\\]|\\.)*"|[^\s[\]{},:"]+|[\[\]{},:]/y;
    function skip() {
      while (cursor < text.length && /\s/.test(text[cursor])) {
        if (text[cursor] === '\n' || (text[cursor] === '\r' && text[cursor+1] !== '\n')) line++;
        cursor++;
      }
    }
    function next() {
      skip();
      token.lastIndex = cursor;
      const match = token.exec(text);
      if (!match) throw new InputError('syntax', side, line);
      cursor = token.lastIndex;
      return match[0];
    }
    function read(path, depth, keyLine) {
      pathUnits += path.length;
      if (depth > 64 || ++count > MAX_NODES || path.length > 4096 || pathUnits > 8_000_000) {
        throw new InputError('complexity', side, keyLine);
      }
      const start = next();
      // A first occurrence may have a different type from a later duplicate.
      // Read its own tokens, not the last value retained by JSON.parse.
      if (start !== '{' && start !== '[') {
        const value = JSON.parse(start);
        if (typeof value === 'string') return { kind: 'string', value, line: keyLine };
        return { kind: value === null ? 'null' : typeof value, line: keyLine };
      }
      const node = { kind: start === '{' ? 'object' : 'array', line: keyLine };
      const children = node.children = new Map();
      skip();
      while (text[cursor] !== '}' && text[cursor] !== ']') {
        const childLine = line;
        const key = start === '{' ? JSON.parse(next()) : String(children.size);
        const childPath = pointer(path, key);
        if (children.has(key)) throw new InputError('duplicate', side, childLine, childPath);
        if (start === '{') next(); // colon
        children.set(key, read(childPath, depth+1, childLine));
        skip();
        if (text[cursor] === ',') { next(); skip(); }
      }
      next();
      return node;
    }
    skip();
    return read('', 0, line);
  }

  // Names are a set: translators may reorder or repeat a substitution.
  function variables(value) {
    const pattern = /\{\{\s*(?:-\s*)?([\p{L}\p{N}_$.-]+)\s*\}\}|(?<!\{)\{\s*([\p{L}\p{N}_$.-]+)\s*\}(?!\})/gu;
    const found = new Set();
    for (const match of value.matchAll(pattern)) {
      const name = match[1] || match[2];
      const raw = match[1] && /^\{\{\s*-/.test(match[0]);
      found.add(match[1] ? '{{' + (raw ? '-' : '') + name + '}}' : '{' + name + '}');
    }
    return [...found].sort();
  }

  function pluralCategories(locale) {
    if (typeof locale !== 'string' || !locale.trim()) throw new InputError('locale', 'target');
    try {
      if (!Intl.PluralRules.supportedLocalesOf([locale]).length) throw new Error();
      const names = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
      return CATEGORIES.filter(name => names.includes(name));
    } catch { throw new InputError('locale', 'target'); }
  }

  // An _other string anchors a family. Prefer a category-specific source
  // template, otherwise use _other. i18next permits an explicit zero override.
  function expectedChildren(node, target, categories) {
    if (!categories || node.kind !== 'object') return node.children;
    const result = new Map();
    for (const [key, child] of node.children) {
      const match = suffix.exec(key);
      const base = match?.[1];
      const fallback = match && node.children.get(base + '_other');
      if (child.kind !== 'string' || fallback?.kind !== 'string' || base.endsWith('_ordinal')) {
        result.set(key, child);
        continue;
      }
      if (match[2] !== 'other') continue;
      for (const form of CATEGORIES) {
        const name = base + '_' + form;
        if (!categories.includes(form) && !(form === 'zero' && target?.children.has(name))) continue;
        const template = node.children.get(name);
        if (template && template.kind !== 'string') continue;
        result.set(name, { ...(template || fallback), plural: true });
      }
    }
    return result;
  }

  // i18next always receives count when selecting a form. Languages can
  // express the number implicitly (for example, the Arabic dual).
  function substitutions(node, plural) {
    return variables(node.value).filter(v => !plural || v !== '{{count}}');
  }

  function check(sourceText, targetText, options = {}) {
    const categories = own(options, 'locale') ? pluralCategories(options.locale) : null;
    const source = parse(sourceText, 'source');
    const target = parse(targetText, 'target');
    const issues = [];
    let passed = 0;
    function compare(a, b, path, parentA, parentB) {
      const sourceLine = a?.line ?? parentA, targetLine = b?.line ?? parentB;
      function report(code, detail = {}) {
        issues.push({ code, path, sourceLine, targetLine, ...detail });
      }
      if (a && b && a.kind !== b.kind) {
        return report('type', { expected: a.kind, actual: b.kind });
      }
      if (a?.children || b?.children) {
        const expected = a ? expectedChildren(a, b, categories) : new Map();
        const actual = b?.children || new Map();
        if (expected.size || actual.size) {
          for (const [key, child] of expected) {
            compare(child, actual.get(key), pointer(path, key), sourceLine, targetLine);
          }
          for (const [key, child] of actual) {
            if (!expected.has(key)) compare(null, child, pointer(path, key), sourceLine, targetLine);
          }
          return;
        }
        if (!path) return;
      }
      if (!a) return report('extra');
      if (!b) return report('missing', a.kind === 'string' ? { required: substitutions(a, a.plural) } : {});
      if (a.kind === 'string') {
        if (a.value.trim() && !b.value.trim()) return report('empty');
        const expected = new Set(substitutions(a, a.plural));
        const actual = new Set(substitutions(b, a.plural));
        const missing = [...expected].filter(v => !actual.has(v));
        const unexpected = [...actual].filter(v => !expected.has(v));
        if (missing.length || unexpected.length) return report('variables', { missing, unexpected });
      }
      passed++;
    }
    compare(source, target, '', 1, 1);
    const counts = { missing: 0, extra: 0, type: 0, empty: 0, variables: 0 };
    for (const { code } of issues) counts[code]++;
    return {
      version: 1, locale: categories ? options.locale : null, categories,
      passed, total: passed + issues.length, counts, issues
    };
  }
  return { check, InputError, MAX_CHARS };
});
