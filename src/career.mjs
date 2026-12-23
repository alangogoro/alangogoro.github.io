const sections = ['work', 'projects', 'education', 'awards'];

function escapeText(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderCareer(data, icon) {
  const { career, nav, ui } = JSON.parse(
    JSON.stringify({ career: data.career, nav: data.nav, ui: data.ui }),
    (_, value) => (typeof value === 'string' ? escapeText(value) : value)
  );

  function permalink({ id, name }) {
    return `<a class="career-link" href="#career/${id}" title="${ui.permalink}"
      aria-label="${name} ${ui.permalink}">${icon('link-2')}</a>`;
  }

  function projectMedia({ media, credit }) {
    if (media === undefined && !credit) return '';
    const image = media
      ? `<img src="./assets/${media.file}" width="${media.width}" height="${media.height}" alt="${media.alt}" loading="lazy">`
      : '';
    const caption = [
      media === null ? icon('image') + ui.pending : '',
      credit ? `<span>${credit}</span>` : '',
    ].join('');
    return `<figure class="career-media">${image}${
      caption ? `<figcaption>${caption}</figcaption>` : ''
    }</figure>`;
  }

  function details(item, isProduct = false) {
    const { id, name, context, role, body, bullets, tech, store } = item;
    if (store && new URL(store).protocol !== 'https:') throw Error('Invalid store URL for ' + id);
    const product = isProduct
      ? `<h3 class="career-product" translate="no">
          <span id="career-title-${id}">${name}</span><small>${context}</small>${permalink(item)}
        </h3>`
      : `<p class="career-role"><span>${ui.role}</span> ${role}${permalink(item)}</p>`;
    const wrapper = isProduct
      ? `article data-entry="${id}" aria-labelledby="career-title-${id}" tabindex="-1"`
      : 'div';
    return `<${wrapper} class="career-item">
      <div class="career-item-top">
        ${product}
        ${
          store
            ? `<a class="career-store" href="${store}" target="_blank" rel="noopener noreferrer"
          aria-label="${ui.store} ${name}">${ui.store} ${icon('arrow-up-right')}</a>`
            : ''
        }
      </div>
      ${body ? `<p class="career-lead">${body}</p>` : ''}
      <ul class="career-bullets">${bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
      <ul class="career-tech" aria-label="${ui.stack}" role="list">
        ${tech.map((t) => `<li translate="no">${t}</li>`).join('')}
      </ul>
      ${projectMedia(item)}
    </${isProduct ? 'article' : 'div'}>`;
  }

  function entry(item, index) {
    const { id, period, duration, company, position, items, name, context } = item;
    const title = items ? company || position : name;
    const subtitle = items ? (company ? position : items.map((i) => i.name).join(' · ')) : context;
    return `<article class="career-row" data-entry="${id}" aria-labelledby="career-title-${id}">
      <h2 class="career-heading">
        <button type="button" class="career-toggle"${items ? ` data-job="${id}"` : ''}
          aria-expanded="${index === 0}" aria-controls="career-details-${id}">
          <span class="career-date">${period}${duration ? `<small>${duration}</small>` : ''}</span>
          <span class="career-dot" aria-hidden="true"></span>
          <span class="career-name" id="career-title-${id}" translate="no">
            <span>${title}</span><small>${subtitle}</small>
          </span>
          <span class="career-switch" aria-hidden="true"></span>
          <span class="career-action">${ui.expand}</span><span class="career-action">${ui.collapse}</span>
        </button>
      </h2>
      <div class="career-details" id="career-details-${id}"${index ? ' hidden' : ''}>
        ${items ? items.map((i) => details(i, true)).join('') : details(item)}
      </div>
    </article>`;
  }

  function record(date, name, text) {
    return `<article class="career-row career-record">
      <span class="career-date">${date}</span><span class="career-dot" aria-hidden="true"></span>
      <div class="career-record-info"><h2 translate="no">${name}</h2><p>${text}</p></div>
    </article>`;
  }

  const panels = {
    work: career.jobs.map(entry),
    projects: career.projects.map(entry),
    education: career.education.map(([name, text, period]) => record(period, name, text)),
    awards: career.awards.map(([type, name, issuer]) => record(type, name, issuer)),
  };
  return `<section class="career-scene" aria-labelledby="career-title">
    <div class="career-intro">
      <p class="eyebrow" lang="en">02　/　EXPERIENCE</p>
      <h1 class="scene-title" id="career-title" tabindex="-1">${nav.career}</h1>
      <p class="career-summary">${career.intro}</p>
    </div>
    <div class="career-tabs" role="tablist" aria-label="${nav.career}">
      ${sections
        .map(
          (s) => `<a href="#career/${s}" role="tab" id="career-tab-${s}"
        aria-selected="${s === 'work'}" aria-controls="career/${s}"
        tabindex="${s === 'work' ? 0 : -1}" data-career-tab="${s}">${ui[s]}</a>`
        )
        .join('')}
    </div>
    ${sections
      .map(
        (s) => `<div class="career-panel" role="tabpanel" id="career/${s}"
      aria-labelledby="career-tab-${s}"${s === 'work' ? '' : ' hidden'}${
          s === 'awards' || s === 'education' ? ' tabindex="0"' : ''
        }>
      ${panels[s].join('')}
    </div>`
      )
      .join('')}
  </section>`;
}
