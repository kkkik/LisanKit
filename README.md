<p align="center"><img src="docs/mark.svg" width="64" alt=""></p>
<h1 align="center">LisanKit</h1>
<p align="center">Check JSON translations for missing keys, broken placeholders and incomplete i18next plurals.</p>
<p align="center">
  <a href="README.ar.md">العربية</a> ·
  <a href="https://github.com/kkkik/LisanKit/archive/refs/heads/main.zip">Download ZIP</a> ·
  <a href="docs/reference.md">Reference</a> ·
  <a href="docs/reference.md#github-actions">GitHub Actions</a> ·
  <a href="LICENSE">MIT</a>
</p>

## Try it locally

Extract the ZIP, open [`index.html`](index.html) in your browser and select **English**. Both files stay on your device.

The Arabic example has **five issues**. Select **Line 2** beside `/welcome`, replace `{{user}}` with `{{name}}`, then press **Ctrl/Cmd + Enter**. Four issues remain.

<details>
<summary>Preview the editor and report</summary>

![LisanKit showing five issues in the Arabic translation](docs/english.png)

</details>

## Command line

Run from the project root with **Node.js 20+**. No packages to install.

```sh
node bin/lisankit.js examples/en.json examples/ar.json --i18next ar
```

```text
target:2 [source:2] variables "/welcome" — add {{name}}, remove {{user}}
target:3 [source:5] missing "/cart/item_many" — Add key
target:11 [source:8] empty "/profile" — Provide a non-blank translation
target:1 [source:9] missing "/help" — Add key
target:12 [source:1] extra "/support" — Check for an obsolete or misspelled key
6/11 passed · 5 issue(s)
```

Use `--json` for a machine-readable report. Omit `--i18next ar` to compare keys literally.

**Exit codes** · `0` clean · `1` translation issues · `2` invalid input

## Why is `item_many` missing?

English uses two cardinal plural forms. Arabic uses six. LisanKit derives the target forms from `Intl.PluralRules` and accepts an implicit count in words like **عنصران** (“two items”). It checks structure and placeholders. Translation quality still needs human review.

| Command | Result |
| --- | --- |
| `npm run demo` | Check the [corrected translation](examples/ar.fixed.json) |
| `npm test` | Run the engine and CLI tests |
| `npm run build` | Create a standalone `dist/LisanKit.html` |
