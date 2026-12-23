const escape = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function renderSkills({ skills, ui, nav }) {
  const tabs = skills.groups
    .map(
      ({ title }, i) => `
    <button type="button" role="tab" class="skills-tab" id="skills-tab-${i}"
      aria-selected="${i === 0}" aria-controls="skills-panel-${i}" tabindex="${i ? -1 : 0}">
      <span class="skills-pin" aria-hidden="true"></span><span>${escape(title)}</span>
    </button>`
    )
    .join('');

  const panels = skills.groups
    .map(({ title, rows }, i) => {
      const sections = new Map();
      for (const [tech, type, source] of rows) {
        if (!sections.has(type)) sections.set(type, []);
        sections
          .get(type)
          .push(`<div><dt translate="no">${escape(tech)}</dt><dd>${escape(source)}</dd></div>`);
      }
      const evidence = [...sections]
        .map(
          ([type, list]) => `
      ${type ? `<h3 class="skills-type">${escape(skills.badges[type])}</h3>` : ''}
      <dl class="skills-rows">${list.join('')}</dl>`
        )
        .join('');
      return `<div class="skills-panel" id="skills-panel-${i}" role="tabpanel"
          aria-labelledby="skills-tab-${i}" aria-hidden="${i !== 0}" tabindex="${i ? -1 : 0}">
        <h2><span aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${escape(title)}</h2>
        ${evidence}
      </div>`;
    })
    .join('');

  return `<section class="skills-scene" aria-labelledby="skills-title">
    <div class="skills-intro">
      <div class="eyebrow">03　/　EXPERTISE</div>
      <h1 class="scene-title" id="skills-title">${escape(ui.skills)}</h1>
      <p>${escape(skills.intro)}</p>
    </div>
    <div class="skills-content">
      <div class="skills-globe">
        <div class="skills-map">
          <canvas aria-hidden="true"></canvas>
          <div class="skills-handle" aria-hidden="true"></div>
          <svg aria-hidden="true" class="skills-signal"></svg>
          <div role="tablist" aria-label="${escape(nav.skills)}">${tabs}</div>
        </div>
        <p class="skills-hint" aria-hidden="true" hidden>左右拖曳星球切換分類</p>
      </div>
      <div class="skills-sheet">
        <span class="skills-current" aria-live="polite" aria-atomic="true"></span>
        <div class="skills-browse">
          <button type="button" aria-label="上一個技術分類"></button>
          <button type="button" aria-label="下一個技術分類"></button>
        </div>
        ${panels}
      </div>
    </div>
  </section>`;
}
