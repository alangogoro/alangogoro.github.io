import { featuredSection } from './details.mjs';

export function renderHome(ctx) {
  const { D, ui, person, icon, findItem, projectKeys, two, roleLabel } = ctx;
  const wordmark = `<h1 class="wordmark"><span class="sr-only">${person.name} ${person.english}</span><svg aria-hidden="true" viewBox="0 0 1000 72" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="miter" stroke-linecap="butt"> <path d="M5 70 51 6h4l47 64M21 48h65M144 3v63h75M247 70l46-64h4l47 64M263 48h65M383 70V6h3l76 60h3V2M632 17C621 7 606 5 591 5c-29 0-46 10-46 31s17 31 46 31c17 0 30-3 41-13M674 2v68M753 2v68M674 36h79M875 6h-76v60h77M799 35h65M916 70V6h2l76 60h2V2"/></svg></h1>`;
  function cover() {
    return `<section class="cover" id="summit" aria-label="首頁">
 <div class="terrain" aria-hidden="true"></div><div class="signal">${projectKeys
   .map(
     (id, i) =>
       `<a href="#work/${id}" class="waypoint" aria-label="前往 ${findItem(id).name}"><span>${two(i + 1)}　${
         findItem(id).name
       } ↗</span></a>`
   )
   .join('')}</div>
 <div class="cover-center"><p>${roleLabel}</p>${wordmark}
 <a class="descend" href="#about" aria-label="向下閱讀${ui.core}">${icon('arrow-down')}</a></div>
 <nav class="quicklinks" aria-label="精選作品">${projectKeys
   .map(
     (k, i) =>
       `<a href="#work/${k}"><span>${two(i + 1)}</span>${findItem(k).name} ${icon('arrow-up-right')}</a>`
   )
   .join('')}</nav>
 </section>`;
  }
  function about() {
    return `<section class="profile-scene chapter" id="about" aria-label="${ui.core}">
 <div class="profile-flex"><div class="bio">
 <p class="eyebrow">01　/　PROFILE</p>
 <h2>${person.name}<span lang="en">${person.english}</span></h2><div class="position">${D.home.keywords}</div>
 <h3>${ui.core}</h3><p class="flowtext">${D.home.summary}</p>
 <div class="linkline"><a class="solid-cta" href="#career">${D.nav.career} ${icon(
      'arrow-up-right'
    )}</a><a class="text-cta" href="#skills">${D.nav.skills} ${icon('arrow-up-right')}</a></div>
 </div><div class="portrait-frame">
 <div class="orbit o1"></div><div class="orbit o2"></div>
 <div class="profile-img" role="img" aria-label="${person.portrait}"></div>
 </div></div>
 <div class="stats">${D.home.metrics
   .map(
     (m) =>
       `<div><strong>${m.approx ? `<small>${m.approx}</small>` : ''}${m.value}</strong><b>${
         m.label
       }</b><span>${m.source}</span></div>`
   )
   .join('')}</div>
 </section>`;
  }
  function strengths() {
    return `<section class="strength-scene chapter" id="strengths" aria-label="${ui.strengths}">
 <div class="strength-art" aria-hidden="true"></div>
 <div class="strength-head"><p class="eyebrow">01.1　/　APPROACH</p><h2 class="scene-title">${
   ui.strengths
 }</h2><a class="text-cta" href="#skills">${D.nav.skills} ${icon('arrow-up-right')}</a></div>
 <div class="strength-list">${D.home.strengths
   .map(
     (s, i) => `<article><span class="st-icon">${icon(s.icon)}</span>
 <div><h3>${s.title}</h3><p>${s.body}</p><div class="evidence"><span>${ui.related}</span> ${s.links
       .map(
         (k) =>
           `<a href="#career/${k}">${findItem(k).short || findItem(k).name} ${icon('arrow-up-right')}</a>`
       )
       .join('')}</div></div></article>`
   )
   .join('')}</div></section>`;
  }

  return '<div class="journey">' + cover() + '</div>' + about() + strengths() + featuredSection(ctx);
}

export function navigation({ D, ui, person, icon, two }) {
  const brand = `<a href="#home" class="logo" aria-label="${person.name} · 回首頁"><svg aria-hidden="true" viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="4"><path d="M2 26 19 3l16 20M30 18 43 3l18 23"/></svg>${person.name}</a>`;

  const contactButton = `<button data-dialog="card" class="contact-btn" aria-haspopup="dialog" aria-label="聯絡我，${
    ui.card
  }">聯絡我 ${icon('arrow-up-right')}</button>`;
  const mast =
    brand +
    `<div class="top-actions">${contactButton}<button aria-label="開啟選單" aria-haspopup="dialog" class="nav-toggle" data-dialog="menu"><i></i><i></i></button></div>`;
  const contacts = `<div class="contact-links"><a href="${
    person.linkedin
  }" target="_blank" rel="noopener">${icon('linkedin')}${ui.linkedin}</a><a href="mailto:${
    person.email
  }">${icon('mail')}${ui.email}</a><a href="tel:${person.phone.replaceAll('-', '')}" aria-label="${
    ui.phone
  } ${person.phone}">${icon('phone')}${person.phone}</a></div>`;
  const close = `<button class="circle-link close-dialog" data-close aria-label="${ui.close}">${icon(
    'x'
  )}</button>`;
  const motion = `<button data-motion><span>${icon('pause')}暫停動態</span><span>${icon(
    'play'
  )}開啟動態</span></button>`;
  const routes = [
    ['home', D.nav.home],
    ['about', ui.core],
    ['strengths', ui.strengths],
    ['work/onmind', ui.selected],
    ['career', D.nav.career],
    ['skills', D.nav.skills],
  ];
  const menu = `<dialog class="index-modal" id="menu" aria-labelledby="menu-title">
   <div class="menu-inner">${close}<div class="menu-meta">${brand}</div><h2 class="eyebrow" id="menu-title">INDEX　 / 　網站導覽</h2>
   <nav aria-label="${ui.main}" class="index-links">${routes
    .map(([key, s], i) => `<a href="#${key}"><small>${two(i + 1)}</small>${s}${icon('arrow-up-right')}</a>`)
    .join('')}</nav>
   <div class="menu-under">${contactButton}<a href="${
    person.github
  }" target="_blank" rel="noopener" class="text-cta">${ui.github} ${icon(
    'arrow-up-right'
  )}</a>${motion}</div></div>
 </dialog>`;
  const baseBar = `<div class="foot-main"><nav aria-label="${ui.footer}">${Object.entries(D.nav)
    .map(([key, name]) => `<a href="#${key}" data-tab="${key}">${name}</a>`)
    .join('')}</nav>${contacts}</div>
 <div class="foot-small"><span>© ${new Date().getUTCFullYear()}　${person.name}　${
    person.english
  }</span>${motion}<a href="#top" aria-label="${ui.return}">${icon('arrow-up')}</a></div>`;
  return { mast, menu, baseBar, contacts, close };
}
