function intro(heading, text) {
  return `<div class="intro"><h1 class="heading">${heading}</h1><p>${text}</p></div>`;
}

function projectMarkup({ icon, ui, bullets, tags, title }, project, isJob = false) {
  const { id, name, context, role, period, media, credit, store } = project;
  const label = isJob ? `【${name}（${context}）】` : title(project);
  const link = `<a class="anchor" href="#career/${id}" aria-label="${name} ${ui.permalink}">${icon(
    'link-2'
  )}</a>`;
  const image = media
    ? `<img src="./assets/${media.file}" alt="${media.alt}" width="${media.width}" height="${media.height}" loading="lazy">`
    : '';
  return `<article class="${
    isJob ? 'product' : 'project panel'
  }" data-entry="${id}" tabindex="-1" aria-labelledby="title-${id}">
    <div class="row">
      <div class="project-name"><h3 id="title-${id}" translate="no">${label}</h3>${link}</div>
      ${period ? `<span class="date">${icon('calendar-days')}${period}</span>` : ''}
    </div>
    ${role ? `<p class="role"><b>${ui.role}</b> ${role}</p>` : ''}
    ${project.body ? `<p>${project.body}</p>` : ''}
    ${bullets(project.bullets)}
    ${tags(project.tech)}
    ${
      store
        ? `<a class="store text-link" href="${store}">${ui.store} ${name}${icon('arrow-up-right')}</a>`
        : ''
    }
    ${
      media !== undefined
        ? `<figure class="media">${image}<figcaption>
      ${image ? '' : icon('image') + ui.pending}${credit ? `<span>${credit}</span>` : ''}
    </figcaption></figure>`
        : ''
    }
  </article>`;
}

function timeline(ctx) {
  const { career, ui, icon } = ctx;
  return `<section class="timeline" aria-label="${ui.work}">${career.jobs
    .map(
      (job) => `
    <article class="job panel" data-entry="${job.id}" tabindex="-1" aria-labelledby="position-${job.id}">
      <h2>
        <button aria-expanded="false" aria-controls="work-${job.id}" data-job="${job.id}">
          <span class="job-title" id="position-${job.id}" translate="no">${job.position}</span>
          <span class="job-meta">
            ${job.company ? `<strong>${job.company}</strong>` : ''}
            <span class="date">${icon('calendar-days')}${job.period}</span><span class="duration">（${
        job.duration
      }）</span>
          </span>
          <span class="toggle"><span class="open-label">${ui.expand}</span><span class="close-label">${
        ui.collapse
      }</span>${icon('chevron-down')}</span>
        </button>
      </h2>
      <div id="work-${job.id}" hidden>${job.items
        .map((project) => projectMarkup(ctx, project, true))
        .join('')}</div>
    </article>`
    )
    .join('')}</section>`;
}

export function careerPage(ctx) {
  const { career, ui, nav, icon } = ctx;
  return `${intro(nav.career, career.intro)}${timeline(ctx)}
  <section class="section">
    <h2 class="heading">${ui.projects}</h2>
    <div class="grid">${career.projects.map((project) => projectMarkup(ctx, project)).join('')}</div>
  </section>
  <section class="section">
    <h2 class="heading">${ui.education}</h2>
    <div class="schools panel">${career.education
      .map(
        ([school, degree, date]) => `
      <div class="school"><h3>${icon(
        'graduation-cap'
      )}${school}</h3><p>${degree}</p><span class="date">${date}</span></div>`
      )
      .join('')}
    </div>
  </section>
  <section class="section">
    <h2 class="heading">${ui.awards}</h2>
    <div class="awards grid">${career.awards
      .map(
        ([type, name, issuer]) => `
      <article class="panel"><span class="badge">${type}</span><h3>${name}</h3><p>${issuer}</p></article>`
      )
      .join('')}
    </div>
  </section>`;
}

export function skillsPage({ ui, skills, icon }) {
  return `${intro(ui.skills, skills.intro)}
  <div class="grid skills">${skills.groups
    .map(
      (group) => `
    <section class="panel skill">
      <h2>${icon(group.icon)}${group.title}</h2>
      <ul>${group.rows
        .map(
          ([skill, evidence, examples]) => `
        <li><div><strong translate="no">${skill}</strong><p>${examples}</p></div>
        ${evidence ? `<span class="badge ${evidence}">${skills.badges[evidence]}</span>` : ''}</li>`
        )
        .join('')}
      </ul>
    </section>`
    )
    .join('')}
  </div>`;
}
