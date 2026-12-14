import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { render } from '../src/render.mjs';

const data = JSON.parse(readFileSync('content.zh-TW.json', 'utf8'));
const html = readFileSync('dist/index.html', 'utf8');
const matches = (re) => [...html.matchAll(re)].map((m) => m[1]);

test('Three complete pages, one heading each and no missing content', () => {
  assert.ok(html.includes('<html lang="zh-Hant-TW">'));
  assert.doesNotMatch(html, /\b(?:undefined|null|NaN)\b|\[object Object\]/);
  assert.deepEqual(matches(/data-page="([^"]+)"/g), Object.keys(data.nav));
  const titles = matches(/<h1[^>]*>(.*?)<\/h1>/g);
  assert.equal(titles.length, 3);
  assert.ok(titles[0].includes(data.person.name));
  assert.equal(titles[1], data.nav.career);
  assert.equal(titles[2], data.ui.skills);
  assert.equal(data.home.metrics.length, 4);
  assert.equal(data.skills.groups.length, 6);
});

test('Every project and job has an unambiguous route and each disclosure, modal and anchor has a target', () => {
  const ids = matches(/\sid="([^"]+)"/g);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of matches(/(?:aria-controls|aria-labelledby|data-dialog)="([^"]+)"/g))
    assert.ok(ids.includes(id), id);
  const keys = matches(/data-entry="([^"]+)"/g);
  assert.equal(new Set(keys).size, keys.length);
  const all = [...data.career.projects, ...data.career.jobs, ...data.career.jobs.flatMap((j) => j.items)];
  assert.deepEqual(keys.sort(), all.map((item) => item.id).sort());
  for (const path of matches(/href="#([^"]+)"/g)) {
    assert.ok(
      ids.includes(path) || Object.hasOwn(data.nav, path) || keys.some((key) => path === 'career/' + key),
      path
    );
  }
});

test('Local assets, no external scripts, complete share metadata at a Pages subpath', () => {
  const url = new URL('https://example.org/portfolio/');
  const output = render(data, url);
  assert.ok(output.includes('property="og:image" content="https://example.org/portfolio/assets/share.jpg"'));
  for (const path of matches(/(?:src|href)="(\.\/[^"]+)"/g)) assert.ok(existsSync('dist/' + path), path);
  assert.doesNotMatch(html, /(?:src|href)="\/|src="https?:|\.pdf\b/i);
  const phone = 'tel:' + data.person.phone.replaceAll('-', '');
  const links = matches(/<a [^>]*href="([^"]+)"/g);
  for (const contact of [phone, 'mailto:' + data.person.email, data.person.linkedin]) {
    assert.equal(links.filter((href) => href === contact).length, 2);
  }
  assert.deepEqual(
    links.filter((href) => href.includes('github.com/')),
    ['https://github.com/alangogoro?tab=repositories']
  );
});
