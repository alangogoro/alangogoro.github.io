// Local end-to-end checks. No requests are made to the external contact/store URLs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const site = 'http://127.0.0.1:' + (process.env.PORT || 4173) + '/';
const data = JSON.parse(readFileSync('content.zh-TW.json', 'utf8'));
const entries = [...data.career.jobs, ...data.career.jobs.flatMap((j) => j.items), ...data.career.projects];
const cases = ['onmind', 'tabletop', 'ai-bag', 'talkmate'];
const widths = [
  [320, 568],
  [568, 320],
  [375, 667],
  [393, 852],
  [600, 840],
  [768, 1024],
  [820, 1180],
  [844, 390],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1536, 1024],
  [1920, 1080],
];
const engines = { chrome: chromium, webkit, firefox };
const failed = [];
async function validate(name) {
  const browser = await engines[name].launch(name === 'chrome' ? { channel: 'chrome' } : {});
  try {
    console.log(name, browser.version());
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.on('console', (m) => {
      if (m.type() === 'error' || /Static (terrain|project)/.test(m.text())) errors.push(m.text());
    });
    const one = (sel) => p.locator(sel);
    const checkPhone = async (container) => {
      const link = one(container + ' .contact-links a[href^="tel:"]');
      assert.equal(await link.count(), 1);
      assert.equal(await link.getAttribute('href'), 'tel:' + data.person.phone.replaceAll('-', ''));
      const label = await link.getAttribute('aria-label');
      assert.match(label, /電話|致電|撥打/);
      assert.doesNotMatch(label, /\p{N}/u);
      assert.ok(await link.and(p.getByRole('link', { name: label, exact: true })).isVisible());
      assert.equal((await link.textContent()).trim(), 'Phone');
      assert.ok(await link.locator('svg:only-child').isVisible());
      assert.equal(await link.locator('use').getAttribute('href'), '#i-phone');
    };
    const raf = () =>
      p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const hash = async (value) => {
      await p.evaluate((h) => {
        location.hash = h;
      }, value);
      await raf();
    };
    const noOverflow = async (label) => {
      const issue = await p.evaluate(() => {
        const w = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > w + 1) return 'document';
        const bad = [
          ...document.querySelectorAll(
            'dialog[open],.career-item,.work-text,.project-head,.stats>div,.skills-tab,.skills-rows,.highlights,.foot-main,.quicklinks,.index-links'
          ),
        ].find((el) => {
          const box = el.getBoundingClientRect();
          return box.width > 0 && (box.left < -1 || box.right > w + 1 || el.scrollWidth > el.clientWidth + 2);
        });
        return bad ? bad.className : null;
      });
      assert.equal(issue, null, label + ' overflow ' + issue);
    };
    await p.goto(site);
    await p.reload();
    await p.evaluate(() => document.fonts.ready);
    const mark = one('#mast .logo img');
    assert.ok(await mark.isVisible());
    assert.equal(await mark.getAttribute('src'), './assets/icon.svg');
    assert.ok(await mark.evaluate((img) => img.complete && img.naturalWidth > 0));
    assert.equal(await one('.flowtext').first().textContent(), data.home.summary);
    await checkPhone('#base');
    for (const selector of ['.quicklinks a', '.waypoint', '.work-index a[href^="#work/"]', '.highlights a']) {
      assert.deepEqual(
        await one(selector).evaluateAll((links) => links.map((link) => link.hash)),
        cases.map((id) => '#work/' + id),
        selector
      );
    }
    await one('.terrain.ready').waitFor();
    const key = async (k) => p.keyboard.press(k);
    const loc = () => p.evaluate(() => document.querySelector('.road path').getAttribute('d'));
    const resting = await loc();
    await one('.nav-toggle').click();
    await one('#menu [data-motion]').click();
    await one('#menu [data-motion]').click();
    await key('Escape');
    await raf();
    assert.equal(await p.evaluate(() => scrollY), 0);
    await p.mouse.move(220, 615);
    await p.waitForFunction((d) => document.querySelector('.road path').getAttribute('d') !== d, resting);
    const hover = await loc();
    await p.evaluate(() => scrollTo(0, 390));
    await p.waitForFunction(
      (d) => document.querySelector('.road path').getAttribute('d') !== d && window.scrollY > 350,
      hover
    );
    assert.ok(Math.abs((await one('.cover').boundingBox()).y) < 2);
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(740);
    console.log(name, 'WebGL, pointer, dolly');
    await one('.quicklinks a').first().click();
    for (const id of cases) {
      const active = one('.slide:not([hidden])');
      const item = entries.find((entry) => entry.id === id);
      const facts = data.featured.find((entry) => entry.id === id).facts.flat();
      assert.equal(await active.getAttribute('data-slide'), id);
      assert.equal(await active.locator('h3').textContent(), item.name);
      assert.deepEqual(await active.locator('.fact-row :is(dt, dd)').allTextContents(), facts);
      const poster = await active.locator('.art-piece').evaluate(async (el) => {
        const img = new Image();
        img.src = getComputedStyle(el).backgroundImage.slice(5, -2);
        await img.decode();
        return [new URL(img.src).pathname.split('/').pop(), img.naturalWidth, img.naturalHeight];
      });
      assert.deepEqual(poster, [(id === 'ai-bag' ? 'bag' : id) + '.webp', 1254, 1254]);
      await active.locator('canvas').waitFor();
      assert.equal(await one('.slide canvas').count(), 1);
      await active.locator('button').click();
      await one('#case-' + id + '[open]').waitFor();
      assert.deepEqual(await one('dialog[open] .fact-row :is(dt, dd)').allTextContents(), facts);
      assert.equal(await one('dialog[open] .case-end a').getAttribute('href'), '#career/' + id);
      await key('Shift+Tab');
      assert.ok(
        await p.evaluate(
          () => document.activeElement === document.querySelector('dialog[open] .case-end button')
        )
      );
      await key('Escape');
      await one('dialog[open]').waitFor({ state: 'detached' });
      await one('[data-step="1"]').click();
    }
    assert.equal(await one('.slide:not([hidden])').getAttribute('data-slide'), cases[0]);
    await p.goBack();
    await raf();
    const lastCase = cases.at(-1);
    assert.equal(await one('.slide:not([hidden])').getAttribute('data-slide'), lastCase);
    // Playwright may scroll the CTA into view before the click, especially at
    // the end of an entrance transition. Compare against the actual departure.
    await one('.slide:not([hidden]) .linkline a').evaluate((el) =>
      el.addEventListener(
        'click',
        () => {
          sessionStorage.setItem('workTop', document.querySelector('#work').getBoundingClientRect().y);
        },
        { once: true }
      )
    );
    await one('.slide:not([hidden]) .linkline a').click();
    assert.ok(await one('[data-entry="' + lastCase + '"]').isVisible());
    await one('.nav-toggle').click();
    await one('#menu [data-motion]').click();
    await key('Escape');
    await p.goBack();
    await raf();
    await p.waitForFunction(
      () =>
        Math.abs(
          document.querySelector('#work').getBoundingClientRect().y -
            Number(sessionStorage.getItem('workTop'))
        ) < 2
    );
    await one('.nav-toggle').click();
    await one('#menu [data-motion]').click();
    await key('Escape');
    assert.equal(await one('.slide:not([hidden])').getAttribute('data-slide'), lastCase);
    console.log(name, 'sculptures, dialogs, history');
    await one('#mast .nav-toggle').click();
    await one('#menu .contact-btn').click();
    await one('.qr-code svg').waitFor();
    await checkPhone('#card');
    const qr = PNG.sync.read(await one('.qr-code').screenshot({ animations: 'disabled' }));
    assert.equal(jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height)?.data, site);
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    );
    await one('#copy-url').click();
    assert.equal(await one('.manual input').inputValue(), site);
    await key('Escape');
    await one('.nav-toggle').click();
    await one('#menu [data-motion]').click();
    await key('Escape');
    assert.ok(await one('body.still').count());
    await one('.nav-toggle').click();
    await one('#menu a[href="#skills"]').click();
    assert.equal(await p.evaluate(() => scrollY), 0);
    await one('.skills-tab').first().focus();
    for (const [k, i] of [
      ['End', 5],
      ['ArrowRight', 0],
      ['ArrowDown', 1],
      ['Home', 0],
    ]) {
      await key(k);
      assert.equal(await one('.skills-tab[aria-selected=true]').getAttribute('id'), 'skills-tab-' + i);
    }
    await one('#base [data-motion]').click();
    await one('.skills-handle').scrollIntoViewIfNeeded();
    const b = await one('.skills-handle').boundingBox();
    await p.mouse.move(b.x + b.width * 0.77, b.y + b.height * 0.5);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width * 0.29, b.y + b.height * 0.44, { steps: 12 });
    await p.mouse.up();
    assert.notEqual(await one('.skills-tab[aria-selected=true]').getAttribute('id'), 'skills-tab-0');
    console.log(name, 'QR, copy fallback, motion, keyboard and drag');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.goto(site + '#career/ai-bag');
    await one('[data-entry="ai-bag"]').waitFor();
    assert.ok(await one('body.still').count());
    for (const entry of entries) {
      await hash('career/' + entry.id);
      const el = one('[data-entry="' + entry.id + '"]');
      assert.ok(await el.isVisible(), entry.id);
      assert.ok(
        await el.evaluate(
          (e) =>
            e.getBoundingClientRect().top >=
            document.querySelector('#mast').getBoundingClientRect().bottom - 1
        ),
        'covered: ' + entry.id
      );
      assert.ok(
        await el.evaluate(
          (e) => e.closest('.career-row').querySelector('button').getAttribute('aria-expanded') === 'true'
        )
      );
    }
    await hash('career');
    await one('[data-career-tab="work"]').focus();
    await key('ArrowRight');
    await one('[data-career-tab="projects"][aria-selected=true]').waitFor();
    await one('.career-panel:visible .career-toggle').first().click();
    assert.equal(await one('.career-panel:visible .career-toggle[aria-expanded=true]').count(), 0);
    await key('Enter');
    assert.equal(await one('.career-panel:visible .career-toggle[aria-expanded=true]').count(), 1);
    console.log(name, 'all ' + entries.length + ' career links, tabs, accordion');
    for (const [width, height] of widths) {
      await p.setViewportSize({ width, height });
      for (const h of [
        'home',
        ...cases.map((id) => 'work/' + id),
        'career',
        'career/projects',
        'career/education',
        'career/awards',
        'skills',
      ]) {
        await hash(h);
        await noOverflow(h + ' ' + width);
        if (['home', 'skills', 'career'].includes(h))
          assert.equal(await p.evaluate(() => scrollY), 0, h + ' y ' + width);
      }
      for (let i = 0; i < data.skills.groups.length; i++) {
        await one('.skills-tab')
          .nth(i)
          .evaluate((t) => t.click());
        await noOverflow('skills ' + width + ' ' + i);
        assert.equal(await one('.skills-panel[aria-hidden=false]').getAttribute('id'), 'skills-panel-' + i);
      }
      for (const dialog of ['card', 'menu', ...cases.map((id) => 'case-' + id)]) {
        if (dialog.startsWith('case-')) await hash('work/' + dialog.slice(5));
        await one('[data-dialog="' + dialog + '"]')
          .first()
          .evaluate((t) => t.click());
        assert.ok(await one('#' + dialog + '[open]').count());
        await noOverflow(dialog + ' ' + width);
        await key('Escape');
      }
    }
    console.log(name, 'responsive at ' + widths.length + ' viewport sizes');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...opts) {
        return type.startsWith('webgl') ? null : get.call(this, type, ...opts);
      };
    });
    await p.goto(site + '?fallback');
    assert.equal(await one('.terrain canvas').count(), 0);
    await one('.quicklinks a').nth(1).click();
    await one('.slide:visible button').click();
    await one('#case-tabletop[open]').waitFor();
    await key('Escape');
    assert.deepEqual(errors, []);
    console.log(name, 'WebGL fallback, no page errors');
  } finally {
    await browser.close();
  }
}
for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['chrome']) {
  try {
    await validate(name);
  } catch (e) {
    console.error(name, e);
    failed.push(name);
  }
}
if (failed.length) process.exitCode = 1;
