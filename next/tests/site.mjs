import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Source contracts for the main site (root index.html, served from next/). Not visual acceptance.
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => fs.readFile(path.join(root, file), 'utf8');
const exists = (file) => fs.access(path.join(root, file));
const local = (ref) => !/^(https?:|data:|mailto:|#)/.test(ref);

const pages = { 'index.html': await read('index.html'), 'team.html': await read('team.html'), 'legal.html': await read('legal.html'), 'deliveries.html': await read('deliveries.html'), 'bracelet.html': await read('bracelet.html') };
const idsOf = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const indexIds = idsOf(pages['index.html']);

let refs = 0;
for (const [name, html] of Object.entries(pages)) {
  assert.ok(!/©|copyright/i.test(html), `${name} carries no copyright notice`);
  assert.match(html, /<meta name="viewport" content="width=device-width,initial-scale=1">/);
  assert.equal([...html.matchAll(/<h1[\s>]/g)].length, 1, `${name} has exactly one h1`);
  assert.match(html, /href="next\/one-pull\/style\.css"/, `${name} uses the main stylesheet`);
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (!local(ref)) continue;
    const [file, hash] = ref.split('#');
    await exists(file.split('?')[0]);
    refs++;
    if (hash && file === 'index.html') assert.ok(indexIds.has(hash), `${name} links to #${hash}, which exists on the main page`);
  }
  for (const [, hash] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(idsOf(html).has(hash), `${name} #${hash} resolves`);
  for (const [tag] of html.matchAll(/<button\b[^>]*>/g)) assert.match(tag, /type="button"/, `${name}: ${tag} declares its type`);
}

const index = pages['index.html'];
assert.match(index, /"three":"https:\/\/cdn\.jsdelivr\.net\/npm\/three@\d+\.\d+\.\d+\/build\/three\.module\.js"/, 'three.js is pinned to an exact version');
assert.match(index, /src="next\/one-pull\/page\.js"/);
// Every element the scripts look up by id is on the page.
const scripts = ['next/one-pull/page.js', 'next/one-pull/scroll.js', 'next/shared/page.js', 'next/shared/order.js'];
let lookups = 0;
for (const file of scripts) {
  const source = await read(file);
  for (const [, id] of source.matchAll(/(?:getElementById|\$)\('([^']+)'\)/g)) {
    assert.ok(indexIds.has(id), `${file} looks up #${id}, which is on the page`);
    lookups++;
  }
}
// The note, the order form, and the closing all carry a live preview of the design.
assert.ok([...index.matchAll(/data-mini/g)].length >= 4);
assert.match(index, /One for you\. One for a stranger in Des Moines\./, 'the hero says where the second bracelet goes');
assert.match(index, /650<\/span> given since fall 2025/);
assert.match(index, /Yours would be number 651\./, 'the tally labels the visitor\'s own bracelet');
// Scroll moments are driven by --p, which defaults to finished, so nothing is hidden if the script never runs.
assert.match(await read('next/one-pull/style.css'), /\.step-art \{ --p: 1; \}/);
assert.match(index, /\$4\.99/);

// The team page renders from the shared bead catalog, with no leftovers from the old site.
assert.match(pages['team.html'], /src="next\/shared\/team\.js"/);
for (const [name, html] of Object.entries(pages)) assert.ok(!/runway\//.test(html), `${name} does not reference the removed runway folder`);

// Every relative import between modules resolves.
let imports = 0;
for (const dir of ['next/one-pull', 'next/table', 'next/bead-box', 'next/shared']) {
  for (const file of (await fs.readdir(path.join(root, dir))).filter((name) => name.endsWith('.js'))) {
    const source = await read(`${dir}/${file}`);
    for (const [, spec] of source.matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) {
      await exists(path.join(dir, spec));
      imports++;
    }
  }
}

// Shared links carry a preview, and the picture is really there at the size the tags claim.
for (const [name, html] of Object.entries(pages)) {
  const image = html.match(/property="og:image" content="https:\/\/braceforchange\.vercel\.app\/([^"]+)"/);
  assert.ok(image, `${name} has a preview image`);
  await exists(image[1]);
  for (const tag of ['og:title', 'og:description', 'og:url']) assert.ok(html.includes(`property="${tag}"`), `${name} has ${tag}`);
}
// The 404 page can be served at any depth, so its local paths start at the root.
const missing = await read('404.html');
for (const [, ref] of missing.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (!local(ref)) continue;
  assert.ok(ref.startsWith('/'), `404.html: ${ref} starts at the root`);
  await exists(ref.slice(1).split('#')[0] || 'index.html');
}

// No type on the main site is set below 13px.
const css = await read('next/one-pull/style.css');
const sizes = [...css.matchAll(/font(?:-size)?:[^;{}]*?(\d*\.?\d+)rem/g)].map((m) => Number(m[1]));
assert.ok(sizes.length > 20);
assert.ok(Math.min(...sizes) * 16 >= 13, `smallest font size is ${Math.min(...sizes) * 16}px`);
assert.match(css, /prefers-reduced-motion: reduce/);

console.log(`PASS: ${Object.keys(pages).length} pages, ${refs} local references exist, anchors resolve, ${lookups} id lookups present, ${imports} module imports resolve, three.js pinned, smallest type ${Math.min(...sizes) * 16}px. (Source contracts, not visual acceptance.)`);
