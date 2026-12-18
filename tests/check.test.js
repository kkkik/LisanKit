'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { check, InputError, MAX_CHARS } = require('..');
const compare = (a, b, locale) =>
  check(JSON.stringify(a), JSON.stringify(b), locale === undefined ? {} : { locale });
const example = name => readFileSync(path.join(__dirname,'..','examples',name+'.json'), 'utf8');

test('demo reports five actionable problems and a corrected target passes', () => {
  const broken = check(example('en'), example('ar'), {locale:'ar'});
  assert.equal(broken.total, 11);
  assert.deepEqual(broken.counts, {missing:2, extra:1, variables:1, type:0, empty:1});
  assert.deepEqual(broken.issues.map(i=>i.path), ['/welcome','/cart/item_many','/profile','/help','/support']);
  assert.deepEqual(broken.issues[1], {
    code:'missing', path:'/cart/item_many', sourceLine:5, targetLine:3, required:[]
  });
  const clean = check(example('en'), example('ar.fixed'), {locale:'ar'});
  assert.equal(clean.passed, 10);
  assert.deepEqual(clean.issues, []);
});

test('literal comparison ignores text, key order and non-string values of the same type', () => {
  const r = compare({a: [1, true, null, 'Hi'], b:{}}, {b:{}, a:[0, false, null, 'أهلًا']});
  assert.equal(r.passed, 5);
  assert.equal(r.total, 5);
  assert.equal(r.categories, null);
});

test('empty catalogs contain no comparisons', () => assert.equal(compare({}, {}).total, 0));

test('one type error suppresses cascading differences', () => {
  const r = compare({a: [1,2], b: null, c: {name:'N'}}, {a:{}, b: false, c:''});
  assert.deepEqual(r.issues.map(i => [i.expected, i.actual]),
    [['array', 'object'], ['null', 'boolean'], ['object', 'string']]);
});

test('missing branches and excess array items report leaf paths', () => {
  const r = compare({x: [{a:1},[],{}], y:[1]}, {y:[2,3]});
  assert.deepEqual(r.issues.map(i=>i.path), ['/x/0/a','/x/1','/x/2','/y/1']);
  assert.equal(r.passed, 1);
});

test('JSON Pointer paths distinguish dots, slashes, empty keys and tildes', () => {
  const r = compare({'a.b': {'/': {'~': {'': 1}}}, a: {b: 1}}, {});
  assert.deepEqual(r.issues.map(i=>i.path), ['/a.b/~1/~0/', '/a/b']);
});

test('prototype-like keys are data', () => {
  const r = check('{"__proto__":{"k":1},"toString":false,"constructor":""}', '{}');
  assert.equal(r.issues.length, 3);
  assert.equal({}.k, undefined);
});

test('blank target fails unless source is blank too', () => {
  const r = compare({a:'Hello {id}', b:' ', c:''}, {a:'\u00a0\n', b:'', c:'OK'});
  assert.equal(r.passed, 2);
  assert.deepEqual(r.issues.map(i=>i.code), ['empty']);
});

test('variables accept repetition, whitespace, reordering and Unicode names', () => {
  const r = compare({a:'{0} {{ user.id }} {{اسم}}'}, {a:'{{اسم}} {0}{0} {{user.id}}'});
  assert.equal(r.passed, 1);
});

test('different delimiters, raw substitutions and unexpected variables are visible', () => {
  const [i] = compare({a:'{{x}} {y} {{- html}}'}, {a:'{x} {{ html }} {{y}}'}).issues;
  assert.deepEqual(i.missing, ['{y}','{{-html}}','{{x}}']);
  assert.deepEqual(i.unexpected, ['{x}','{{html}}','{{y}}']);
});

test('missing messages include placeholder names but no message content', () => {
  const r = compare({a:'Private {{x}}'}, {b:'Hidden'});
  assert.deepEqual(r.issues[0].required, ['{{x}}']);
  assert.doesNotMatch(JSON.stringify(r), /Private|Hidden/);
});

