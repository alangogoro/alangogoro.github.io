import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome' });
const base = 'http://127.0.0.1:' + (process.env.PORT || 4173) + '/';
try {
  const p = await browser.newPage({
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  p.setDefaultTimeout(6500);
  const cdp = await p.context().newCDPSession(p);
  const issues = [];
  p.on('pageerror', (error) => issues.push(error.message));
  const el = (s) => p.locator(s);
  const settle = async () =>
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  // Stub only the write target. The check must not overwrite the computer's actual clipboard.
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (value) => (window.lastCopied = value) },
      configurable: true,
    })
  );
  await p.goto(base + '?test#skills');
  await el('.skills-handle').waitFor();
  const box = await el('.skills-handle').boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const send = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  async function drag(dx, dy) {
    await send('touchStart', x, y);
    for (let i = 1; i <= 10; i++) {
      await send('touchMove', x + (dx * i) / 10, y + (dy * i) / 10);
      await p.waitForTimeout(20);
    }
    await send('touchEnd');
    await p.waitForTimeout(450);
  }
  await drag(-box.width * 0.39, 0);
  const selected = () => el('.skills-tab[aria-selected=true]').getAttribute('id');
  assert.equal(await selected(), 'skills-tab-1');
  await drag(0, -115);
  assert.ok((await p.evaluate(() => scrollY)) > 40);
  assert.equal(await selected(), 'skills-tab-1');
  await el('#mast .contact-btn').tap();
  await el('#copy-url').tap();
  await p.waitForFunction(() => document.querySelector('#copy-url span').textContent === '已複製網站連結');
  assert.equal(await p.evaluate(() => window.lastCopied), base);
  await el('#card [data-close]').tap();
  await el('#mast .logo').tap();
  await el('.terrain.ready').waitFor();
  await p.setViewportSize({ width: 568, height: 320 });
  await settle();
  const quicklinks = el('.quicklinks a');
  assert.deepEqual(
    await quicklinks.evaluateAll((links) => links.map((link) => link.hash)),
    ['#work/onmind', '#work/tabletop', '#work/ai-bag', '#work/talkmate']
  );
  for (const link of await quicklinks.all()) {
    const b = await link.boundingBox();
    assert.ok(b.y + b.height <= 321, JSON.stringify(b));
  }
  await quicklinks.last().tap();
  await el('[data-art=talkmate] canvas').waitFor();
  await el('#mast .nav-toggle').tap();
  await el('#menu a[href="#skills"]').tap();
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goBack();
  await p.waitForFunction(() => Math.abs(document.getElementById('work').getBoundingClientRect().top) < 3);
  assert.equal(await el('.slide:visible').getAttribute('data-slide'), 'talkmate');
  await el('#mast .logo').tap();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await settle();
  await p.goto(base + '?quiet');
  assert.equal(await el('.terrain canvas').count(), 0);
  assert.equal(
    await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    0
  );
  await el('.waypoint').first().tap();
  await el('.slide:visible button').tap();
  await el('#case-onmind[open]').waitFor();
  assert.equal(await el('.art-piece canvas').count(), 0);
  assert.deepEqual(issues, []);
  console.log(
    'PASS touch, native vertical scroll, copy target, orientation change, history, reduced motion and project navigation'
  );
} finally {
  await browser.close();
}
