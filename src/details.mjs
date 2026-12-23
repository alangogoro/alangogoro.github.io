function factRows(f) {
  return `<dl class="fact-row">${f.facts
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
    .join('')}</dl>`;
}
function stack(values) {
  return `<ul class="technology" translate="no">${values.map((t) => `<li>${t}</li>`).join('')}</ul>`;
}

function caseTrace(id) {
  const paths = {
    onmind: 'M415 807 C480 858 540 856 609 820 S719 784 774 819 S856 843 894 837',
    talkmate:
      'M259 922 C242 895 250 860 270 837 C300 801 346 782 390 770 C449 754 510 749 570 742 C631 733 693 723 750 698 C777 685 812 669 818 636 C819 617 807 600 793 588 C780 575 758 562 761 540 C769 517 793 504 812 492 C833 478 855 465 870 444 C882 430 887 411 890 393',
    tabletop: 'M366 898 C482 849 578 877 610 842 S560 801 554 780 S607 746 660 752 S819 790 875 738 L968 738',
    'ai-bag':
      'M632 748 C609 619 459 658 507 600 S773 552 774 512 S626 478 702 423 Q743 390 847 380 C877 366 880 313 928 296',
  };
  return `<svg class="case-signal" viewBox="0 0 1254 1254" aria-hidden="true"><path d="${paths[id]}" class="glint" pathLength="1000" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`;
}

export function featuredSection(ctx) {
  const { D, ui, icon, findItem, projectKeys, two, feature } = ctx;
  function slide(id, i) {
    const f = feature(id),
      it = findItem(id),
      art = id === 'ai-bag' ? 'bag' : id,
      job = D.career.jobs.find((j) => j.items.includes(it));
    return `<article class="slide" data-slide="${id}" id="work/${id}" aria-label="${it.name}" ${
      i ? 'hidden' : ''
    }>
    <div class="work-body">
 <div class="art-piece" data-art="${id}" style="background-image:var(--${art})" aria-hidden="true">${caseTrace(
      id
    )}</div>
 <div class="work-text"><div class="work-meta"><span>${f.category}</span>${it.period || job.period}　·　${
      f.badge
    }</div>
 <h3>${it.name}</h3><span class="work-kind">${it.context}</span>
 <p class="work-lead">${f.lead}</p>
 <ul class="work-bullets">${f.bullets.map((t) => `<li>${t}</li>`).join('')}</ul>
 ${stack(it.tech.slice(0, 5))}
 <div class="linkline"><button class="solid-cta" data-dialog="case-${id}" aria-label="${
      f.contribution ? ui.division : ui.details
    } ${it.name}" aria-haspopup="dialog">${f.contribution ? ui.division : ui.details} ${icon(
      'arrow-up-right'
    )}</button>
 <a class="text-cta" href="#career/${id}">${it.role ? ui.relatedProject : ui.relatedJob} ${icon(
      'arrow-up-right'
    )}</a></div></div></div>
 ${factRows(f)}

  </article>`;
  }
  const switcher = (offset, label, arrow) =>
    `<a class="circle-link" href="#work/${projectKeys.at(offset)}" data-step="${Math.sign(
      offset
    )}" aria-label="${label}">${icon(arrow)}</a>`;
  return `<section id="work" class="chapter work-scene" aria-labelledby="work-title" aria-roledescription="輪播">
 <div class="project-head"><div><p class="eyebrow">01.2　/　SELECTED WORK</p><h2 class="scene-title" id="work-title">${
   ui.selected
 }</h2></div>
 <div class="project-switch"><span aria-live="polite" aria-atomic="true"><b>01</b> / ${two(
   projectKeys.length
 )}<i class="sr-only">${findItem(projectKeys[0]).name}</i></span>
 ${switcher(-1, '上一個專案', 'arrow-left')}${switcher(1, '下一個專案', 'arrow-right')}</div></div>
 ${projectKeys.map(slide).join('')}
 <nav aria-label="切換精選成就" class="work-index">${projectKeys
   .map(
     (k, i) => `<a href="#work/${k}" ${i ? '' : 'aria-current="true"'}>${two(i + 1)}　${findItem(k).name}</a>`
   )
   .join('')}<a href="#career">${ui.viewCareer} ${icon('arrow-up-right')}</a></nav>
 </section>`;
}
export function dialogs(ctx, contacts, closeButton) {
  const { D, ui, person, icon, findItem, projectKeys, two, roleLabel, feature } = ctx;
  function contactMarkup() {
    return `<div class="card-inner">${closeButton}<h2 class="eyebrow" id="card-title">CONTACT　 / 　${
      ui.card
    }</h2>
 <div class="id-main"><div class="id-photo" role="img" aria-label="${person.portrait}"></div>
 <div><h3>${person.name}</h3><span>${person.english}</span><p>${roleLabel}</p></div>
 <div class="qr-code" role="img" aria-label="${ui.qr}"></div></div>
 <h4>${ui.highlights}</h4>
 <div class="highlights">${projectKeys
   .map(
     (k) =>
       `<a href="#work/${k}"><strong>${findItem(k).name}</strong><span>${feature(k).highlight}</span>${icon(
         'arrow-up-right'
       )}</a>`
   )
   .join('')}</div>
 <button id="copy-url" data-copied="${ui.copied}" class="solid-cta">${icon('copy')}<span aria-live="polite">${
      ui.copy
    }</span></button>
 <div class="manual" hidden><label>${ui.manual}<input type="url" aria-label="${
      ui.website
    }" readonly autocomplete="off"></label></div>
 ${contacts}</div>`;
  }

  function caseMarkup(id) {
    const f = feature(id),
      i = findItem(id);
    return `<div class="decision-inner">${closeButton}<p class="eyebrow">${f.category}　 / 　${
      f.contribution ? ui.division : ui.details.slice(2)
    }</p>
 <p class="case-period">${
   i.period || D.career.jobs.find((j) => j.items.includes(i)).period
 }</p><h2 id="case-title-${id}">${i.name}<span>${i.context}</span></h2><p class="assignment">${
      i.role || D.career.jobs.find((j) => j.items.includes(i)).position + '｜' + f.badge
    }</p>
 <div class="approach">${(f.contribution
   ? [[ui.contribution, f.contribution]]
   : [
       [ui.problem, f.problem],
       [ui.solution, f.solution],
     ]
 )
   .map(([h, t]) => `<section><h3>${h}</h3><p>${t}</p></section>`)
   .join('')}</div>
 ${factRows(f)}
 <h3>${ui.implementation}</h3><ol class="case-steps">${f.steps
      .map((t, j) => `<li><span>${two(j + 1)}</span>${t}</li>`)
      .join('')}</ol>
 ${stack(i.tech)}<div class="case-end"><a href="#career/${id}" class="text-cta">${
      i.role ? ui.relatedProject : ui.relatedJob
    } ${icon('arrow-up-right')}</a><button class="text-cta" data-close>${ui.close} ${icon(
      'x'
    )}</button></div></div>`;
  }

  return `<dialog class="contact-modal" id="card" aria-labelledby="card-title">${contactMarkup()}</dialog>
 ${projectKeys
   .map(
     (id) =>
       `<dialog class="case-modal" id="case-${id}" aria-labelledby="case-title-${id}">${caseMarkup(
         id
       )}</dialog>`
   )
   .join('')}`;
}
