import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: 'chrome' });
const issues = [];
let count = 0;
try {
  for (const [width, height] of [
    [1440, 900],
    [393, 852],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await p.goto('http://127.0.0.1:' + (process.env.PORT || 4173) + '/');
    await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    const scan = async (label) => {
      const result = await p.evaluate(async () => {
        const report = await window.axe.run(document, { resultTypes: ['violations'] });
        return report.violations.map((v) => [
          v.id,
          v.nodes.map((n) => n.target.join(' ')).join(', '),
          v.nodes[0].failureSummary,
        ]);
      });
      count++;
      if (result.length) issues.push([width, label, result]);
    };
    for (const route of [
      'home',
      'work/onmind',
      'work/tabletop',
      'work/ai-bag',
      'work/talkmate',
      'career',
      'career/projects',
      'career/awards',
      'career/education',
      'skills',
    ]) {
      await p.evaluate((h) => {
        location.hash = h;
      }, route);
      await p.waitForTimeout(140);
      await scan(route);
      const dialogs =
        route === 'home' ? ['menu', 'card'] : route.startsWith('work/') ? ['case-' + route.slice(5)] : [];
      for (const d of dialogs) {
        await p
          .locator('[data-dialog="' + d + '"]')
          .first()
          .click();
        await scan(d);
        await p.keyboard.press('Escape');
      }
    }
    for (let i = 1; i < 6; i++) {
      await p.locator('.skills-tab').nth(i).click();
      await scan('skills-' + i);
    }
    await p.close();
  }
} finally {
  await browser.close();
}
console.log(count + ' axe scans, ' + issues.length + ' with violations');
if (issues.length) console.log(JSON.stringify(issues.slice(0, 6), null, 2));
assert.equal(issues.length, 0);
