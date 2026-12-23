import { readFileSync } from 'node:fs';
import { renderHome, navigation } from './pages.mjs';
import { dialogs } from './details.mjs';
import { renderCareer } from './career.mjs';
import { renderSkills } from './skills.mjs';

const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const symbols = new Map();
function icon(name) {
  if (!/^[a-z0-9-]+$/.test(name)) throw Error('Invalid icon');
  if (!symbols.has(name)) {
    const svg = readFileSync('node_modules/lucide-static/icons/' + name + '.svg', 'utf8');
    const paths = svg.split(/<svg[^>]*>/)[1].split('</svg>')[0];
    symbols.set(name, `<symbol id="i-${name}" viewBox="0 0 24 24">${paths}</symbol>`);
  }
  return `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
}

export function render(content, base) {
  symbols.clear();
  const D = JSON.parse(JSON.stringify(content), (_, v) => (typeof v === 'string' ? escape(v) : v));
  const { meta, person, ui, career } = D;
  const entries = new Map(
    [...career.projects, ...career.jobs, ...career.jobs.flatMap((j) => j.items)].map((e) => [e.id, e])
  );
  const ctx = {
    D,
    ui,
    person,
    icon,
    findItem: (id) => entries.get(id),
    feature: (id) => D.featured.find((f) => f.id === id),
    projectKeys: ['onmind', 'tabletop', 'ai-bag'],
    two: (n) => String(n).padStart(2, '0'),
    roleLabel: 'AI 應用與 iOS 開發',
  };
  const { mast, menu, baseBar, contacts, close } = navigation(ctx);
  const body = `<a class="skip" href="#main">${ui.skip}</a>
    <header id="mast">${mast}</header>
    <main class="mode-home" id="main" tabindex="-1">
      <div data-page="home" id="home">${renderHome(ctx)}</div>
      <div data-page="career" id="career" hidden>${renderCareer(content, icon)}</div>
      <div data-page="skills" id="skills" hidden>${renderSkills(content)}</div>
    </main>
    <footer id="base">${baseBar}</footer>
    ${menu}${dialogs(ctx, contacts, close)}`;
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${meta.title}</title>
<meta name="description" content="${meta.description}">
<meta name="theme-color" content="#010635">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_TW">
<meta property="og:title" content="${meta.title}">
<meta property="og:description" content="${meta.description}">
<meta property="og:url" content="${escape(base.href)}">
<meta property="og:image" content="${escape(new URL('assets/share.jpg', base).href)}">
<meta property="og:image:alt" content="${person.portrait}">
<link rel="icon" type="image/svg+xml" href="./assets/icon.svg">
<link rel="preload" href="./assets/jetbrains-mono.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="./assets/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="./site.css">
<script defer src="./qr.js"></script>
<script type="module" src="./site.js"></script>
</head>
<body id="top" class="still">
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="symbols" aria-hidden="true">${[
    ...symbols.values(),
  ].join('')}</svg>
${body}
</body>
</html>\n`;
}