test('preserves line numbers across BOM, CR, LF, CRLF, escaped quotes and nested arrays', () => {
  const r = check('\ufeff{\r\n "a\\"b": [\r "x\\n",\n true]}', '{\n"a\\"b":[\n"",\n  1]}');
  assert.deepEqual(r.issues.map(i=>[i.path,i.sourceLine,i.targetLine]), [['/a"b/0',3,3],['/a"b/1',4,4]]);
});

test('duplicates found after decoding escaped characters, even if types differ', () => {
  assert.throws(() => check('{}', '{"a":{"e":{"b":true},\n"\\u0065":null}}'),
    {name:'InputError', code:'duplicate', side:'target', path:'/a/e', line:2});
});

test('rejects malformed JSON, trailing commas and non-object roots', () => {
  for (const bad of ['', '{', '{"x":1,}', '{"a":NaN}']) {
    assert.throws(() => check(bad,'{}'), e => e instanceof InputError && e.code === 'syntax');
  }
  for (const val of ['[]','null','"a"','2']) assert.throws(() => check('{}',val), {code:'root',side:'target'});
});

test('size, depth, path and node budgets are enforced', () => {
  assert.throws(() => check(' '.repeat(MAX_CHARS+1),'{}'), {code:'size'});
  assert.throws(() => check('{"a":'+'['.repeat(65)+'0'+']'.repeat(65)+'}', '{}'), {code:'complexity'});
  assert.throws(() => compare({['z'.repeat(4096)]:true},{}), {code:'complexity'});
  assert.throws(() => compare({items:Array(50000).fill(1)},{}), {code:'complexity'});
});

test('exact mode does not expand a plural-looking suffix', () => {
  const r = compare({s_other:'{{count}}'}, {s_other:'a',s_one:'b'});
  assert.equal(r.counts.variables, 1);
  assert.equal(r.counts.extra, 1);
});

test('Arabic has six cardinal forms, with optional count and required custom names', () => {
  const expected = ['zero','one','two','few','many','other'];
  const r = compare({x_other:'{{count}} {{unit}}'}, {x_two:'{{unit}}',x_zero:'Zero'}, 'ar-EG');
  assert.deepEqual(r.categories, expected);
  assert.equal(r.counts.missing,4);
  assert.equal(r.passed,1);
  assert.deepEqual(r.issues[0].missing, ['{{unit}}']);
});

test('target with fewer forms drops unused categories', () => {
  const r = compare({x_one:'One', x_other:'{{count}} things'}, {x_other:'品物'}, 'ja');
  assert.equal(r.total,1);
  assert.equal(r.passed,1);
});

test('optional zero override in English is checked if present', () => {
  const a = {x_one:'a', x_other:'b'};
  assert.equal(compare(a,a,'en').passed, 2);
  assert.equal(compare(a,{...a, x_zero:''},'en').counts.empty,1);
  assert.equal(compare(a,{...a, x_few:'x'},'en').counts.extra,1);
});

test('plural-specific templates win, unanchored and ordinal keys are literal', () => {
  const a = {x_one:'{{noun}}', x_other:'{{other}}', solo_one:'l', n_ordinal_other:'q'};
  const r = compare(a, a, 'en');
  assert.equal(r.passed, 4);
  assert.equal(r.total,4);
});

test('invalid and unsupported target locale are input errors', () => {
  for (const locale of ['bad_code', 'zz-ZZ', '', null]) {
    assert.throws(() => compare({},{},locale), {code:'locale'});
  }
});

test('500 deterministic nested JSON round trips retain all fields', () => {
  let seed = 2026;
  const next = n => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) % n);
  const keys = ['/', '~', '💡', 'س', '\n', '"', '\\', '\u0000', '__proto__'];
  function value(d) {
    const k = next(d ? 8 : 5);
    if (k < 5) return [null, true, 1.5e-7, '{{x}}', keys[next(keys.length)]][k];
    if (k === 5) return [value(d-1), value(d-1)];
    return { [keys[next(keys.length)]]:value(d-1), other:value(d-1) };
  }
  for (let i=0;i<500;i++) {
    const obj = {root:value(5)};
    assert.equal(check(JSON.stringify(obj), JSON.stringify(obj,null,2)).issues.length, 0);
  }
});
