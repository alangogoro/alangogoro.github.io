import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { render } from './render.mjs';

const content = JSON.parse(readFileSync('content.zh-TW.json', 'utf8'));
const base = new URL((process.env.SITE_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '') + '/');
if (!['https:', 'http:'].includes(base.protocol)) throw Error('Invalid SITE_URL');

mkdirSync('dist/assets', { recursive: true });
for (const file of ['alan.webp', 'wave.webp', 'share.jpg', 'icon.svg']) {
  copyFileSync('assets/' + file, 'dist/assets/' + file);
}
for (const project of content.career.projects) {
  if (!project.media) continue;
  const { file, alt, width, height } = project.media;
  if (!/^[\w-]+\.(webp|png|jpg)$/.test(file) || !alt || !width || !height)
    throw Error('Invalid media: ' + project.id);
  copyFileSync('assets/' + file, 'dist/assets/' + file);
}
for (const font of ['space-grotesk', 'jetbrains-mono']) {
  const dir = 'node_modules/@fontsource-variable/' + font;
  copyFileSync(dir + '/files/' + font + '-latin-wght-normal.woff2', 'dist/assets/' + font + '.woff2');
  copyFileSync(dir + '/LICENSE', 'dist/assets/' + font + '-license.txt');
}
copyFileSync('node_modules/lucide-static/LICENSE', 'dist/assets/lucide-license.txt');
copyFileSync('node_modules/qrcode-generator/dist/qrcode.js', 'dist/qr.js');
copyFileSync('src/site.css', 'dist/site.css');
copyFileSync('src/site.js', 'dist/site.js');
writeFileSync('dist/index.html', render(content, base));
