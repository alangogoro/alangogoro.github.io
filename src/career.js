// Keep the original #career/<id> permalinks, including products nested within a job.
export function bindCareer(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const entries = new Map([...root.querySelectorAll('[data-entry]')].map((el) => [el.dataset.entry, el]));
  const controlled = (button) => document.getElementById(button.getAttribute('aria-controls'));
  const toggles = (panel) => [...panel.querySelectorAll('.career-toggle')];

  function expand(panel, active) {
    for (const button of toggles(panel)) {
      button.setAttribute('aria-expanded', String(button === active));
      controlled(button).hidden = button !== active;
    }
  }

  function navigate(key, focus) {
    const entry = entries.get(key);
    const owner = entry?.closest('.career-row');
    const tab =
      tabs.find((t) => (owner ? controlled(t).contains(owner) : t.dataset.careerTab === key)) || tabs[0];
    for (const t of tabs) {
      const selected = t === tab;
      t.tabIndex = selected ? 0 : -1;
      t.setAttribute('aria-selected', String(selected));
      controlled(t).hidden = !selected;
    }
    const panel = controlled(tab);
    const button = (owner || panel).querySelector('.career-toggle');
    expand(panel, button);
    // A product link focuses the product, not the company at the top of the accordion.
    const target = entry
      ? owner === entry
        ? button
        : entry
      : tab.dataset.careerTab === key
      ? tab
      : root.querySelector('h1');
    if (focus) target.focus({ preventScroll: true });
    if (entry) target.scrollIntoView({ block: 'start', behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function onClick(event) {
    const button = event.target.closest('.career-toggle');
    if (!button) return;
    const panel = button.closest('[role="tabpanel"]');
    const opening = button.getAttribute('aria-expanded') !== 'true';
    expand(panel, opening ? button : null);
    const hash = opening ? 'career/' + button.closest('.career-row').dataset.entry : panel.id;
    history.replaceState(history.state, '', '#' + hash);
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function onKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    const isTab = tabs.includes(target);
    if (!isTab && !target.matches('.career-toggle')) return;
    if (isTab && event.key === ' ') {
      event.preventDefault();
      target.click();
      return;
    }
    const list = isTab ? tabs : toggles(target.closest('[role="tabpanel"]'));
    const index = list.indexOf(target);
    let next;
    switch (event.key) {
      case isTab ? 'ArrowRight' : 'ArrowDown':
        next = (index + 1) % list.length;
        break;
      case isTab ? 'ArrowLeft' : 'ArrowUp':
        next = (index + list.length - 1) % list.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = list.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (isTab) list[next].click(); // Route via the site-wide link handler, including history.
    else list[next].focus();
  }

  root.addEventListener('keydown', onKey);
  root.addEventListener('click', onClick);
  return {
    navigate,
    destroy() {
      root.removeEventListener('keydown', onKey);
      root.removeEventListener('click', onClick);
    },
  };
}
