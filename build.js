const { copyFileSync, mkdirSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const files = require('./files');

const dist = join(__dirname, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'vendor'), { recursive: true });

for (const [url, [source]] of files) {
  copyFileSync(join(__dirname, source), join(dist, url));
}

for (const [source, name] of [
  ['tone/build/Tone.js.LICENSE.txt', 'Tone.js.LICENSE.txt'],
  ['tone/LICENSE.md', 'tone-license.txt'],
  ['@fontsource/silkscreen/LICENSE', 'silkscreen-license.txt'],
]) {
  copyFileSync(join(__dirname, 'node_modules', source), join(dist, 'vendor', name));
}
