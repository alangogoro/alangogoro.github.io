import { readFileSync } from 'node:fs';
import { careerPage, skillsPage } from './pages.mjs';
import { featuredSection, dialogs } from './details.mjs';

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
  return `<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
}

function helpers(data) {
  const { ui, person, career } = data;
  const all = [...career.jobs, ...career.jobs.flatMap((job) => job.items), ...career.projects];
  const find = (id) => all.find((entry) => entry.id === id);
  const navigation = (label) =>
    `<nav aria-label="${label}">${Object.entries(data.nav)
      .map(([route, text]) => `<a href="#${route}" data-tab="${route}">${text}</a>`)
      .join('')}</nav>`;
  const contacts = () => `<div class="contacts">
    <a href="${person.linkedin}">${icon('linkedin')}${ui.linkedin}</a>
    <a href="mailto:${person.email}">${icon('mail')}${ui.email}</a>
    <a href="tel:${person.phone.replaceAll('-', '')}" aria-label="${ui.phone} ${person.phone}">${icon(
    'phone'
  )}${person.phone}</a>
  </div>`;
  const tags = (tech) =>
    `<ul class="tags" aria-label="${ui.stack}" translate="no">${tech
      .map((t) => `<li>${t}</li>`)
      .join('')}</ul>`;
  const bullets = (list) =>
    `<ul class="bullets">${list
      .map((line) => `<li>${icon('check')}<span>${line}</span></li>`)
      .join('')}</ul>`;
  const avatar = `<img class="avatar" src="./assets/alan.webp" width="40" height="40" alt="">`;
  const personName = `<span translate="no">${person.name}</span><span lang="en" translate="no">${person.english}</span>`;
  const title = (item) => `<span>${item.name}</span><span class="context">｜${item.context}</span>`;
  return { ...data, icon, find, navigation, contacts, tags, bullets, avatar, personName, title };
}

function header({ navigation, ui, avatar, person, personName }) {
  return `<a class="skip" href="#main">${ui.skip}</a>
    <header class="mast"><div class="wrap bar">
      <a href="#home" class="brand">${avatar}${personName}</a>
      ${navigation(ui.main)}
      <div class="actions">
        <a class="github" href="${person.github}" aria-label="${ui.github}">${icon('github')}</a>
        <button class="primary" data-dialog="card" aria-haspopup="dialog">${icon('id-card')}${
    ui.card
  }</button>
      </div>
    </div></header>`;
}

function hero({ home, person, personName, ui }) {
  return `<section class="hero panel" aria-labelledby="profile">
    <div class="bio">
      <div class="portrait"><img src="./assets/alan.webp" alt="${
        person.portrait
      }" width="580" height="581" fetchpriority="high"></div>
      <div class="identity">
        <p class="keywords">${home.keywords}</p>
        <h1 id="profile">${personName}</h1>
      </div>
      <div class="summary">
        <h2>${icon('target')}${ui.core}</h2>
        <p>${home.summary}</p>
      </div>
    </div>
    <dl class="metrics">${home.metrics
      .map(
        (m) => `<div class="metric">
      <dt>${m.label}</dt>
      <dd class="value">${icon(m.icon)}${m.approx ? `<small>${m.approx}</small> ` : ''}${m.value}</dd>
      <dd class="source">${m.source
        .split('｜')
        .map((part) => `<span>${part}</span>`)
        .join('<span class="separator">｜</span>')}</dd>
    </div>`
      )
      .join('')}</dl>
  </section>`;
}

function strengths({ home, find, ui }) {
  return `<section class="section" aria-labelledby="strengths">
    <h2 class="heading" id="strengths">${ui.strengths}</h2>
    <div class="strengths grid">${home.strengths
      .map(
        (s) => `<article class="panel strength">
      <div class="tile">${icon(s.icon)}</div>
      <h3>${s.title}</h3><p>${s.body}</p>
      <div class="links"><span>${ui.related}</span> ${s.links
          .map(
            (id) => `<a href="#career/${id}">${find(id).short || find(id).name}${icon('arrow-up-right')}</a>`
          )
          .join(' ')}
      </div>
    </article>`
      )
      .join('')}</div>
  </section>`;
}

function footer({ navigation, contacts, personName, ui }) {
  return `<footer><div class="wrap">
    <div class="row">${navigation(ui.footer)}${contacts()}</div>
    <div class="row copyright"><span>© ${new Date().getUTCFullYear()} ${personName}</span>
      <a href="#top" aria-label="${ui.return}">${icon('arrow-up')}</a>
    </div>
  </div></footer>`;
}

export function render(content, base) {
  const ctx = helpers(
    JSON.parse(JSON.stringify(content), (_, value) => (typeof value === 'string' ? escape(value) : value))
  );
  const { meta, person } = ctx;
  const body = `${header(ctx)}
    <main class="wrap" id="main" tabindex="-1">
      <div data-page="home">${hero(ctx)}${strengths(ctx)}${featuredSection(ctx)}</div>
      <div data-page="career" hidden>${careerPage(ctx)}</div>
      <div data-page="skills" hidden>${skillsPage(ctx)}</div>
    </main>
    ${footer(ctx)}${dialogs(ctx)}`;
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${meta.title}</title>
<meta name="description" content="${meta.description}">
<meta name="theme-color" content="#080d12">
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
<script defer src="./site.js"></script>
</head>
<body id="top">
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="symbols" aria-hidden="true">${[
    ...symbols.values(),
  ].join('')}</svg>
${body}
</body>
</html>\n`;
}
