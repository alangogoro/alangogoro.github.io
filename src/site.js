(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const main = $('main');
  const initialTitle = document.title;
  const pages = $$('[data-page]');
  const entries = $$('[data-entry]');
  const jobs = $$('[data-job]');
  const tabs = $$('[data-tab]');
  const card = $('#card');
  const copy = $('.copy');
  const copyLabel = $('.copy span');
  const originalLabel = copyLabel.textContent;
  const siteUrl =
    location.protocol === 'file:' ? $('meta[property="og:url"]').content : new URL('./', location.href).href;
  let opener;
  let resetLabel;
  history.scrollRestoration = 'manual';

  function setJob(active) {
    for (const button of jobs) {
      const open = button.dataset.job === active;
      button.setAttribute('aria-expanded', String(open));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    }
  }

  function renderRoute({ initial = false, restore, toggle } = {}) {
    const [slug, key] = location.hash.slice(1).split('/');
    const page = pages.find((p) => p.dataset.page === slug) || pages[0];
    const name = page.dataset.page;
    const entry = name === 'career' ? entries.find((el) => el.dataset.entry === key) : null;
    const owner = entry?.closest('.job');
    $('dialog[open]')?.close();
    for (const section of pages) section.hidden = section !== page;
    for (const tab of tabs) {
      if (tab.dataset.tab === name) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    document.title =
      name === 'home'
        ? initialTitle
        : $('.mast [aria-current]').textContent + '｜' + $('.brand span').textContent;
    setJob(owner?.dataset.entry);
    if (toggle) {
      toggle.focus({ preventScroll: true });
      toggle.scrollIntoView({ block: 'nearest' });
      return;
    }
    const target = entry || main;
    if (!initial) target.focus({ preventScroll: true });
    if (Number.isFinite(restore)) window.scrollTo(0, restore);
    else if (entry) entry.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }

  function navigate(hash, toggle) {
    if (hash !== location.hash) {
      history.replaceState({ y: scrollY }, '', location.href);
      history.pushState(null, '', hash);
    }
    renderRoute({ toggle });
  }
  window.addEventListener('popstate', (e) => renderRoute({ restore: e.state?.y }));
  renderRoute({ initial: true });

  function openDialog(trigger) {
    opener = trigger;
    const dialog = document.getElementById(trigger.dataset.dialog);
    if (dialog === card && !$('.qr svg')) {
      const code = qrcode(0, 'M');
      code.addData(siteUrl);
      code.make();
      $('.qr').innerHTML = code.createSvgTag({ scalable: true, cellSize: 4, margin: 16 });
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector('.close').focus({ preventScroll: true });
  }

  for (const dialog of $$('dialog')) {
    dialog.addEventListener('close', () => {
      opener?.focus({ preventScroll: true });
      clearTimeout(resetLabel);
      copyLabel.textContent = originalLabel;
      $('.manual').hidden = true;
    });
    // Keep keyboard traversal inside the dialog, including at the browser chrome boundary.
    dialog.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      const focusable = [...dialog.querySelectorAll('button, a[href], input')].filter(
        (el) => !el.closest('[hidden]')
      );
      const [first, last] = [focusable[0], focusable.at(-1)];
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
  }

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(siteUrl);
      $('.manual').hidden = true;
      copyLabel.textContent = copy.dataset.copied;
      clearTimeout(resetLabel);
      resetLabel = setTimeout(() => {
        copyLabel.textContent = originalLabel;
      }, 2400);
    } catch {
      clearTimeout(resetLabel);
      copyLabel.textContent = originalLabel;
      $('.manual').hidden = false;
      const input = $('.manual input');
      input.value = siteUrl;
      input.focus();
      input.select();
    }
  });

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (target.matches('dialog')) return target.close();
    if (target.closest('[data-close]')) return target.closest('dialog').close();
    const trigger = target.closest('[data-dialog]');
    if (trigger) return openDialog(trigger);
    const job = target.closest('[data-job]');
    if (job)
      return navigate(
        job.getAttribute('aria-expanded') === 'true' ? '#career' : '#career/' + job.dataset.job,
        job
      );
    const link = target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    if (['#main', '#top'].includes(link.hash)) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else navigate(link.hash);
  });
})();
