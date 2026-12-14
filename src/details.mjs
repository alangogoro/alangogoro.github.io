function projectMeta({ career, icon, title }, feature, item, inDialog = false) {
  const job = career.jobs.find((entry) => entry.items.includes(item));
  return `<div class="meta">
      <span class="badge">${feature.category}</span>
      <span class="date">${icon('calendar-days')}${item.period || job.period}</span>
      ${inDialog ? '' : `<span>${feature.badge}</span>`}
    </div>
    <h3 translate="no">${title(item)}</h3>`;
}

function facts(feature) {
  return `<dl class="facts">${feature.facts
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}

export function featuredSection(ctx) {
  const { ui, featured, find, icon, bullets, tags } = ctx;
  return `<section class="section">
    <div class="row"><h2 class="heading">${ui.selected}</h2>
      <a class="text-link" href="#career">${ui.viewCareer}${icon('arrow-right')}</a>
    </div>
    <div class="grid">${featured
      .map((feature) => {
        const item = find(feature.id);
        const detail = feature.contribution ? ui.division : ui.details;
        const related = item.role ? ui.relatedProject : ui.relatedJob;
        return `<article class="featured panel">
        <div>
          ${projectMeta(ctx, feature, item)}
          <p class="lead">${feature.lead}</p>
          ${bullets(feature.bullets)}
          ${tags(item.tech.slice(0, 5))}
        </div>
        <div class="outcomes">
          ${facts(feature)}
          <div class="buttons">
            <button class="primary" aria-haspopup="dialog" aria-label="${detail} ${
          item.name
        }" data-dialog="case-${item.id}">${detail}</button>
            <a class="secondary" aria-label="${related} ${item.name}" href="#career/${
          item.id
        }">${related}${icon('arrow-up-right')}</a>
          </div>
        </div>
      </article>`;
      })
      .join('')}</div>
  </section>`;
}

function caseDialog(ctx, feature, close) {
  const { ui, find, tags, icon } = ctx;
  const item = find(feature.id);
  return `<dialog class="case" id="case-${item.id}" aria-label="${item.name}｜${item.context}">
    <div class="inside">
      ${close}
      ${projectMeta(ctx, feature, item, true)}
      <p class="assignment">${
        item.role || `${ctx.career.jobs.find((job) => job.items.includes(item)).position}｜${feature.badge}`
      }</p>
      <div class="comparison">
        ${
          feature.contribution
            ? `<section><h4>${icon('users-round')}${ui.contribution}</h4><p>${
                feature.contribution
              }</p></section>`
            : `<section class="problem"><h4>${icon('circle-alert')}${ui.problem}</h4><p>${
                feature.problem
              }</p></section>
           <section><h4>${icon('circle-check')}${ui.solution}</h4><p>${feature.solution}</p></section>`
        }
      </div>
      ${facts(feature)}
      <h4>${ui.implementation}</h4>
      <ol>${feature.steps.map((text) => `<li>${text}</li>`).join('')}</ol>
      ${tags(item.tech)}
      <button class="secondary end" data-close>${ui.close}</button>
    </div>
  </dialog>`;
}

export function dialogs(ctx) {
  const { ui, featured, find, icon, avatar, personName, contacts } = ctx;
  const close = `<button class="close" data-close aria-label="${ui.close}">${icon('x')}</button>`;
  return `<dialog id="card" aria-labelledby="card-title">
    <div class="inside">
      ${close}
      <h2 class="meta" id="card-title">${icon('id-card')}${ui.card}</h2>
      <div class="card-id">
        ${avatar}<h3>${personName}</h3><div class="qr" role="img" aria-label="${ui.qr}"></div>
      </div>
      <h4>${ui.highlights}</h4>
      <ul>${featured
        .map((feature) => `<li><strong>${find(feature.id).name}</strong><p>${feature.highlight}</p></li>`)
        .join('')}</ul>
      <button class="primary copy" data-copied="${ui.copied}">${icon('copy')}<span aria-live="polite">${
    ui.copy
  }</span></button>
      <div class="manual" hidden><label>${ui.manual}<input readonly type="url" name="website" aria-label="${
    ui.website
  }" autocomplete="off"></label></div>
      ${contacts()}
    </div>
  </dialog>
  ${featured.map((feature) => caseDialog(ctx, feature, close)).join('')}`;
}
