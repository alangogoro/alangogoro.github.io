import { bindCareer } from './career.js';
import { bindSkills } from './skills.js';
import { bindTerrain } from './terrain.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const main = $('#main'),
  mast = $('#mast'),
  cover = $('.cover'),
  card = $('#card');
const pages = $$('[data-page]'),
  slides = $$('[data-slide]');
const career = bindCareer($('#career'));
const query = matchMedia('(prefers-reduced-motion: reduce)');
const initialTitle = document.title;
const url =
  location.protocol === 'file:' ? $('meta[property="og:url"]').content : new URL('./', location.href).href;
history.scrollRestoration = 'manual';

let page,
  skills,
  terrain,
  selected = slides[0],
  motion = !query.matches;
let sculpture,
  sculptureModule,
  visibleWork = false,
  visibleHome = false;
let selectedArt = null,
  attempted = false;

function canAnimate() {
  return motion && !document.hidden && !$('dialog[open]');
}

// The home scene is independent of Three. Only the currently visible sculpture needs it.
async function syncAnimation() {
  const moving = canAnimate();
  skills?.setActive(moving && page === 'skills');
  if (page === 'home' && motion && !terrain && !attempted) {
    attempted = true;
    try {
      terrain = bindTerrain(cover);
    } catch (error) {
      console.warn('Static terrain', error);
    }
  }
  terrain?.setActive(page === 'home' && moving && visibleHome);
  const play = page === 'home' && moving && visibleWork;
  if (selectedArt !== selected) {
    sculpture?.destroy();
    sculpture = null;
    selectedArt = null;
  }
  sculpture?.setActive(play);
  if (!play || selectedArt === selected || !selected.querySelector('.art-piece').offsetWidth) return;
  const target = (selectedArt = selected);
  try {
    sculptureModule ??= import('./sculptures.js');
    const { mountSculpture } = await sculptureModule;
    if (selected !== target || !target.querySelector('.art-piece').offsetWidth) {
      if (selectedArt === target) selectedArt = null;
      return;
    }
    if (!sculpture && selectedArt === target)
      sculpture = mountSculpture(target.querySelector('.art-piece'), target.dataset.slide);
    sculpture?.setActive(visibleWork && page === 'home' && canAnimate());
  } catch (error) {
    console.warn('Static project artwork', error);
  }
}

const scenes = new IntersectionObserver((changes) => {
  for (const change of changes) {
    if (change.target === cover) visibleHome = change.isIntersecting;
    if (change.target.matches('[data-art]') && selected.contains(change.target))
      visibleWork = change.isIntersecting;
    change.target.classList.toggle('paused', !change.isIntersecting);
  }
  syncAnimation();
});
[cover, $('.portrait-frame'), ...$$('[data-art]')].forEach((el) => scenes.observe(el));

function setMotion(value) {
  const saved = position();
  motion = value;
  document.body.classList.toggle('still', !motion);
  syncAnimation();
  // Keep the current text in view even when the pinned camera travel is removed.
  if (page === 'home') restorePosition(saved);
}
query.addEventListener('change', (e) => setMotion(!e.matches));
document.addEventListener('visibilitychange', syncAnimation);
window.addEventListener('pageshow', syncAnimation);

