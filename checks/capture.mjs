import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import assert from 'node:assert/strict';

const root = process.argv[2] || 'previews';
const site = 'http://127.0.0.1:' + (process.env.PORT || 4173) + '/';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [folder, width, height, dpr] of [
    ['桌機', 1536, 1024, 1],
    ['手機', 393, 852, 2],
    ['平板', 768, 1024, 1],
  ]) {
    const phone = folder === '手機';
    const tablet = folder === '平板';
    const dir = join(root, folder);
    mkdirSync(dir, { recursive: true });
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      hasTouch: phone || tablet,
      isMobile: phone || tablet,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    await p.goto(site);
    await p.evaluate(() => document.fonts.ready);
    const one = (selector) => p.locator(selector);
    const wait = (ms) => p.waitForTimeout(ms);
    const shoot = async (file, delay = 450) => {
      await wait(delay);
      await p.screenshot({ path: join(dir, file + '.png') });
    };
    const go = async (value) => {
      await p.evaluate((h) => {
        location.hash = h;
      }, value);
      await wait(170);
    };
    const esc = () => p.keyboard.press('Escape');
    await one('.terrain.ready').waitFor();
    await shoot('01-home', 1050);
    if (!tablet) {
      if (!phone) {
        await one('.quicklinks a').first().hover();
        await shoot('23-waypoint');
        await p.mouse.move(44, 140);
      }
      await p.evaluate(() => scrollTo(0, innerHeight * 0.36));
      await shoot('24-camera', 650);
      await p.evaluate(() => scrollTo(0, 0));
      await wait(690);
      await one('.nav-toggle').click();
      await shoot('02-menu');
      await esc();
    }
    await go('about');
    await shoot('03-profile');
    await go('strengths');
    await shoot('04-strengths');
    // Preserve the published numbering for the original screens and details.
    for (const [id, screen, detail] of [
      ['onmind', '05', '08'],
      ['tabletop', '06', '09'],
      ['ai-bag', '07', '10'],
      ['talkmate', '25', '26'],
    ]) {
      await go('work/' + id);
      await one('[data-slide="' + id + '"]:visible canvas').waitFor();
      await shoot(screen + '-' + id, id === 'ai-bag' ? 1530 : 880);
      if (!tablet) {
        await one('.slide:visible button').click();
        await one('#case-' + id + '[open]').waitFor();
        await shoot(detail + '-' + id + '-detail');
        await esc();
      }
    }
    await go('career');
    await shoot('11-career');
    for (const [i, key] of ['projects', 'education', 'awards'].entries()) {
      await go('career/' + key);
      await shoot(i + 12 + '-' + key);
    }
    await p.mouse.move(1, 1);
    await p.goto(site + '?preview#skills');
    await one('.skills-handle').waitFor();
    await p.evaluate(() => document.fonts.ready);
    await shoot('15-skills');
    if (!tablet) {
      for (const [i, key] of ['cloud', 'backend', 'ios', 'tools', 'languages'].entries()) {
        await one('.skills-tab')
          .nth(i + 1)
          .click();
        await p.mouse.move(1, 1);
        await shoot(i + 16 + '-' + key, 650);
      }
    }
    await p.goto(site + '?contact');
    await wait(980);
    await one('#mast .contact-btn').click();
    await shoot('21-contact', 550);
    const qr = PNG.sync.read(await one('.qr-code').screenshot());
    assert.equal(jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height)?.data, site);
    console.log(folder, width, height, 'QR', site, errors);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
