'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const run = (...args) => spawnSync(process.execPath, ['bin/lisankit.js',...args], {cwd:root, encoding:'utf8'});
const source = 'examples/en.json', bad = 'examples/ar.json', good = 'examples/ar.fixed.json';

test('clean check exits 0 and text includes summary', () => {
  const r = run(source,good,'--i18next','ar');
  assert.equal(r.status,0);
  assert.match(r.stdout,/10\/10 passed/);
});
test('failed check exits 1 and JSON goes to stdout', () => {
  const r = run('--json',source,bad,'--i18next','ar');
  assert.equal(r.status,1);
  assert.equal(r.stderr,'');
  assert.equal(JSON.parse(r.stdout).issues.length,5);
});
test('unreadable input gives structured error and exit 2', () => {
  const r = run(source,'not-found.json','--json');
  assert.equal(r.status,2);
  assert.equal(JSON.parse(r.stdout).error.code,'read');
});
test('invalid usage exits 2', () => {
  for (const args of [[],[source,bad,'--i18next'],[source,bad,'--bad'],[source,bad,good]]) {
    const r = run(...args);
    assert.equal(r.status,2);
    assert.match(r.stderr,/Usage/);
  }
});
test('help and version exit 0', () => {
  assert.equal(run('--help').status,0);
  assert.equal(run('--version').stdout.trim(),require('../package.json').version);
});
test('browser fixtures match CLI files and browser global exposes the same checker', () => {
  const ctx = vm.createContext({});
  for (const file of ['lib/check.js','web/sample.js']) {
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx);
  }
  const sample = vm.runInContext('sampleData',ctx);
  for (const key of ['en','ar','ar.fixed']) {
    assert.equal(sample[key],fs.readFileSync(path.join(root,'examples',key+'.json'),'utf8').trim());
  }
  const report = ctx.LisanKit.check(sample.en,sample.ar,{locale:'ar'});
  assert.deepEqual(JSON.parse(JSON.stringify(report)),JSON.parse(run(source,bad,'--i18next','ar','--json').stdout));
});