function switchProject(key) {
  const index = Math.max(
    0,
    slides.findIndex((el) => el.dataset.slide === key)
  );
  if (selected === slides[index]) return;
  selected = slides[index];
  visibleWork = false;
  slides.forEach((slide) => (slide.hidden = slide !== selected));
  $('.project-switch b').textContent = String(index + 1).padStart(2, '0');
  $('.project-switch i').textContent = selected.getAttribute('aria-label');
  for (const link of $$('[data-step]')) {
    link.href = '#' + slides[(index + Number(link.dataset.step) + slides.length) % slides.length].id;
  }
  for (const link of $$('.work-index a')) {
    if (link.hash === '#' + selected.id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}

function updateHeader() {
  mast.classList.toggle(
    'under',
    page !== 'home' || scrollY > $('.journey').offsetHeight - cover.offsetHeight + 12
  );
}
window.addEventListener('scroll', updateHeader, { passive: true });

// A pinned hero, a font change or a rotation can move a chapter by several
// hundred pixels. Store the nearest reading anchor as well as the scroll value.
function position() {
  const state = { y: scrollY, work: selected.dataset.slide };
  if (page !== 'home') return state;
  const chapter = [$('#work'), $('#strengths'), $('#about')].find(
    (el) => el.getBoundingClientRect().top < innerHeight * 0.5
  );
  if (chapter) {
    state.anchor = chapter.id;
    state.offset = chapter.getBoundingClientRect().top;
  } else {
    state.progress = scrollY / Math.max(1, $('.journey').offsetHeight);
  }
  return state;
}
function restorePosition(saved) {
  let y = saved.y;
  if (page === 'home') {
    if (saved.anchor)
      y = scrollY + document.getElementById(saved.anchor).getBoundingClientRect().top - saved.offset;
    else if (Number.isFinite(saved.progress)) y = saved.progress * $('.journey').offsetHeight;
  }
  window.scrollTo({ top: y, behavior: 'instant' });
}
function focusTarget(target) {
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
function route({ initial = false, restore, trigger } = {}) {
  const [part, key] = location.hash.slice(1).split('/');
  const next = ['career', 'skills'].includes(part) ? part : 'home';
  const same = next === page;
  page = next;
  $('dialog[open]')?.close();
  main.className = 'mode-' + page;
  pages.forEach((p) => (p.hidden = p.dataset.page !== page));
  for (const link of $$('[data-tab]')) {
    if (link.dataset.tab === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title =
    page === 'home'
      ? initialTitle
      : $('[data-tab][aria-current]').textContent + '｜' + $('.logo').textContent;
  if (page === 'career') career.navigate(key || '', !initial);
  else if (page === 'skills') {
    skills ??= bindSkills($('#skills'));
    if (!initial) focusTarget($('#skills-title'));
    window.scrollTo(0, 0);
  } else {
    if (!attempted && motion) syncAnimation();
    if (part === 'work') switchProject(key);
    else if (restore?.work) switchProject(restore.work);
    const target = document.getElementById(['work', 'strengths', 'about'].includes(part) ? part : 'home');
    const step = trigger?.hasAttribute('data-step');
    if (!initial && !step) focusTarget(target);
    if (!step) {
      const y = target.getBoundingClientRect().top + scrollY;
      const animate =
        trigger && same && !initial && motion && !restore && Math.abs(y - scrollY) < innerHeight * 1.75;
      window.scrollTo({ top: y, behavior: animate ? 'smooth' : 'instant' });
    } else trigger.focus({ preventScroll: true });
  }
  if (Number.isFinite(restore?.y)) restorePosition(restore);
  updateHeader();
  syncAnimation();
}

function navigate(link) {
  $('dialog[open]')?.close();
  if (['#main', '#top'].includes(link.hash)) {
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: motion ? 'smooth' : 'instant' });
    return;
  }
  if (link.hash !== location.hash) {
    history.replaceState(position(), '', location.href);
    history.pushState(null, '', link.hash);
  }
  route({ trigger: link });
}

const copy = $('#copy-url'),
  label = copy.querySelector('span'),
  original = label.textContent;
let timer;
function show(trigger) {
  const dialog = document.getElementById(trigger.dataset.dialog);
  const previous = $('dialog[open]');
  const returnTo = previous?.returnTarget || trigger;
  previous?.close();
  // Safari may leave a pointer-activated button unfocused. Set an explicit
  // return target, including when the visitor moves from the menu to the card.
  returnTo.focus({ preventScroll: true });
  dialog.returnTarget = returnTo;
  if (dialog === card && !$('.qr-code svg')) {
    const code = window.qrcode(0, 'M');
    code.addData(url);
    code.make();
    $('.qr-code').innerHTML = code.createSvgTag({ scalable: true, cellSize: 4, margin: 16 });
  }
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('.close-dialog').focus({ preventScroll: true });
  syncAnimation();
}

for (const dialog of $$('dialog')) {
  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    label.textContent = original;
    $('.manual').hidden = true;
    if (!dialog.open) dialog.returnTarget = null;
    syncAnimation();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const nodes = [...dialog.querySelectorAll('a[href],button,input')].filter(
      (el) => !el.closest('[hidden]')
    );
    const first = nodes[0],
      last = nodes.at(-1);
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
}
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(url);
    if (!card.open) return;
    $('.manual').hidden = true;
    label.textContent = copy.dataset.copied;
    clearTimeout(timer);
    timer = setTimeout(() => (label.textContent = original), 2400);
  } catch {
    if (!card.open) return;
    clearTimeout(timer);
    label.textContent = original;
    $('.manual').hidden = false;
    const box = $('.manual input');
    box.value = url;
    box.focus();
    box.select();
  }
});
document.addEventListener('click', (e) => {
  if (e.defaultPrevented) return;
  const target = e.target;
  if (target.matches('dialog') || target.closest('[data-close]')) return target.closest('dialog').close();
  const opener = target.closest('[data-dialog]');
  if (opener) return show(opener);
  if (target.closest('[data-motion]')) return setMotion(!motion);
  const link = target.closest('a[href^="#"]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  navigate(link);
});
// Fragment scrolling occurs after popstate in some engines. Restore the intended
// chapter once the browser has finished positioning the built-in anchor.
let routeFrame;
function onHistory() {
  cancelAnimationFrame(routeFrame);
  routeFrame = requestAnimationFrame(() => route({ restore: history.state }));
}
window.addEventListener('popstate', onHistory);
window.addEventListener('hashchange', onHistory);
const initialHash = location.hash;
if (initialHash)
  window.addEventListener(
    'load',
    () =>
      requestAnimationFrame(() => {
        if (location.hash === initialHash) route({ initial: true });
      }),
    { once: true }
  );
document.body.classList.toggle('still', !motion);
route({ initial: true });
