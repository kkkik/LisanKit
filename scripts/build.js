// Make a portable single HTML file from the same sources as the repository UI.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="web/style.css">', () => '<style>\n' + read('web/style.css') + '\n</style>')
  .replace(/<script src="([\w./-]+)"><\/script>/g, (_, file) =>
    '<script>\n' + read(file).replace(/<\/script/gi, '<\\/script') + '\n</script>');
if (/<script src=|<link rel="stylesheet"/.test(html)) throw new Error('Unbundled assets');
fs.mkdirSync(path.join(root,'dist'), {recursive:true});
fs.writeFileSync(path.join(root,'dist','LisanKit.html'), html);
