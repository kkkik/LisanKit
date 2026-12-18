# LisanKit reference

[Overview](../README.md) · [العربية](../README.ar.md)

## Browser

Choose **English** in the header to switch from Arabic. Drop a file on each editor or paste JSON. Set the target locale for i18next, or turn off plural checks for literal keys. **Ctrl/Cmd + Enter** reruns the check.

**Save report** exports all issues, including those hidden by filters. Reports include key paths, locations and variable names. **Save translation** downloads the current target as `translation.json`, even if issues remain. Download your changes before closing the tab. Original files stay unchanged.

## Command line

```text
node bin/lisankit.js SOURCE.json TARGET.json [--i18next LOCALE] [--json]
```

Use Node.js 20+ with full ICU data. The default is literal key comparison. With `--json`, stdout contains the complete report or a versioned object with an `error` field. Reports omit translation values.

## Comparison contract

- Catalog roots must be objects. Duplicate keys fail validation, including escaped equivalents. Locations are one-based key lines or array item lines. For missing entries, the nearest existing parent provides the location. A syntax error line is shown when available from the runtime.
- Paths use [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901). Dots are literal. Arrays are compared by index. Missing or extra branches expand to their leaves. Empty nested containers count once. A type mismatch stops traversal of that branch. Two empty roots have zero checks.
- A nonblank source string requires a nonblank translation. Simple placeholders such as `{0}`, `{name}`, `{{user.id}}` and `{{- html}}` are compared as sets. Reordering and repetition are allowed. Case, delimiter style and raw interpolation matter. Non-string scalars are checked for type only.
- The optional i18next mode uses a string ending in `_other` as a family anchor. It requires all cardinal categories from [Intl.PluralRules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules) for the target locale. A matching source form supplies the template, with `_other` as fallback. An explicit zero override is accepted even when optional. Only `{{count}}` is optional in plural messages, so Arabic dual forms can express a number implicitly. Keys such as `item_ordinal_other` are compared literally. Turn this mode off for unrelated suffixes. Locale data can differ across runtimes.
- Checks are structural. They cannot assess meaning, detect stale translations, or fully parse ICU MessageFormat, printf, custom interpolation formats or ordinal rules. Both runtime fallbacks and project-specific plural policies may differ from this checker.
- Limits per catalog are 2,000,000 UTF-16 units, 50,000 nodes including the root, 64 levels below the root, 4,096 units per pointer and 8,000,000 cumulative pointer units. The browser lists 50 issues at a time.

## Use in code

```js
const { check, InputError } = require('./lib/check.js');
try {
  const report = check('{"hello":"Hi {{name}}"}', '{"hello":"أهلًا {{user}}"}', { locale: 'ar' });
  console.log(report.issues[0]);
  // { code: 'variables', path: '/hello', sourceLine: 1, targetLine: 1,
  //   missing: ['{{name}}'], unexpected: ['{{user}}'] }
} catch (error) {
  if (!(error instanceof InputError)) throw error;
  console.error(error.side, error.code, error.line);
}
```

## GitHub Actions

[The workflow](../.github/workflows/ci.yml) runs tests and builds the single HTML file on Node 20, 22 and 24. It invokes [the composite action](../action.yml) on the corrected example. Download the standalone HTML from the Node 24 job artifact after a successful run.

To check another repository, add these steps to a job on `ubuntu-latest`. Replace FULL_COMMIT_SHA with the 40-character hash of the revision you trust and adjust the paths. The action repository must be accessible to the caller. Remove `locale` for literal keys.

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 24
  - uses: kkkik/LisanKit@FULL_COMMIT_SHA
    with:
      source: locales/en.json
      target: locales/ar.json
      locale: ar
```

## Development

Run `npm test` for engine and CLI tests, including 500 seeded catalog round trips and browser/CLI report parity. To run the optional UI checks with Python 3.10+, Playwright for Python and Chromium installed, first run `npm run build`, then `python tests/browser.py`. Set `CHROMIUM` to a browser executable if necessary. The tests serve local files in memory with the browser offline, exercise both HTML variants and check that interactions initiate no requests.

Keep browser fixtures in `web/sample.js` synchronized with `examples/`. The tests catch drift. Changes to validation belong in `lib/check.js` so the CLI and browser agree.

[MIT license](../LICENSE)
