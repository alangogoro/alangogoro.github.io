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
  assert.equal(data.person.github, 'https://github.com/alangogoro');
  assert.deepEqual(links.filter((href) => href.includes('github.com/')), [data.person.github]);
  assert.deepEqual(matches(/href="tel:[^"]+"[^>]*>.*?<\/svg>([^<]*)<\/a>/g), ['Phone', 'Phone']);
  const outsideDialLinks = html.replaceAll('href="' + phone + '"', '');
  assert.ok(!outsideDialLinks.includes(data.person.phone));
  assert.ok(!outsideDialLinks.includes(phone.slice(4)));
});

test('All public copy, proficiency evidence and destinations are present without Javascript', () => {
  const escaped = (text) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  function verify(tree, key) {
    if (typeof tree === 'string') {
      if (key !== 'icon') assert.ok(html.includes(escaped(tree)), tree);
    } else if (tree) {
      for (const [k, v] of Object.entries(tree)) verify(v, k);
    }
  }
  // Phone numbers belong only in the two tel: destinations checked above.
  const {
    skills,
    person: { phone, ...publicPerson },
    ...rest
  } = data;
  verify({ ...rest, person: publicPerson });
  verify(skills.intro);
  verify(skills.badges);
  for (const { title, rows } of skills.groups) {
    verify(title);
    for (const [name, type, detail] of rows) {
      verify(name);
      verify(detail);
      if (type) assert.ok(skills.badges[type]);
    }
  }
  assert.equal(matches(/class="skills-panel" id="([^"]+)"/g).length, skills.groups.length);
  assert.equal(matches(/<dt translate="(no)">/g).length, skills.groups.flatMap((g) => g.rows).length);
});

test('Static alternatives and links survive on a Pages subpath', () => {
  const css = readFileSync('dist/site.css', 'utf8');
  const assets = Array.from(css.matchAll(/url\(["']?(\.\/assets\/[a-z.-]+)["']?\)/g), (m) => m[1]);
  assert.ok(assets.includes('./assets/hero.webp') && assets.includes('./assets/portrait.webp'));
  for (const path of assets) assert.ok(existsSync('dist/' + path), path);
  const ids = matches(/data-slide="([^"]+)"/g);
  assert.deepEqual(ids, ['onmind', 'tabletop', 'ai-bag', 'talkmate']);
  assert.deepEqual(data.featured.map((f) => f.id), ids);
  for (const { name } of [...data.career.projects, ...data.career.jobs.flatMap((job) => job.items)]) {
    assert.match(name, /^[A-Za-z][A-Za-z0-9 .-]*$/);
  }
  assert.deepEqual(matches(/<article class="slide"[^>]*aria-label="([^"]+)"/g), [
    'OnMind', 'Tabletop TW', 'AI-Bag', 'TalkMate',
  ]);
  for (const id of ids) {
    assert.ok(html.includes('id="work/' + id + '"'));
    assert.ok(html.includes('id="case-' + id + '"'));
    assert.ok(html.includes('href="#career/' + id + '"'));
  }
  assert.deepEqual(matches(/data-career-tab="([^"]+)"/g), ['work', 'projects', 'education', 'awards']);
  for (const file of [
    'terrain',
    'skills',
    'career',
    'sculptures',
    'three.module.min',
    'three.core.min',
    'qr',
    'site',
  ]) {
    assert.ok(existsSync('dist/' + file + '.js'), file);
  }
});

test('Biography, skill and career text are escaped before rendering', () => {
  const sample = structuredClone(data);
  const input = '<img onerror="test" src=x> &';
  sample.home.summary = input;
  sample.career.intro = input;
  sample.skills.intro = input;
  const result = render(sample, new URL('https://example.org/'));
  assert.equal(result.includes(input), false);
  assert.equal(result.split('&lt;img onerror=&quot;test&quot; src=x&gt; &amp;').length, 4);
});
