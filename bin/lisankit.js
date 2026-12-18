#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { check, MAX_CHARS, InputError } = require('../lib/check.js');
const { version } = require('../package.json');

const usage = [
  'Usage: lisankit SOURCE.json TARGET.json [--i18next LOCALE] [--json]',
  '  --i18next ar    Expand _other families using target cardinal plural rules.',
  '  --json          Print a machine-readable report instead of text.',
  '  --help          Show usage.',
  '  --version       Show version.',
  'Exit codes: 0 clean, 1 translation issues, 2 input or usage error.'
].join('\n');

function read(file, side) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw new InputError('read', side);
    if (stat.size > MAX_CHARS * 3 + 3) throw new InputError('size', side);
    return new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError(e instanceof TypeError ? 'encoding' : 'read', side);
  }
}

function detail(issue) {
  switch (issue.code) {
    case 'missing': return 'Add key' + (issue.required?.length ? ' with ' + issue.required.join(', ') : '');
    case 'extra': return 'Check for an obsolete or misspelled key';
    case 'type': return 'Expected ' + issue.expected + ', found ' + issue.actual;
    case 'empty': return 'Provide a non-blank translation';
    case 'variables': return [
      ...issue.missing.map(v => 'add ' + v),
      ...issue.unexpected.map(v => 'remove ' + v)
    ].join(', ');
  }
}

// Escape control characters in keys before printing them in a terminal.
const quote = path => JSON.stringify(path).replace(/[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

function main(args) {
  const json = args.includes('--json');
  if (args.length === 1 && args[0] === '--help') { console.log(usage); return 0; }
  if (args.length === 1 && args[0] === '--version') { console.log(version); return 0; }
  const files = [], options = {};
  try {
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--json') continue;
      if (arg === '--i18next' && !options.locale && args[i+1] && !args[i+1].startsWith('-')) {
        options.locale = args[++i];
      } else if (arg.startsWith('-')) throw new InputError('usage', 'cli');
      else files.push(arg);
    }
    if (files.length !== 2) throw new InputError('usage', 'cli');
    const result = check(read(files[0], 'source'), read(files[1], 'target'), options);
    if (json) console.log(JSON.stringify(result, null, 2));
    else {
      for (const issue of result.issues) {
        console.log('target:' + issue.targetLine + ' [source:' + issue.sourceLine + '] ' +
          issue.code + ' ' + quote(issue.path) + ' — ' + detail(issue));
      }
      console.log(result.passed + '/' + result.total + ' passed · ' + result.issues.length + ' issue(s)');
    }
    return result.issues.length ? 1 : 0;
  } catch (e) {
    if (!(e instanceof InputError)) throw e;
    const { code, side, path, line } = e;
    if (json) console.log(JSON.stringify({ version: 1, error: { code, side, path, line } }));
    else {
      const hints = {
        read: 'Cannot open file', encoding: 'Use UTF-8', size: 'File exceeds size limit',
        syntax: 'Invalid JSON', root: 'Expected a JSON object at the root',
        duplicate: 'Duplicate key ' + quote(path), locale: 'Invalid or unsupported locale',
        complexity: 'Catalog exceeds complexity limits'
      };
      console.error(code === 'usage' ? usage : side + (line ? ':' + line : '') + ' — ' + hints[code]);
    }
    return 2;
  }
}
process.exitCode = main(process.argv.slice(2));
